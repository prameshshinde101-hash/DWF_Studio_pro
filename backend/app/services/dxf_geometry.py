"""Convert DXF modelspace into contours, open curves, and native triangle surfaces.

The result is in the original right-handed, Z-up coordinate system and drawing
units. Consumers can therefore change a layer's extrusion without re-parsing.
"""
from __future__ import annotations

import math
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

import ezdxf
from ezdxf import units
from ezdxf.math import OCS, Vec2, Vec3, best_fit_normal
from ezdxf.math.triangulation import mapbox_earcut_2d
from ezdxf.path import make_path
from ezdxf.render import MeshBuilder
from shapely import LineString, Polygon, polygonize_full, STRtree
from shapely.errors import GEOSException

MAX_FILE_BYTES = 8 * 1024 * 1024
MAX_ENTITIES = 120_000
MAX_POINTS = 480_000
MAX_LAYERS = 256
MAX_PROFILES = 4_000
MAX_RING_POINTS = 8_192
CURVES = {'LINE', 'ARC', 'CIRCLE', 'LWPOLYLINE', 'POLYLINE', 'SPLINE', 'ELLIPSE'}
COMMON_UNITS = {
    1: ('in', 25.4), 2: ('ft', 304.8), 3: ('mi', 1_609_344),
    4: ('mm', 1), 5: ('cm', 10), 6: ('m', 1_000), 7: ('km', 1_000_000), 10: ('yd', 914.4),
}
LIMIT_MESSAGE = 'This drawing is too complex to preview. Isolate fewer layers or simplify its curves and try again.'


class DxfError(ValueError):
    """A user-facing import error."""


@dataclass
class Budget:
    entities: int = 0
    points: int = 0
    profiles: int = 0

    def count_points(self, n=1):
        self.points += n
        if self.points > MAX_POINTS:
            raise DxfError(LIMIT_MESSAGE)


def checked_point(vertex):
    point = tuple(float(value) for value in vertex)
    if any(not math.isfinite(v) or abs(v) > 1e15 for v in point):
        raise DxfError('A drawing coordinate is invalid or out of range. Repair the file or move it closer to its origin.')
    return point


class Endpoints:
    """Snap only path ends, preserving interiors and search costs on big layers."""
    def __init__(self, tolerance):
        self.tolerance = tolerance
        self.cells = defaultdict(list)

    def snap(self, point):
        col, row = (math.floor(value / self.tolerance) for value in point)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for existing in self.cells.get((col + dx, row + dy), ()):
                    if math.dist(point, existing) <= self.tolerance:
                        return existing
        self.cells[col, row].append(point)
        return point


@dataclass
class Plane:
    z: float
    tolerance: float
    paths: dict = field(default_factory=dict)
    thicknesses: dict = field(default_factory=dict)

    def __post_init__(self):
        self.endpoints = Endpoints(self.tolerance)

    def add_path(self, points, thickness):
        xy = [p[:2] for p in points]
        xy[0] = self.endpoints.snap(xy[0])
        xy[-1] = self.endpoints.snap(xy[-1])
        line = LineString(xy)
        if line.length == 0:
            return
        self.paths.setdefault(line.normalize().wkb, line)
        if thickness:
            for a, b in zip(xy, xy[1:]):
                self.thicknesses.setdefault(tuple(sorted((a, b))), set()).add(thickness)


def shell_key(ring):
    return Polygon(ring).normalize().wkb


