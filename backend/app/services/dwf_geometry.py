"""Read published DWF sheet vectors or a model-space DXF attached to the package."""
from __future__ import annotations

import math
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile, is_zipfile

import ezdwf
from ezdxf.math import Bezier3P, Bezier4P, Vec2
from shapely.errors import GEOSException

from app.services.dxf_geometry import (
    MAX_ENTITIES, MAX_FILE_BYTES, MAX_LAYERS, MAX_POINTS, LIMIT_MESSAGE,
    Budget, DxfError, Plane, build_profiles, checked_point, parse_dxf,
)

MIB = 1024**2
LIMITS = ezdwf.ParseLimits(
    max_file_size=32 * MIB, max_archive_entries=4096, max_entry_size=32 * MIB,
    max_total_uncompressed_size=64 * MIB, max_xml_size=8 * MIB,
    max_w2d_decompressed_size=32 * MIB, max_w2d_entities=MAX_ENTITIES,
    max_w2d_points_per_entity=MAX_POINTS, max_w2d_total_points=MAX_POINTS,
    max_xps_visuals=MAX_ENTITIES, max_xps_path_segments=MAX_POINTS,
)
UNITS = {
    'dip': 25.4 / 96, 'mm': 1, 'millimeter': 1, 'millimeters': 1,
    'cm': 10, 'centimeters': 10, 'm': 1000, 'meters': 1000,
    'in': 25.4, 'inch': 25.4, 'inches': 25.4, 'ft': 304.8, 'feet': 304.8,
}
NO_VECTORS = ('No supported drawing vectors were found. Export model-space curves or '
              'mesh faces as DXF, or publish a DWFx with a vector sheet.')
NATIVE_3D = ('This package contains a W3D model. Export its mesh faces as DXF to '
             'keep the original 3D geometry, or publish a 2D vector sheet.')


def _arc(center, x_axis, y_axis, start, sweep):
    if not math.isfinite(sweep) or abs(sweep) > 360.0001:
        raise DxfError('The drawing contains an invalid arc.')
    steps = max(2, math.ceil(abs(sweep) / 5))
    for step in range(steps + 1):
        angle = math.radians(start + sweep * step / steps)
        yield (center.x + x_axis.x * math.cos(angle) + y_axis.x * math.sin(angle),
               center.y + x_axis.y * math.cos(angle) + y_axis.y * math.sin(angle))


def _xy(point):
    return point.x, point.y


def _bezier(*points):
    curve = Bezier3P if len(points) == 3 else Bezier4P
    return [_xy(v) for v in curve([Vec2(_xy(p)) for p in points]).approximate(24)]


def _path_figure(figure):
    current = figure.start
    yield _xy(current)
    for segment in figure.segments:
        if segment.kind == 'quadratic_bezier':
            yield from _bezier(current, segment.control, segment.end)[1:]
        elif segment.kind == 'cubic_bezier':
            yield from _bezier(current, segment.control1, segment.control2, segment.end)[1:]
        elif segment.kind == 'elliptical_arc':
            samples = list(_arc(segment.center, segment.x_axis, segment.y_axis,
                                segment.start_angle_degrees, segment.sweep_angle_degrees))
            yield from samples[1:-1]
            yield _xy(segment.end)
        elif segment.kind == 'line':
            yield _xy(segment.end)
        else:
            raise DxfError('A sheet path uses unsupported curve segments. Export the drawing as DXF.')
        current = segment.end


def _entity_paths(entity):
    if entity.kind == 'PATH':
        for figure in entity.path:
            yield _path_figure(figure), figure.closed
    elif entity.kind in {'LINE', 'POLYGON', 'POLYLINE'}:
        yield map(_xy, entity.points), entity.closed or entity.kind == 'POLYGON'
    elif entity.kind == 'CONTOUR_SET':
        for contour in entity.contours:
            yield map(_xy, contour), True
    elif entity.kind in {'CIRCLE', 'ELLIPSE', 'ARC'}:
        start = entity.start_angle_degrees or 0
        end = entity.end_angle_degrees
        sweep = 360 if entity.closed or end is None else (end - start) % 360 or 360
        yield _arc(entity.center, entity.x_axis, entity.y_axis, start, sweep), entity.closed
    elif entity.kind == 'POLYBEZIER' and len(entity.points) >= 4:
        def segments():
            yield _xy(entity.points[0])
            for i in range(0, len(entity.points) - 3, 3):
                yield from _bezier(*entity.points[i:i + 4])[1:]
        yield segments(), entity.closed
    elif entity.kind == 'GOURAUD_POLYLINE':
        yield (_xy(p.point) for p in entity.colored_points), entity.closed


