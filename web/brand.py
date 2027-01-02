"""Draws the Shadow Twin mark. Run this file to write the logo, the small icon and the README picture.

The solid circle is the old program. The lined circle is its twin. Where they agree, the lines turn white."""
from pathlib import Path

GROUND, GREEN, MATCH = "#0b1a1c", "#1fb5ac", "#ffffff"
STATIC = Path(__file__).parent / "static"
LEFT, RIGHT, Y, R = 36, 64, 50, 31


def bars(colour: str, x: float, width: float, count: int = 6, thick: float = .84, thin: float = .22) -> str:
    """Bars that get thinner from top to bottom, so the twin fades like a shadow."""
    step, out = 2 * R / count, []
    for i in range(count):
        tall = step * (thick - (thick - thin) * i / (count - 1))
        out.append(f'<rect x="{x}" y="{Y - R + i * step + (step - tall) / 2:.2f}" width="{width}" height="{tall:.2f}" fill="{colour}"/>')
    return "".join(out)


def mark(count: int = 6, thin: float = .22, cut: float = 2.6, key: str = "m") -> str:
    """The gap between the circles is cut out, not painted, so the mark works on any dark ground."""
    old, twin = f'<circle cx="{LEFT}" cy="{Y}" r="{R}"', f'<circle cx="{RIGHT}" cy="{Y}" r="{R}"'
    green, white = (bars(c, RIGHT - R, 2 * R, count, thin=thin) for c in (GREEN, MATCH))
    return (f'<defs><clipPath id="{key}t">{twin}/></clipPath><clipPath id="{key}o">{old} class="l"/></clipPath>'
            f'<mask id="{key}c" maskUnits="userSpaceOnUse" x="-20" y="0" width="140" height="100"><rect x="-20" width="140" height="100" fill="#fff"/>'
            f'{twin} class="r" fill="#000" stroke="#000" stroke-width="{2 * cut}"/></mask></defs>'
            f'<g mask="url(#{key}c)">{old} class="l" fill="{GREEN}"/></g><g class="r"><g clip-path="url(#{key}t)">{green}</g></g>'
            f'<g clip-path="url(#{key}o)"><g class="r"><g clip-path="url(#{key}t)">{white}</g></g></g>')


def moving(key: str = "a", apart: float = 33) -> str:
    """The same drawing with its circles marked, so that mark.js can slide them."""
    one = lambda side, more="": f'<circle class="c{side}" cx="50" cy="{Y}" r="{R}"{more}/>'  # noqa: E731
    return (f'<svg class="mark" viewBox="-16 16 132 68" data-apart="{apart}" aria-hidden="true"><defs><clipPath id="{key}T">{one("r")}</clipPath><clipPath id="{key}O">{one("l")}</clipPath>'
            f'<mask id="{key}M" maskUnits="userSpaceOnUse" x="-30" y="0" width="160" height="100"><rect x="-30" width="160" height="100" fill="#fff"/>{one("r", ' fill="#000" stroke="#000" stroke-width="5.2"')}</mask></defs>'
            f'{one("l", f' fill="{GREEN}" mask="url(#{key}M)"')}<g clip-path="url(#{key}T)">{bars(GREEN, -20, 140)}<g clip-path="url(#{key}O)">{bars("var(--match)", -20, 140)}</g></g></svg>')


def logo() -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 18 92 64">{mark()}</svg>'


def icon() -> str:
    """For tabs and apps: on its own ground, with fewer and thicker lines so it survives 16 pixels."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="{GROUND}"/>'
            f'<g transform="translate(7 7) scale(.86)">{mark(4, .4, 3.4)}</g></svg>')


if __name__ == "__main__":
    (STATIC / "logo.svg").write_text(logo() + "\n", encoding="utf-8")
    (STATIC / "icon.svg").write_text(icon() + "\n", encoding="utf-8")
