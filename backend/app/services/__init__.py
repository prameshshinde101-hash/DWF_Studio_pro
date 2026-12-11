"""Load service classes on demand so CAD workers only import their geometry reader."""
from importlib import import_module

_MODULES = {
    "DWFParserService": "dwf_parser",
    "DemoProjectService": "demo_service",
    "CostEstimationEngine": "cost_engine",
    "AIService": "ai_service",
}
__all__ = list(_MODULES)


def __getattr__(name):
    if name not in _MODULES:
        raise AttributeError(name)
    service = getattr(import_module(f".{_MODULES[name]}", __name__), name)
    globals()[name] = service
    return service