def _read_sheet(reader, index, warnings):
    sheet = reader.sheets[index]
    unit = (sheet.units or 'unitless').lower()
    factor = UNITS.get(unit)
    planes = {}
    layers = {}
    skipped = Counter()
    budget = Budget()
    if reader.entity_count(index) > MAX_ENTITIES:
        raise DxfError(LIMIT_MESSAGE)

    def layer_for(name):
        if name not in layers:
            if len(layers) >= MAX_LAYERS:
                raise DxfError(LIMIT_MESSAGE)
            layers[name] = {'name': name, 'lines': [], 'profiles': [], 'triangles': []}
        return layers[name]

    for entity in reader.entities(index):
        if not entity.style.visible or entity.style.opacity <= 0 or entity.is_markup:
            continue
        if entity.clips:
            warnings.add('Sheet clipping masks are omitted. Outlines may extend beyond the printed region.')
        name = entity.layer
        if entity.kind in {'POLYTRIANGLE', 'TEXTURED_POLYTRIANGLE', 'GOURAUD_POLYTRIANGLE'}:
            vertices = (p.point for p in entity.colored_points) if entity.kind == 'GOURAUD_POLYTRIANGLE' else entity.points
            strip = [checked_point((p.x, p.y, 0.)) for p in vertices]
            budget.count_points(3 * max(0, len(strip) - 2))
            for i in range(len(strip) - 2):
                a, b, c = strip[i:i + 3]
                cross = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
                if cross:
                    layer_for(name)['triangles'].append([a, b, c] if cross > 0 else [b, a, c])
            continue
        found = False
        for source, closed in _entity_paths(entity):
            points = []
            for raw in source:
                budget.count_points()
                point = checked_point(raw)
                if not points or point != points[-1]:
                    points.append(point)
            if len(points) < 2:
                continue
            if closed and points[-1] != points[0]:
                points.append(points[0])
            if name not in planes:
                layer_for(name)
                planes[name] = Plane(0., .001 / factor if factor else .000001)
            planes[name].add_path(points, None)
            found = True
        if not found:
            skipped[entity.kind] += 1

    for name, plane in planes.items():
        build_profiles(plane, layers[name], warnings, budget)
    geometry = [layer for layer in layers.values() if layer['profiles'] or layer['lines'] or layer['triangles']]
    if not geometry:
        return None
    if skipped:
        summary = ', '.join(f'{count} {kind}' for kind, count in sorted(skipped.items()))
        warnings.add(f'Sheet objects omitted from the contour model: {summary}.')
    if factor is None:
        warnings.add('The sheet has no recognized paper unit. Set drawing units and scale before export.')
    warnings.add('These are published 2D sheet coordinates. Set the drawing scale and extrusion heights to model full-size parts.')
    if len(reader.sheets) > 1:
        warnings.add(f'Showing sheet {index + 1} of {len(reader.sheets)} ({sheet.title or sheet.name}). Export individual sheets to open others.')
    return {'detectedUnit': unit, 'mmPerUnit': factor, 'layers': geometry, 'warnings': sorted(warnings)}


def _inspect_archive(path):
    """Identify attached model-space source files without extracting archive paths."""
    with ZipFile(path) as archive:
        members = archive.infolist()
        if (len(members) > LIMITS.max_archive_entries
                or sum(i.file_size for i in members) > LIMITS.max_total_uncompressed_size
                or any(i.file_size > LIMITS.max_entry_size for i in members)):
            raise DxfError('This DWF package is too large after decompression. Export a smaller sheet.')
        drawings = [i for i in members if i.filename.lower().endswith('.dxf')]
        if drawings:
            drawing = drawings[0]
            if drawing.file_size > MAX_FILE_BYTES:
                raise DxfError('The attached DXF exceeds 8 MiB. Export a smaller selection.')
            with TemporaryDirectory(prefix='dwf-source-') as folder:
                target = Path(folder) / 'source.dxf'
                target.write_bytes(archive.read(drawing))
                model = parse_dxf(target)
            model['warnings'].append(f'Opened embedded DXF {drawing.filename} ({len(drawings)} DXF attachment(s)).')
            return model, False
        return None, any(i.filename.lower().endswith('.w3d') for i in members)


def parse_dwf(path):
    path = Path(path)
    if path.stat().st_size > LIMITS.max_file_size:
        raise DxfError('This DWF exceeds the 32 MiB import limit.')
    has_w3d = False
    if is_zipfile(path):
        try:
            model, has_w3d = _inspect_archive(path)
        except (BadZipFile, RuntimeError, NotImplementedError) as exc:
            raise DxfError('The DWF package is damaged, encrypted or unreadable. Re-publish the drawing.') from exc
        if model:
            return model

    try:
        reader = ezdwf.open_drawing(path, limits=LIMITS, consume=True)
        warnings = set()
        if has_w3d:
            warnings.add('Only the published sheet is shown. The W3D model is omitted.')
        for diagnostic in reader.diagnostics:
            if 'LIMIT' in diagnostic.code:
                raise DxfError(LIMIT_MESSAGE)
            warnings.add(f'DWF reader: {diagnostic.message[:200]}')
        for index in range(len(reader.sheets)):
            result = _read_sheet(reader, index, warnings.copy())
            if result:
                return result
    except DxfError:
        raise
    except ezdwf.DwfLimitError as exc:
        raise DxfError(LIMIT_MESSAGE) from exc
    except (ezdwf.DwfError, GEOSException, ValueError, ArithmeticError) as exc:
        if has_w3d:
            raise DxfError(NATIVE_3D) from exc
        raise DxfError(f'This DWF has no readable vector sheet. {NO_VECTORS}') from exc
    raise DxfError(NATIVE_3D if has_w3d else NO_VECTORS)
