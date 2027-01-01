"""Draws the Shadow Twin mark. Run this file to write the logo, the small icon and the README picture.

The solid circle is the old program. The lined circle is its twin. Where they agree, the lines turn white."""
from pathlib import Path

GROUND, CORAL, MATCH = "#091723", "#ff4f40", "#ffffff"
STATIC = Path(__file__).parent / "static"
LEFT, RIGHT, Y, R = 36, 64, 50, 31


def lines(colour: str, thick: float, gap: float) -> str:
    step, out = thick + gap, []
    for k in range(-8, 9):
        top = Y - thick / 2 + k * step
        if Y - R < top + thick and top < Y + R:
            out.append(f'<rect x="{RIGHT - R}" y="{top:.2f}" width="{2 * R}" height="{thick}" fill="{colour}"/>')
    return "".join(out)


def mark(thick: float = 4.4, gap: float = 4.1, key: str = "m") -> str:
    """Nothing is painted in the background colour, so the mark works on any dark ground."""
    old, twin = f'<circle cx="{LEFT}" cy="{Y}" r="{R}"', f'<circle cx="{RIGHT}" cy="{Y}" r="{R}"'
    return (f'<defs><clipPath id="{key}t">{twin}/></clipPath><clipPath id="{key}o">{old}/></clipPath>'
            f'<mask id="{key}c"><rect width="100" height="100" fill="#fff"/>{twin} fill="#000"/></mask></defs>'
            f'{old} fill="{CORAL}" mask="url(#{key}c)"/><g clip-path="url(#{key}t)">{lines(CORAL, thick, gap)}'
            f'<g clip-path="url(#{key}o)">{lines(MATCH, thick, gap)}</g></g>')


def logo() -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 18 92 64">{mark()}</svg>'


def icon() -> str:
    """For tabs and apps: on its own ground, with fewer and thicker lines so it survives 16 pixels."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="{GROUND}"/>'
            f'<g transform="translate(7 7) scale(.86)">{mark(8.4, 6.6)}</g></svg>')


if __name__ == "__main__":
    (STATIC / "logo.svg").write_text(logo() + "\n", encoding="utf-8")
    (STATIC / "icon.svg").write_text(icon() + "\n", encoding="utf-8")
