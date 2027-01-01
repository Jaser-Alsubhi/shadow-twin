"""Loads Python written by a model, after refusing anything it has no reason to use.

This is a guard rail for reviewed code, not a security boundary for hostile code.
The website never accepts code from visitors.
"""
import ast
import math
import re

ALLOWED_IMPORTS = {"math"}
SAFE = ("abs min max round int float bool str len range sum any all divmod sorted "
        "enumerate zip tuple list dict set isinstance ValueError").split()
# Private names, and the doors from a generator, an error or a text pattern to the rest of Python.
INSIDES = re.compile(r"_|(gi|cr|ag|tb|f|co)_|format$|format_map$|with_traceback$")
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
        if isinstance(node, ast.Attribute) and INSIDES.match(node.attr):
            raise UnsafeCode(f"attribute not allowed: {node.attr}")


def load(source: str, name: str = "price_parcel"):
    """Return the function called name defined by source."""
    check(source)
    import builtins

    def only_math(module, *args, **kwargs):
        if module not in ALLOWED_IMPORTS:
            raise UnsafeCode(f"import not allowed: {module}")
        return math

    safe = {n: getattr(builtins, n) for n in SAFE}
    safe["__import__"] = only_math
    space = {"__builtins__": safe}
    exec(compile(source, "<twin>", "exec"), space)
    if not callable(space.get(name)):
        raise UnsafeCode(f"code must define {name}")
    return space[name]
