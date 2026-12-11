"""Exercise the DWF adapter with real WHIP drawing commands and XPS package parts."""
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from shapely.geometry import Polygon

from app.services.dwf_geometry import parse_dwf
from app.services.dxf_geometry import DxfError


def write_dwfx(path, drawing):
    namespace = 'http://schemas.microsoft.com/xps/2005/06'
    with ZipFile(path, 'w') as archive:
        archive.writestr('[Content_Types].xml', '''<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
            <Default Extension="fdseq" ContentType="application/vnd.ms-package.xps-fixeddocumentsequence+xml"/>
            <Default Extension="fdoc" ContentType="application/vnd.ms-package.xps-fixeddocument+xml"/>
            <Default Extension="fpage" ContentType="application/vnd.ms-package.xps-fixedpage+xml"/>
            </Types>''')
        archive.writestr('_rels/.rels', f'''<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
            <Relationship Id="r1" Type="{namespace}/fixedrepresentation" Target="/Documents/Sequence.fdseq"/>
            </Relationships>''')
        archive.writestr('Documents/Sequence.fdseq', f'''<FixedDocumentSequence xmlns="{namespace}">
            <DocumentReference Source="1/Doc.fdoc"/></FixedDocumentSequence>''')
        archive.writestr('Documents/1/Doc.fdoc', f'<FixedDocument xmlns="{namespace}"><PageContent Source="Pages/1.fpage"/></FixedDocument>')
        archive.writestr('Documents/1/Pages/1.fpage', f'<FixedPage xmlns="{namespace}" Width="400" Height="500">{drawing}</FixedPage>')


class DwfGeometryTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'drawing.dwf'

    def test_same_filename_and_size_do_not_determine_geometry(self):
        def area(width):
            self.path.write_bytes(f'(DWF V00.55)\nP 4 0,0 {width},0 0,5 0,0\n(EndOfDWF)'.encode('ascii'))
            result = parse_dwf(self.path)
            self.assertIsNone(result['mmPerUnit'])
            profile, = result['layers'][0]['profiles']
            return Polygon(profile['outer']).area
        self.assertEqual(area(10), 25)
        self.assertEqual(area(16), 40)

    def test_dwfx_curves_and_nested_transforms_preserve_paper_geometry(self):
        write_dwfx(self.path, '<Canvas RenderTransform="2,0,0,2,10,20"><Path Stroke="#000000" '
                   'Data="M10,20 L40,20 40,30 Z"/><Path Stroke="#000000" Data="M0,0 Q5,15 10,0"/></Canvas>')
        result = parse_dwf(self.path)
        self.assertAlmostEqual(result['mmPerUnit'], 25.4 / 96)
        layer, = result['layers']
        profile, = layer['profiles']
        self.assertEqual(Polygon(profile['outer']).bounds, (30, 420, 90, 440))
        curve, = layer['lines']
        self.assertGreater(len(curve), 2)
        self.assertAlmostEqual(min(p[1] for p in curve), 465)

    def test_binary_w2d_line(self):
        import struct
        self.path.write_bytes(b'(W2D V06.00)l' + struct.pack('<iiii', 5, 6, 4, 2) + b'(EndOfDWF)')
        layer, = parse_dwf(self.path)['layers']
        self.assertEqual(layer['lines'], [[(5., 6., 0.), (9., 8., 0.)]])

    def test_published_triangle_strip_keeps_both_flat_faces(self):
        self.path.write_bytes(b'(W2D V06.00)T 4 0,0 8,0 0,5 8,5 (EndOfDWF)')
        layer, = parse_dwf(self.path)['layers']
        self.assertEqual(layer['profiles'], [])
        self.assertEqual(layer['triangles'], [
            [(0, 0, 0), (8, 0, 0), (0, 5, 0)],
            [(0, 5, 0), (8, 0, 0), (8, 5, 0)],
        ])

    def test_dwf6_package_uses_sheet_units_and_stream_geometry(self):
        payload = BytesIO()
        with ZipFile(payload, 'w') as archive:
            archive.writestr('manifest.xml', '''<Manifest xmlns="DWF-Manifest:6.0" version="6.0"><Sections>
                <Section type="com.autodesk.dwf.ePlot" name="section" title="Dimensions"><Toc>
                <Resource role="descriptor" mime="text/xml" href="section/page.xml"/>
                <Resource role="2d streaming graphics" mime="application/x-w2d" href="section/geometry.w2d"/>
                </Toc></Section></Sections></Manifest>''')
            archive.writestr('section/page.xml', '''<Page xmlns="DWF-ePlot:1.2" name="Plan">
                <Paper units="mm" width="100" height="100"/>
                <Resources><GraphicResource role="2d streaming graphics" mime="application/x-w2d"
                href="section/geometry.w2d"/></Resources></Page>''')
            archive.writestr('section/geometry.w2d', '(W2D V06.00)L 8,11 92,57 (EndOfDWF)')
        self.path.write_bytes(b'(DWF V06.00)' + payload.getvalue())
        result = parse_dwf(self.path)
        self.assertEqual(result['mmPerUnit'], 1)
        self.assertEqual(result['layers'][0]['lines'], [[(8, 11, 0), (92, 57, 0)]])

    def test_archive_entry_limit_precedes_attachment_extraction(self):
        with ZipFile(self.path, 'w') as archive:
            archive.writestr('document.dxf', b'00000')
        with patch('app.services.dwf_geometry.MAX_FILE_BYTES', 4):
            with self.assertRaisesRegex(DxfError, 'attached DXF exceeds'):
                parse_dwf(self.path)

    def test_embedded_dxf_keeps_its_native_layers(self):
        sample = Path(__file__).resolve().parents[2] / 'frontend/public/samples/mounting-plate.dxf'
        with ZipFile(self.path, 'w') as archive:
            archive.writestr('manifest.xml', '<Manifest/>')
            archive.writestr('Attachments/drawing.DXF', sample.read_bytes())
        drawing = parse_dwf(self.path)
        self.assertEqual({layer['name'] for layer in drawing['layers']}, {'Base', 'Ribs', 'Bosses'})
        self.assertEqual(drawing['mmPerUnit'], 1)

    def test_metadata_and_proprietary_3d_do_not_produce_models(self):
        for name, data in [('manifest.xml', '<manifest><Wall/><Wall/><Wall/><Wall/></manifest>'), ('Model.w3d', 'W3D')]:
            with self.subTest(name=name):
                with ZipFile(self.path, 'w') as archive:
                    archive.writestr(name, data)
                with self.assertRaisesRegex(DxfError, 'DXF'):
                    parse_dwf(self.path)