def build_profiles(plane, layer, warnings, budget):
    polygons, cuts, dangles, invalid = polygonize_full(list(plane.paths.values()))
    for remainder in (cuts, dangles, invalid):
        for curve in remainder.geoms:
            layer['lines'].append([(x, y, plane.z) for x, y in curve.coords])

    # GEOS also returns a polygon filling each hole. Map shared rings so odd
    # depths remain holes and even-depth islands become solids again.
    cells = list(polygons.geoms)
    budget.profiles += len(cells)
    if budget.profiles > MAX_PROFILES:
        raise DxfError(LIMIT_MESSAGE)
    parents = {}
    shells = []
    for cell in cells:
        shell = shell_key(cell.exterior)
        shells.append(shell)
        for hole in cell.interiors:
            parents[shell_key(hole)] = shell

    # Crossing closed contours have no unique solid interpretation.
    tree = STRtree(cells)
    overlaps = {i for i, cell in enumerate(cells) if len(tree.query(cell, predicate='overlaps'))}
    if overlaps:
        warnings.add('Overlapping profiles were kept as outlines. Split their intersections in CAD to extrude them.')

    depths = {}
    for i, (cell, shell) in enumerate(zip(cells, shells)):
        chain = []
        key = shell
        while key in parents and key not in depths:
            chain.append(key)
            key = parents[key]
            if len(chain) > len(cells):
                raise DxfError('The drawing has ambiguous nested boundaries. Repair overlapping contours and retry.')
        depth = depths.get(key, 0)
        for child in reversed(chain):
            depth += 1
            depths[child] = depth
        if depths.get(shell, 0) % 2:
            continue
        rings = [cell.exterior, *cell.interiors]
        if i in overlaps:
            layer['lines'].extend([[(x, y, plane.z) for x, y in ring.coords] for ring in rings])
            continue
        if sum(len(ring.coords) for ring in rings) > MAX_RING_POINTS:
            raise DxfError(LIMIT_MESSAGE)
        outer = list(cell.exterior.coords)
        depths_from_file = set()
        for ring in rings:
            coordinates = list(ring.coords)
            for a, b in zip(coordinates, coordinates[1:]):
                depths_from_file.update(plane.thicknesses.get(tuple(sorted((a, b))), ()))
        if len(depths_from_file) > 1:
            thickness = 0.0
            warnings.add('Conflicting DXF thicknesses on a profile or its holes. It is shown flat until you choose a layer height.')
        else:
            thickness = next(iter(depths_from_file), None)
        layer['profiles'].append({
            'outer': outer[:-1], 'holes': [list(r.coords)[:-1] for r in cell.interiors],
            'z': plane.z, 'thickness': thickness,
        })


def curve_vertices(entity, mm_per_unit, dense):
    kind = entity.dxftype()
    if kind == 'LINE':
        return (entity.dxf.start, entity.dxf.end)
    if kind == 'LWPOLYLINE' and not entity.has_arc:
        points = list(entity.vertices_in_wcs())
        if points and entity.closed:
            points.append(points[0])
        return points
    path = make_path(entity)
    if not len(path):
        return ()
    # Cap both the absolute deviation and the fraction of the entity's extent;
    # local extents keep translations (e.g. georeferenced DXFs) out of the scale.
    controls = path.control_vertices()
    if len(controls) > MAX_POINTS:
        raise DxfError(LIMIT_MESSAGE)
    extent = max((vertex - controls[0]).magnitude for vertex in controls)
    if not math.isfinite(extent):
        raise DxfError('A curve has invalid coordinates. Repair the DXF and try again.')
    sag = max(1e-12, min(.035 / (mm_per_unit or 1), extent * .0005), extent * (.001 if dense else .00005))
    return path.flattening(distance=sag)


def add_curve(entity, layer, planes, mm_per_unit, tolerance, budget, warnings, dense):
    points = []
    for vertex in curve_vertices(entity, mm_per_unit, dense):
        budget.count_points()
        point = checked_point(vertex)
        if not points or points[-1] != point:
            points.append(point)
    if len(points) < 2:
        return
    if dense and points[0] != points[-1]:
        layer['lines'].append(points)
        return
    z = points[0][2]
    if any(abs(p[2] - z) > tolerance for p in points):
        layer['lines'].append(points)
        warnings.add('Sloped and non-horizontal curves retain their original 3D coordinates as linework.')
        return

    # Neighboring z buckets avoid missing a match just across a rounding boundary.
    bucket = round(z / tolerance)
    plane = next((p for offset in (0, -1, 1) for p in planes.get(bucket + offset, ())
                  if abs(p.z - z) <= tolerance), None)
    if plane is None:
        plane = Plane(z, tolerance)
        planes[bucket].append(plane)
    thickness = float(getattr(entity.dxf, 'thickness', 0.0))
    if not math.isfinite(thickness):
        raise DxfError('A DXF thickness is invalid. Correct the entity or remove its thickness.')
    if thickness:
        normal = entity.dxf.get('extrusion', Vec3(0, 0, 1)).normalize()
        if abs(normal.z) < 1 - 1e-9:
            warnings.add('An oblique thickness requires a manual vertical layer height.')
            thickness = 0
        else:
            thickness *= normal.z
    plane.add_path(points, thickness)


