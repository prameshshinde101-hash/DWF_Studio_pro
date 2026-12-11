"""DWG regression coverage for the two supplied drawings and placed CAD blocks."""
import tempfile
import unittest
from pathlib import Path

import ezdxf

from app.services.dwg_geometry import parse_dwg
from app.services.dxf_geometry import DxfError, parse_document


ROOT = Path(__file__).resolve().parents[2]


class DwgGeometryTests(unittest.TestCase):
    def test_supplied_drawings_keep_their_distinct_model_space_geometry(self):
        layer_sets = {}
        for filename, wall_layer in [('villa_chalet.dwg', 'wall'), ('modern_house.dwg', 'Wall2')]:
            with self.subTest(filename=filename):
                model = parse_dwg(ROOT / filename)
                layers = {layer['name']: layer for layer in model['layers']}
                layer_sets[filename] = set(layers)
                self.assertEqual(model['mmPerUnit'], 1)
                self.assertTrue(layers[wall_layer]['profiles'])
                self.assertTrue(layers[wall_layer]['lines'])
        self.assertNotEqual(layer_sets['villa_chalet.dwg'], layer_sets['modern_house.dwg'])

    def test_corrupt_dwg_does_not_produce_a_model(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'broken.dwg'
            for content in (b'not a DWG', b'AC1021'):
                path.write_bytes(content)
                with self.assertRaises(DxfError):
                    parse_dwg(path)

    def test_nested_block_uses_placed_coordinates_and_inherited_layer(self):
        doc = ezdxf.new()
        inner = doc.blocks.new('beam')
        inner.add_line((0, 0, 0), (2, 0, 4))
        outer = doc.blocks.new('frame')
        outer.add_blockref('beam', (0, 3))
        doc.modelspace().add_blockref('frame', (10, 20), dxfattribs={'layer': 'Structure', 'rotation': 90})
        layer, = parse_document(doc)['layers']
        self.assertEqual(layer['name'], 'Structure')
        line, = layer['lines']
        self.assertEqual([tuple(round(v, 6) for v in p) for p in line], [(7, 20, 0), (7, 22, 4)])
