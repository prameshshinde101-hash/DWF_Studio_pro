"""Geometry regressions exercised with real ASCII and binary DXF drawings."""
import math
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import ezdxf
from shapely.geometry import Polygon

from app.services.dxf_geometry import DxfError, parse_dxf


class DrawingGeometryTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'test.dxf'
        self.doc = ezdxf.new('R2010')
        self.doc.units = 4
        self.space = self.doc.modelspace()

    def read(self, fmt='asc'):
        self.doc.saveas(self.path, fmt=fmt)
        return parse_dxf(self.path)

    def test_lines_arc_holes_island_and_open_geometry(self):
        attrs = {'layer': 'Plate'}
        self.space.add_line((-10, 0, 3), (10, 0, 3), dxfattribs=attrs)
        self.space.add_arc((0, 0, 3), 10, 0, 180, dxfattribs=attrs)
        for radius in [2, 1]:
            self.space.add_circle((0, 5, 3), radius, dxfattribs=attrs)
        self.space.add_line((15, 0, 3), (15, 10, 3), dxfattribs=attrs)
        result = self.read()
        self.assertEqual((result['detectedUnit'], result['mmPerUnit']), ('mm', 1))
        layer, = result['layers']
        self.assertEqual(layer['name'], 'Plate')
        self.assertEqual(sorted(len(p['holes']) for p in layer['profiles']), [0, 1])
        self.assertEqual({p['z'] for p in layer['profiles']}, {3})
        self.assertEqual(len(layer['lines']), 1)
        self.assertTrue(all(p['outer'][0] != p['outer'][-1] for p in layer['profiles']))
        area = sum(Polygon(p['outer'], p['holes']).area for p in layer['profiles'])
        self.assertAlmostEqual(area, 47 * math.pi, delta=1.5)

    def test_lwpolyline_bulge_native_thickness_and_inches(self):
        self.doc.units = 1
        self.space.add_lwpolyline([(0, 0, 1), (2, 0, 0)], format='xyb', close=True,
                                  dxfattribs={'elevation': 8, 'thickness': -0.25})
        result = self.read('bin')
        self.assertEqual((result['detectedUnit'], result['mmPerUnit']), ('in', 25.4))
        profile, = result['layers'][0]['profiles']
        self.assertEqual((profile['z'], profile['thickness']), (8, -0.25))
        self.assertAlmostEqual(Polygon(profile['outer']).area, math.pi / 2, delta=.03)

    def test_splines_ellipses_and_3d_polylines(self):
        self.space.add_spline([(0, 0, 2), (1, 5, 3), (5, 3, 4), (6, 0, 5)])
        self.space.add_ellipse((8, 8, 6), (3, 2, 0), 0.5)
        self.space.add_polyline3d([(2, 0, 7), (2, 3, 11), (1, 4, 12)])
        self.space.add_polyline2d([(20, 0), (23, 0), (23, 4)], close=True)
        layer, = self.read()['layers']
        self.assertEqual(sorted(p['z'] for p in layer['profiles']), [0, 6])
        self.assertEqual(len(layer['lines']), 2)
        self.assertTrue(any(tuple(line[-1]) == (1, 4, 12) for line in layer['lines']))

    def test_mesh_and_3dface_keep_native_coordinates(self):
        self.space.add_3dface([(0, 0, 3), (3, 0, 8), (3, 3, 9)])
        mesh = self.space.add_mesh(dxfattribs={'layer': 'Shell'})
        with mesh.edit_data() as data:
            data.vertices = [(0, 0, 1), (4, 0, 1), (4, 4, 1), (2, 2, 1), (0, 4, 1)]
            data.faces = [(0, 1, 2, 3, 4)]
        layers = {layer['name']: layer for layer in self.read()['layers']}
        self.assertEqual(len(layers['0']['triangles']), 1)
        self.assertEqual([p[2] for p in layers['0']['triangles'][0]], [3, 8, 9])
        tris = layers['Shell']['triangles']
        self.assertEqual(len(tris), 3)
        self.assertAlmostEqual(sum(Polygon([p[:2] for p in tri]).area for tri in tris), 12)

    def test_warped_quad_keeps_each_original_xyz_vertex(self):
        vertices = [(10, 15, 4), (20, 15, 4), (20, 25, 5), (10, 25, 12)]
        self.space.add_3dface(vertices)
        triangles = self.read()['layers'][0]['triangles']
        self.assertEqual(len(triangles), 2)
        self.assertEqual({tuple(p) for tri in triangles for p in tri}, set(vertices))

    def test_layers_elevations_are_separate_and_no_unit_guess(self):
        self.doc.units = 0
        self.space.add_circle((5000, 0, 0), 2, dxfattribs={'layer': 'Lower'})
        self.space.add_circle((5000, 0, 0), 4, dxfattribs={'layer': 'Upper'})
        self.space.add_circle((5000, 0, 12), 2, dxfattribs={'layer': 'Upper'})
        result = self.read()
        self.assertIsNone(result['mmPerUnit'])
        self.assertEqual(result['detectedUnit'], 'unitless')
        self.assertEqual(len(result['layers']), 2)
        self.assertTrue(all(not p['holes'] for l in result['layers'] for p in l['profiles']))

    def test_no_synthesis_for_damaged_empty_or_unsupported_files(self):
        self.path.write_bytes(b'not a DXF file')
        with self.assertRaises(DxfError):
            parse_dxf(self.path)
        self.space.add_text('Annotation')
        with self.assertRaises(DxfError):
            self.read()

    def test_ambiguous_crossing_ring_stays_a_line(self):
        self.space.add_lwpolyline([(0, 0), (1, 1), (0, 1), (1, 0)], close=True)
        result = self.read()
        layer, = result['layers']
        self.assertFalse(layer['profiles'])
        self.assertTrue(layer['lines'])
        self.assertTrue(result['warnings'])

    def test_mixed_case_layer_references_join_in_file_layer(self):
        self.doc.layers.new('Frame')
        self.space.add_line((0, 0), (4, 0), dxfattribs={'layer': 'FRAME'})
        self.space.add_line((4, 0), (0, 4), dxfattribs={'layer': 'frame'})
        self.space.add_line((0, 4), (0, 0), dxfattribs={'layer': 'Frame'})
        layer, = self.read()['layers']
        self.assertEqual(layer['name'], 'Frame')
        self.assertEqual(len(layer['profiles']), 1)
        self.assertFalse(layer['lines'])

    def test_conflicting_hole_depth_is_explicit_and_flat_until_overridden(self):
        self.space.add_circle((0, 0), 10, dxfattribs={'thickness': 2})
        self.space.add_circle((0, 0), 3, dxfattribs={'thickness': 8})
        result = self.read()
        profile, = result['layers'][0]['profiles']
        self.assertEqual(profile['thickness'], 0)
        self.assertEqual(len(profile['holes']), 1)
        self.assertTrue(any('Conflicting' in message for message in result['warnings']))

    def test_negative_ocs_is_mapped_to_world_before_extrusion(self):
        self.space.add_circle((8, 4, 2), 3, dxfattribs={'thickness': 4, 'extrusion': (0, 0, -1)})
        profile, = self.read()['layers'][0]['profiles']
        self.assertEqual((profile['z'], profile['thickness']), (-2, -4))
        bounds = Polygon(profile['outer']).bounds
        for value, expected in zip(bounds, (-11, 1, -5, 7)):
            self.assertAlmostEqual(value, expected, places=5)

    def test_complexity_limit_is_a_clear_error(self):
        self.space.add_circle((0, 0), 5)
        with patch('app.services.dxf_geometry.MAX_POINTS', 5), self.assertRaisesRegex(DxfError, 'simplif|complex'):
            self.read()


if __name__ == '__main__':
    unittest.main()
