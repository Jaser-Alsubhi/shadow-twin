"""Shows which rules of the twin produced a price.

The twin marks its rules with "# Rule N" comments. Running it under a tracer tells
which of those blocks actually did something for one parcel.
"""
import re
import sys
from dataclasses import asdict

from shadowtwin.runner import Parcel


def rule_lines(source: str) -> dict[int, int]:
    """Map line numbers that do work to the rule they belong to."""
    owner, found = None, {}
    for number, text in enumerate(source.splitlines(), 1):
        stripped = text.strip()
        marker = re.match(r"# Rule (\d+)", stripped)
        if marker:
            owner = int(marker.group(1))
        elif owner and stripped and not stripped.startswith(("#", "if ", "elif ", "else")) \
                and not stripped.endswith("= 0"):
            found[number] = owner
    return found


def rule_texts(rulebook: str) -> dict[int, str]:
    return {int(n): text.replace("**", "").strip()
            for n, text in re.findall(r"^(\d+)\.\s+(.+)$", rulebook, re.M)}


def rules_used(twin, parcel: Parcel, lines: dict[int, int]) -> list[int]:
    used = set()

    def trace(frame, event, _):
        if frame.f_code.co_filename != "<twin>":
            return None
        if event == "line" and frame.f_lineno in lines:
            used.add(lines[frame.f_lineno])
        return trace

    previous = sys.gettrace()
    sys.settrace(trace)
    try:
        twin(**asdict(parcel))
    except Exception:  # a crashing twin still has a partial trace
        pass
    finally:
        sys.settrace(previous)
    return sorted(used)
