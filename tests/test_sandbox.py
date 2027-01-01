import pytest

from shadowtwin.sandbox import UnsafeCode, load


@pytest.mark.parametrize("code", [
    "import os", "from subprocess import run", "open('x')",
    "().__class__", "__import__('os')",
    "g = (g.gi_frame.f_back.f_builtins for _ in [1])", "x = '{0.__class__}'.format(1)", "x = '{0.__class__}'.format_map({})",
    "try:\n    1 / 0\nexcept Exception as e:\n    e.with_traceback(None).tb_frame",
])
def test_sandbox_refuses(code):
    with pytest.raises(UnsafeCode):
        load(code)
