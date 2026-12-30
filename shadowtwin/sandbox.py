"""Loads Python written by a model, after refusing anything it has no reason to use.

This is a guard rail for reviewed code, not a security boundary for hostile code.
The website never accepts code from visitors.
"""
import ast
import math

ALLOWED_IMPORTS = {"math"}
SAFE = ("abs min max round int float bool str len range sum any all divmod sorted "
        "enumerate zip tuple list dict set isinstance ValueError").split()
BANNED_NAMES = {"eval", "exec", "open", "compile", "getattr", "setattr", "globals",
                "locals", "vars", "input", "__import__", "breakpoint"}


class UnsafeCode(ValueError):
    pass


def check(source: str) -> None:
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            names = [node.module or ""]
        else:
            names = []
        if any(n not in ALLOWED_IMPORTS for n in names):
            raise UnsafeCode(f"import not allowed: {names}")
        if isinstance(node, ast.Name) and (node.id in BANNED_NAMES or node.id.startswith("__")):
            raise UnsafeCode(f"name not allowed: {node.id}")
        if isinstance(node, ast.Attribute) and node.attr.startswith("_"):
            raise UnsafeCode(f"attribute not allowed: {node.attr}")


def load(source: str):
    """Return the function price_parcel defined by source."""
    check(source)
    import builtins

    def only_math(name, *args, **kwargs):
        if name not in ALLOWED_IMPORTS:
            raise UnsafeCode(f"import not allowed: {name}")
        return math

    safe = {name: getattr(builtins, name) for name in SAFE}
    safe["__import__"] = only_math
    space = {"__builtins__": safe}
    exec(compile(source, "<twin>", "exec"), space)
    if not callable(space.get("price_parcel")):
        raise UnsafeCode("code must define price_parcel")
    return space["price_parcel"]
