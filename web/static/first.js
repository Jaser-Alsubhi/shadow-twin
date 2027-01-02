// Runs before the page is drawn, so a light page never flashes.
{
  const root = document.documentElement, keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage is off */ } return null; };
  { const v = keep("look"); if (v) root.dataset.look = v; }
  addEventListener("DOMContentLoaded", () => {
    const flip = (id, name, on) => { const b = document.getElementById(id), show = () => b.setAttribute("aria-pressed", String(root.dataset[name] === on)); show(); const turn = () => { root.dataset[name] = root.dataset[name] === on ? "" : on; keep(name, root.dataset[name]); show(); }; b.onclick = () => { if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(turn); else turn(); }; };
    // A soft ring grows from where a button was pressed.
    addEventListener("pointerdown", (e) => {
      const b = e.target.closest?.("button:not(.plain):not(:disabled), .button");
      if (!b || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const at = b.getBoundingClientRect(), ring = document.createElement("span");
      ring.className = "ripple"; ring.setAttribute("aria-hidden", "true");
      ring.style.left = `${e.clientX - at.left}px`; ring.style.top = `${e.clientY - at.top}px`; ring.style.setProperty("--size", `${Math.max(at.width, at.height) * 2.2}px`);
      b.append(ring); setTimeout(() => ring.remove(), 600);
    });
    addEventListener("touchstart", () => {}, { passive: true });  // lets an iPhone show a button being pressed
    flip("light", "look", "light");
    const burger = document.getElementById("burger"), links = document.getElementById("links");
    burger.onclick = () => { const open = links.classList.toggle("open"); burger.setAttribute("aria-expanded", String(open)); };
    const menus = [...links.querySelectorAll("details")];
    for (const m of menus) m.addEventListener("toggle", () => { if (m.open) for (const o of menus) if (o !== m) o.open = false; });
    addEventListener("click", (event) => { for (const m of menus) if (!m.contains(event.target)) m.open = false; });
    addEventListener("keydown", (event) => { if (event.key !== "Escape") return; for (const m of menus) if (m.open) { m.open = false; m.querySelector("summary").focus(); } if (links.classList.contains("open")) { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); burger.focus(); } });
  });
}
