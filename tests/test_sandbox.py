import pytest

from shadowtwin.sandbox import UnsafeCode, load


@pytest.mark.parametrize("code", [
    "import os", "from subprocess import run", "open('x')",
    "().__class__", "__import__('os')",
])
def test_sandbox_refuses(code):
    with pytest.raises(UnsafeCode):
        load(code)