def triangulate_face(vertices):
    if len(vertices) == 3:
        yield vertices
        return
    # A DXF quad may be warped. Project solely to choose interior diagonals
    # and emit the original XYZ at each selected vertex.
    relative = [point - vertices[0] for point in vertices]
    plane = OCS(best_fit_normal(relative))
    xy = [Vec2(plane.from_wcs(point)) for point in relative]
    if not Polygon(xy).is_valid:
        raise DxfError('A mesh face has a crossing or collapsed boundary. Triangulate it in CAD and retry.')
    original = dict(zip(xy, vertices))
    for triangle in mapbox_earcut_2d(xy):
        yield [original[point] for point in triangle]


def add_mesh(entity, layer, budget):
    kind = entity.dxftype()
    if kind == '3DFACE':
        faces = [entity.wcs_vertices()]
    elif kind == 'MESH':
        faces = MeshBuilder.from_mesh(entity).faces_as_vertices()
    else:
        faces = MeshBuilder.from_polyface(entity).faces_as_vertices()
    for face in faces:
        if len(face) > MAX_RING_POINTS:
            raise DxfError(LIMIT_MESSAGE)
        vertices = []
        for vertex in face:
            if not vertices or vertex != vertices[-1]:
                vertices.append(vertex)
        if vertices and vertices[-1] == vertices[0]:
            vertices.pop()
        if len(vertices) < 3:
            continue
        for triangle in triangulate_face(vertices):
            a, b, c = triangle
            if (b - a).cross(c - a).magnitude_square == 0:
                continue
            budget.count_points(3)
            layer['triangles'].append([checked_point(v) for v in triangle])


def read_drawing(path, max_bytes=MAX_FILE_BYTES):
    size = path.stat().st_size
    if size > max_bytes:
        raise DxfError(f'This drawing exceeds the {max_bytes // (1024 * 1024)} MiB DXF processing limit. Export a smaller selection.')
    if not size:
        raise DxfError('The selected file is empty. Choose a DXF with model-space geometry.')
    with path.open('rb') as stream:
        binary = stream.read(22).startswith(b'AutoCAD Binary DXF')
        stream.seek(max(0, size - 1024))
        tail = stream.read()
    # ezdxf tolerates a missing EOF in some partial ASCII drawings.
    if not binary:
        last = tail.rstrip().splitlines()[-2:]
        if len(last) != 2 or [line.strip().upper() for line in last] != [b'0', b'EOF']:
            raise DxfError('The DXF is incomplete or has an invalid end marker. Re-export the drawing as DXF.')
    try:
        return ezdxf.readfile(path, errors='replace')
    except (ezdxf.DXFError, OSError, ValueError, IndexError, TypeError, OverflowError) as exc:
        raise DxfError('The file is damaged or is not a readable DXF. Re-export it from your CAD application.') from exc


