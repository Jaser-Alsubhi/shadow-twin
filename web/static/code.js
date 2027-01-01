const texts = JSON.parse($("texts").textContent), blocks = [...document.querySelectorAll("#both button")], tabs = [...document.querySelectorAll("#tabs [data-rule]")];
function light(rules) {
  const has = (b) => b.dataset.rules.split(" ").some((r) => rules.includes(r));
  for (const b of blocks) { b.classList.toggle("lit", rules.length > 0 && has(b)); b.classList.toggle("dim", rules.length > 0 && !has(b)); b.setAttribute("aria-pressed", String(rules.length > 0 && has(b))); }
  for (const b of tabs) b.setAttribute("aria-pressed", String(rules.includes(b.dataset.rule)));
  $("words").hidden = !rules.length;
  $("words").textContent = rules.map((r) => `${r}. ${texts[r]}`).join("\n");
}
for (const b of blocks) b.onclick = () => light(b.classList.contains("lit") && blocks.some((x) => x.classList.contains("dim")) ? [] : b.dataset.rules.split(" "));
for (const b of tabs) b.onclick = () => light(b.getAttribute("aria-pressed") === "true" ? [] : [b.dataset.rule]);
$("all").onclick = () => light([]);
light([]);
