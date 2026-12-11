"""A single short-lived process isolates each native geometry import."""
import json
import sys
from pathlib import Path


def main():
    if sys.platform.startswith("linux"):
        import resource
        cap = 1536 * 1024 * 1024
        soft, hard = resource.getrlimit(resource.RLIMIT_AS)
        caps = [item for item in (cap, soft, hard) if item != resource.RLIM_INFINITY]
        resource.setrlimit(resource.RLIMIT_AS, (min(caps), hard))
    from app.services.dxf_geometry import DxfError, parse_dxf

    try:
        path = Path(sys.argv[1])
        if path.suffix.lower() == ".dwg":
            from app.services.dwg_geometry import parse_dwg
            result = parse_dwg(path)
        elif path.suffix.lower() in (".dwf", ".dwfx"):
            from app.services.dwf_geometry import parse_dwf
            result = parse_dwf(path)
        else:
            result = parse_dxf(path)
        encoded = json.dumps(result, allow_nan=False, separators=(",", ":"))
        if len(encoded) > 20 * 1024 * 1024:
            raise DxfError("This model is too large to display. Export a smaller selection of layers.")
    except DxfError as error:
        sys.stdout.write(str(error))
        return 2
    sys.stdout.write(encoded)
    return 0


if __name__ == "__main__":
    sys.exit(main())
