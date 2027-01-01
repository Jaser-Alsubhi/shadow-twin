const SVG = "http://www.w3.org/2000/svg", draw = (tag, attrs, text) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text) n.textContent = text; return n; };
const form = $("f"), reached = (n) => { for (let i = 1; i <= n; i++) $(`s${i}`).classList.add("on"); };
function chart(data, value) {
  const W = innerWidth < 700 ? 440 : 900, H = 320, L = 62, B = 34, xs = data.points.map((p) => p[0]), ys = data.points.map((p) => p[1]), tick = [5, 10, 20, 25, 50].map((v) => v * 100).find((v) => v * 5 >= Math.max(...ys) * 1.05) || 10000, top = tick * Math.ceil((Math.max(...ys) * 1.05) / tick), end = value ? 200000 : 12000, x = (v) => L + (v / end) * (W - L - 12), y = (v) => H - B - (v / top) * (H - B - 12);
  const svg = draw("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": t(`The price at ${data.points.length} points, with ${data.jumps.length} jumps`, `السعر عند ${data.points.length} نقطة، وفيه ${data.jumps.length} قفزات`) });
  for (let v = 0; v <= top; v += tick) { svg.append(draw("line", { x1: L, x2: W - 12, y1: y(v), y2: y(v), class: "axis" }), draw("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, (v / 100).toFixed(0))); }
  let path = `M${x(xs[0])} ${y(ys[0])}`;
  data.points.slice(1).forEach(([a, b], i) => { const j = data.jumps.find((q) => q.last >= xs[i] && q.next <= a); path += j ? `L${x(j.last)} ${y(ys[i])}L${x(j.next)} ${y(j.after)}L${x(a)} ${y(b)}` : `L${x(a)} ${y(b)}`; });
  for (const j of data.jumps) svg.append(draw("line", { x1: x(j.next), x2: x(j.next), y1: 8, y2: H - B, class: "jump" }));
  svg.append(draw("path", { d: path, class: "path" }));
  for (let i = 0; i <= 5; i++) { const v = (end / 5) * i; svg.append(draw("text", { x: x(v), y: H - 10, "text-anchor": i === 5 ? "end" : "middle" }, num(value ? v / 100 : v))); }
  return svg;
}
$("probe").onclick = async () => {
  const d = new FormData(form), field = d.get("field"), money = field === "value", unit = money ? t("SAR", "ريال") : t("g", "غ"), show = (n) => `${num(money ? n / 100 : n)} ${unit}`;
  busy($("probe"), true, t("Asking", "نسأل"));
  $("say1").textContent = "";
  try {
    const r = await ask("/api/probe", { field, zone: Number(d.get("zone")) });
    $("chart").replaceChildren(chart(r, money));
    $("say1").textContent = r.jumps.length ? t(`${r.asked} questions, ${r.jumps.length} jumps found.`, `${r.asked} سؤالاً، ووُجدت ${r.jumps.length} قفزات.`) : t(`${r.asked} questions and no jump. Here the price climbs in a straight line.`, `${r.asked} سؤالاً ولا قفزة. يرتفع السعر هنا في خط مستقيم.`);
    $("jumps").replaceChildren(...(r.jumps.length ? [grid([t("Last one at the old price", "آخر قيمة بالسعر السابق"), t("First one at the new price", "أول قيمة بالسعر الجديد"), t("From", "من"), t("To", "إلى")], r.jumps.map((j) => [show(j.last), show(j.next), sar(j.before), sar(j.after)]))] : []));
    reached(3);
  } catch (error) { $("say1").textContent = error.message; }
  busy($("probe"), false);
};
$("forty").onclick = async () => {
  busy($("forty"), true, t("Sending", "نرسل"));
  $("tape").replaceChildren();
  $("one").textContent = "";
  try {
    const list = await ask("/api/examples"), quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ok = 0;
    for (const [i, p] of list.entries()) {
      const same = p.old[0] === p.twin[0] && p.old[1] === p.twin[1];
      ok += same;
      $("tape").append(make("i", "", same ? "yes" : "no"));
      if (!quick) { $("one").textContent = `${parcelText(p)}: ${answerText(p.old)}`; await new Promise((go) => setTimeout(go, 45)); }
      if (!same) $("one").textContent = `${parcelText(p)}: ${answerText(p.old)} / ${answerText(p.twin)}`;
      $("say4").textContent = t(`${ok} of ${i + 1} the same`, `${ok} من ${i + 1} متطابقة`);
    }
    $("one").textContent = ok === list.length ? t("All the same. That proves less than it seems: the missing rule needs a rarer parcel.", "كلها متطابقة. وهذا يثبت أقل مما يبدو، فالقاعدة المفقودة تحتاج طرداً أندر.") : $("one").textContent;
    reached(5);
  } catch (error) { $("say4").textContent = error.message; }
  busy($("forty"), false);
};
Paper.menu($("rulebook"), "shadow-twin-rulebook", () => ({ dir: "ltr", blocks: [{ t: "h1", x: "The rules of the parcel program" }, { t: "small", x: `Written by the AI from inputs and outputs only. ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` }, ...[...document.querySelectorAll("#s2 ol li")].map((li, i) => ({ t: "p", x: `${i + 1}. ${li.textContent}` })), { t: "h2", x: "Known to be missing" }, { t: "p", x: "Outside zone 1, insurance costs at least 2 riyals. The AI did not find this rule." }] }), [], false);
