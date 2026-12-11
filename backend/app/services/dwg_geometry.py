"""Read DWG model space and referenced blocks using the native DWG decoder."""
from pathlib import Path
from tempfile import TemporaryDirectory

import dwgtodxf

from app.services.dxf_geometry import DxfError, MAX_FILE_BYTES, parse_document, read_drawing


# DWG is compressed. The expanded DXF can be larger than the upload.
MAX_DECODED_BYTES = 64 * 1024 * 1024


def parse_dwg(path):
    source = Path(path)
    if source.stat().st_size > MAX_FILE_BYTES:
        raise DxfError('The DWG exceeds the 8 MiB upload limit. Export a smaller selection.')
    with source.open('rb') as stream:
        signature = stream.read(6)
    if not (signature.startswith(b'AC10') and signature[4:].isdigit()):
        raise DxfError('The file has no recognized DWG header. Check the file type or re-export it from CAD.')
    with TemporaryDirectory(prefix='dwg-decode-') as directory:
        converted = Path(directory) / 'drawing.dxf'
        try:
            dwgtodxf.to_dxf(source, converted)
        except dwgtodxf.UnsupportedVersionError as exc:
            raise DxfError('This DWG version is unsupported. Export the model space as DXF and upload it again.') from exc
        except (dwgtodxf.DwgError, ValueError, OSError) as exc:
            raise DxfError('The DWG could not be decoded. Repair or re-export the drawing as DXF.') from exc
        return parse_document(read_drawing(converted, max_bytes=MAX_DECODED_BYTES))
