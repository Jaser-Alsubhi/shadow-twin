// The lengths are weeks for one program used every day. Size and cycle stretch the steps that depend on them.
const STEPS = [
  ["size", 1, t("Find out what it does", "اعرف ما يفعله"), t("List the inputs, the outputs and who uses them. Collect at least 500 past cases for each program.", "اكتب المدخلات والمخرجات ومن يستخدمها. واجمع 500 حالة سابقة على الأقل لكل برنامج."), t("Every user has confirmed the list.", "أكد كل مستخدم القائمة.")],
  ["size", 1, t("Write the rules", "اكتب القواعد"), t("Work out the rules from the cases, and read them with someone who knows the business.", "استخرج القواعد من الحالات، واقرأها مع من يعرف العمل."), t("An expert has signed the rulebook.", "وقّع خبير على كتاب القواعد.")],
  ["size", 2, t("Rebuild and attack", "أعد البناء وهاجم"), t("Build the new version, compare it on all past cases, then test the edge of every rule.", "ابنِ النسخة الجديدة وقارنها بكل الحالات السابقة، ثم اختبر حافة كل قاعدة."), t("At least 99.9% agree, and every difference has a reason.", "يتفق 99.9% على الأقل، ولكل فرق سبب.")],
  ["size", 1, t("Move the data and practise going back", "انقل البيانات وتدرّب على العودة"), t("Copy the old data, count both sides, and return to the old system once on purpose.", "انسخ البيانات وقارن العدد في الجانبين، وعد إلى النظام القديم مرة عن قصد."), t("Going back took under an hour.", "استغرقت العودة أقل من ساعة.")],
  ["cycle", 1, t("Run both side by side", "شغّل الاثنين معاً"), t("The old system still decides. The new one answers in its shadow and every difference is looked at.", "يبقى القرار للنظام القديم، ويجيب الجديد في ظله، ويُنظر في كل فرق."), t("One full cycle with no surprise.", "دورة كاملة بلا مفاجآت.")],
  ["one", 2, t("Switch in stages", "انتقل على مراحل"), t("1% of the work, then 10%, half, and all. Keep the old system for one more cycle, then retire it.", "1% من العمل، ثم 10%، ثم النصف، ثم الكل. وأبقِ القديم دورة أخرى ثم أوقفه."), t("All the work is on the new system, and the old one is archived.", "كل العمل على النظام الجديد، والقديم محفوظ في الأرشيف.")]];
const day = (d) => d.toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
let plan = [];
function draw() {
  const by = { size: Number($("size").value), cycle: Number($("cycle").value), one: 1 }, name = $("name").value.trim();
  let at = new Date(`${$("start").value}T00:00`);
  if (!(at > 0)) return;
  plan = STEPS.map(([kind, weeks, title, what, done]) => { const from = new Date(at), end = new Date(at); end.setDate(end.getDate() + weeks * by[kind] * 7 - 1); at = new Date(end); at.setDate(at.getDate() + 1); return { from, end, title, what, done }; });
  $("answer").textContent = name ? t(`${name} retires on ${day(plan[5].end)}`, `يتقاعد ${name} في ${day(plan[5].end)}`) : t(`Finished on ${day(plan[5].end)}`, `ينتهي في ${day(plan[5].end)}`);
  $("steps").replaceChildren(...plan.map((s, i) => { const li = make("li"); li.append(make("h3", `${i + 1}. ${s.title}`), make("p", `${day(s.from)} ${t("to", "إلى")} ${day(s.end)}`, "quiet"), make("p", s.what), make("p", `${t("Done when:", "ينتهي عندما:")} ${s.done}`)); return li; }));
}
const first = new Date(); first.setDate(first.getDate() + ((7 - first.getDay()) % 7 || 7));
$("start").value = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}-${String(first.getDate()).padStart(2, "0")}`;
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
draw();
Paper.menu($("get"), t("migration plan", "خطة الانتقال"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: `${t("Migration plan", "خطة الانتقال")}${$("name").value.trim() ? `: ${$("name").value.trim()}` : ""}` }, { t: "small", x: today() }, ...plan.flatMap((s, i) => [{ t: "h2", x: `${i + 1}. ${s.title}` }, { t: "small", x: `${day(s.from)} ${t("to", "إلى")} ${day(s.end)}` }, { t: "p", x: s.what }, { t: "p", x: `${t("Done when:", "ينتهي عندما:")} ${s.done}` }])] }), [], false);