def placed_entities(entities, budget, skipped, inherited='0', ancestors=()):
    for entity in entities:
        budget.entities += 1
        if budget.entities > MAX_ENTITIES:
            raise DxfError(LIMIT_MESSAGE)
        name = entity.dxf.get('layer', '0')
        layer = inherited if name == '0' else name
        if entity.dxftype() != 'INSERT':
            yield entity, layer
            continue
        block = entity.dxf.name.casefold()
        if block in ancestors or len(ancestors) >= 32:
            raise DxfError('The drawing contains cyclic or excessively nested block references.')
        if entity.dxf.row_count * entity.dxf.column_count > MAX_ENTITIES:
            raise DxfError(LIMIT_MESSAGE)
        if entity.block() is None:
            skipped['unresolved block reference'] += 1
            continue
        def skip(child, reason):
            skipped[child.dxftype()] += 1
        inserts = entity.multi_insert() if entity.mcount > 1 else (entity,)
        for insert in inserts:
            children = insert.virtual_entities(skipped_entity_callback=skip)
            yield from placed_entities(children, budget, skipped, layer, ancestors + (block,))


def parse_document(doc):
    code = int(doc.header.get('$INSUNITS', 0))
    try:
        mm_per_unit = units.conversion_factor(code, units.MM) if code > 0 else None
    except (ValueError, IndexError, TypeError):
        mm_per_unit = None
    if code in COMMON_UNITS:
        unit, mm_per_unit = COMMON_UNITS[code]
    else:
        unit = units.unit_name(code) if mm_per_unit is not None else 'unitless'
    warnings = set()
    if mm_per_unit is None:
        warnings.add('The file has no recognized drawing unit. Choose its units before exporting.')
    # One micron in a declared physical unit; a small absolute drawing-unit
    # tolerance is used when the original units have not been declared.
    tolerance = .001 / mm_per_unit if mm_per_unit else .000001
    layers = {}
    planes = defaultdict(lambda: defaultdict(list))
    # DXF table identifiers are case-insensitive; entity references need not
    # use the same capitalization as their table entry.
    layer_names = {item.dxf.name.casefold(): item.dxf.name for item in doc.layers}
    skipped = Counter()
    budget = Budget()
    space = doc.modelspace()
    dense = len(space) > 20_000
    if dense:
        warnings.add('For this dense drawing, open paths are shown as linework. Closed contours can still be extruded.')
    for entity, reference in placed_entities(space, budget, skipped):
        kind = entity.dxftype()
        if kind not in CURVES and kind not in {'MESH', '3DFACE'}:
            skipped[kind] += 1
            continue
        name = layer_names.setdefault(reference.casefold(), reference)
        layer = layers.setdefault(name, {'name': name, 'profiles': [], 'lines': [], 'triangles': []})
        if len(layers) > MAX_LAYERS:
            raise DxfError(LIMIT_MESSAGE)
        try:
            if kind in {'MESH', '3DFACE'} or (kind == 'POLYLINE' and (entity.is_poly_face_mesh or entity.is_polygon_mesh)):
                add_mesh(entity, layer, budget)
            else:
                add_curve(entity, layer, planes[name], mm_per_unit, tolerance, budget, warnings, dense)
        except DxfError:
            raise
        except (ezdxf.DXFError, GEOSException, ArithmeticError, ValueError, IndexError, TypeError) as exc:
            raise DxfError(f'A {kind} entity has invalid geometry. Repair that entity and re-export the DXF.') from exc

    if skipped:
        summary = ', '.join(f'{count} {kind}' for kind, count in sorted(skipped.items()))
        warnings.add(f'Unsupported entities were skipped ({summary}).')
    try:
        for name, buckets in planes.items():
            for group in buckets.values():
                for plane in group:
                    build_profiles(plane, layers[name], warnings, budget)
    except GEOSException as exc:
        raise DxfError('The contours could not be joined. Repair overlapping or invalid paths in the drawing.') from exc
    result = [layer for layer in layers.values() if layer['profiles'] or layer['lines'] or layer['triangles']]
    if not result:
        raise DxfError('No supported model-space geometry was found. Export curves or mesh faces, and explode blocks if needed.')
    if any(layer['lines'] for layer in result):
        warnings.add('Open or ambiguous contours are displayed as lines. Close them in CAD to create solids.')
    return {'detectedUnit': unit, 'mmPerUnit': mm_per_unit, 'layers': result, 'warnings': sorted(warnings)}


def parse_dxf(path):
    return parse_document(read_drawing(Path(path)))
