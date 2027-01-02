const hero = Mark.on(document.querySelector(".hero .mark")), form = $("f");
requestAnimationFrame(() => setTimeout(() => hero.to(14), 300));
const reading = () => { const d = new FormData(form); return { weight_g: Number(d.get("weight_g")), zone: Number(d.get("zone")), fragile: d.has("fragile"), member: d.has("member"), value: Math.round(Number(d.get("value")) * 100), day: Number(d.get("day")) }; };
async function price(show = true) {
  if (!form.reportValidity()) return;
  busy($("go"), true);
  try {
    const r = await ask("/api/price", reading()), old = answerText([r.legacy.status, r.legacy.price]), now = answerText([r.twin.status, r.twin.price]), gap = r.twin.price - r.legacy.price;
    $("old").textContent = old; $("new").textContent = now;
    $("two").className = r.match ? "same" : "";
    $("verdict").className = `verdict${r.match ? "" : " off"}`;
    $("verdict").textContent = r.match ? (r.unsure ? t("They agree, but the rebuilt program is not sure here. Mistakes were found close by.", "متفقان، لكن البرنامج الجديد غير متأكد هنا، فقد ظهرت أخطاء قريبة.") : t("They agree.", "متفقان.")) : t(`They differ by ${sar(Math.abs(gap))}. The rebuilt program never learned the smallest insurance fee.`, `يختلفان بمقدار ${sar(Math.abs(gap))}. لم يتعلم البرنامج الجديد الحد الأدنى لرسوم التأمين.`);
    $("why").replaceChildren(...Object.entries(r.texts).map(([n, text]) => { const li = make("li", text); li.value = Number(n); li.dir = "ltr"; li.lang = "en"; return li; }));
    if (show) hero.to(r.match ? 14 : 24);
  } catch (error) { $("verdict").className = "verdict off"; $("verdict").textContent = error.message; }
  busy($("go"), false);
}
form.onsubmit = (event) => { event.preventDefault(); price(); };
$("odd").onclick = () => { Object.assign(form.elements.weight_g, { value: 4271 }); form.elements.zone.value = 3; form.elements.value.value = 520; form.elements.day.value = 1; form.elements.fragile.checked = form.elements.member.checked = false; price(); };
price(false);
