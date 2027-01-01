// Runs before the page is drawn, so a light page or larger text never flashes.
{
  const root = document.documentElement, keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage is off */ } return null; };
  for (const [name, key] of [["look", "look"], ["size", "size"]]) { const v = keep(key); if (v) root.dataset[name] = v; }
  addEventListener("DOMContentLoaded", () => {
    const flip = (id, name, on) => { const b = document.getElementById(id), show = () => b.setAttribute("aria-pressed", String(root.dataset[name] === on)); show(); b.onclick = () => { root.dataset[name] = root.dataset[name] === on ? "" : on; keep(name, root.dataset[name]); show(); }; };
    flip("light", "look", "light");
    flip("large", "size", "large");
    const burger = document.getElementById("burger"), links = document.getElementById("links");
    burger.onclick = () => { const open = links.classList.toggle("open"); burger.setAttribute("aria-expanded", String(open)); };
    const menus = [...links.querySelectorAll("details")];
    for (const m of menus) m.addEventListener("toggle", () => { if (m.open) for (const o of menus) if (o !== m) o.open = false; });
    addEventListener("click", (event) => { for (const m of menus) if (!m.contains(event.target)) m.open = false; });
    addEventListener("keydown", (event) => { if (event.key !== "Escape") return; for (const m of menus) if (m.open) { m.open = false; m.querySelector("summary").focus(); } if (links.classList.contains("open")) { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); burger.focus(); } });
  });
}
