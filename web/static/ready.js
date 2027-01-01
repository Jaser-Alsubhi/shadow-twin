const TICKS = ["edges", "parallel", "rollback", "data", "owner", "sign"];
const WORDS = {
  rate: [t("Too many answers differ", "إجابات كثيرة مختلفة"), t("Fix the differences until at least 99.9% agree, and explain the rest.", "أصلح الفروق حتى يتفق 99.9% على الأقل، وفسّر الباقي.")],
  rollback: [t("There is no way back", "لا طريق للعودة"), t("Write down how to return to the old system, and do it once for practice.", "اكتب كيف تعود إلى النظام القديم، وجرّب ذلك مرة.")],
  edges: [t("The edges were not tested", "لم تُختبر الحواف"), t("Mistakes hide on the limits of rules. Make the tests here and run them on both.", "تختبئ الأخطاء عند حدود القواعد. اصنع الاختبارات هنا وشغّلها على الاثنين.")],
  rest: [t("Some answers still differ", "ما زالت بعض الإجابات مختلفة"), t("Each one needs a reason and someone who accepts it in writing.", "يحتاج كل فرق إلى سبب وإلى من يقبله كتابةً.")],
  few: [t("Too few inputs compared", "المدخلات المقارنة قليلة"), t("Under 1,000, a rare mistake can easily stay hidden.", "أقل من 1000 قد يخفي خطأ نادراً بسهولة.")],
  parallel: [t("No time side by side", "لا فترة تشغيل مشترك"), t("Run both for a full cycle, month end included, before you rely on the new one.", "شغّل الاثنين دورة كاملة تشمل إقفال الشهر قبل الاعتماد على الجديد.")],
  owner: [t("Nobody is named to decide", "لا أحد مسؤول عن القرار"), t("On the day, one person has to say stop or go on.", "يوم الانتقال يجب أن يقول شخص واحد: توقف أو أكمل.")],
  data: [t("The old data is not moved", "لم تُنقل البيانات القديمة"), t("Move it, then count rows and totals on both sides.", "انقلها ثم قارن عدد الصفوف والمجاميع في الجانبين.")],
  sign: [t("The users have not agreed", "لم يوافق المستخدمون"), t("Show them the known differences now, so that they do not find them later.", "اعرض عليهم الفروق المعروفة الآن حتى لا يكتشفوها لاحقاً.")] };
let now = null;
function draw() {
  const checked = Number($("checked").value) || 0, wrong = Math.min(checked, Number($("wrong").value) || 0), given = Object.fromEntries(TICKS.map((k) => [k, $(k).checked])), rate = checked ? (checked - wrong) / checked : 0;
  const r = Differ.ready({ rate, checked, ...given });
  now = { ...r, rate, checked, wrong };
  $("answer").textContent = { no: t("Not yet", "ليس بعد"), wait: t("Almost. Close these first.", "اقتربت. أغلق هذه أولاً."), go: t("Yes. Go in stages.", "نعم. انتقل على مراحل.") }[r.answer];
  $("list").replaceChildren(...[...r.stops, ...r.waits].map((k) => { const li = make("li"); li.append(make("h3", WORDS[k][0], r.stops.includes(k) ? "off" : ""), make("p", WORDS[k][1])); return li; }), ...(r.answer === "go" ? [(() => { const li = make("li"); li.append(make("h3", t("How to start", "كيف تبدأ")), make("p", t("1% of the work first, then 10%, half, and all. Keep the old system checking every answer until the end.", "1% من العمل أولاً، ثم 10%، ثم النصف، ثم الكل. وأبقِ النظام القديم يفحص كل إجابة حتى النهاية."))); return li; })()] : []));
}
$("f").addEventListener("input", draw);
$("f").onsubmit = (event) => event.preventDefault();
try { const kept = JSON.parse(sessionStorage.getItem("compared")); if (kept) { $("checked").value = kept.checked; $("wrong").value = kept.wrong; $("from").textContent = t("Filled in from your last comparison.", "مأخوذة من آخر مقارنة أجريتها."); } } catch { /* storage is off */ }
draw();
Paper.menu($("get"), t("switch report", "تقرير الانتقال"), () => { const name = $("name").value.trim() || t("The old system", "النظام القديم"); return { dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: `${name}: ${$("answer").textContent}` }, { t: "small", x: today() }, { t: "p", x: now.checked ? t(`${num(now.checked)} inputs were compared and ${num(now.wrong)} gave a different answer. They agree on ${pct(now.rate)}.`, `قورن ${num(now.checked)} مدخلاً، واختلفت الإجابة في ${num(now.wrong)}. نسبة الاتفاق ${pct(now.rate)}.`) : t("No inputs have been compared yet.", "لم تُقارن أي مدخلات بعد.") }, ...(now.stops.length ? [{ t: "h2", x: t("What stops it", "ما يمنعه") }, ...now.stops.map((k) => ({ t: "p", x: `${WORDS[k][0]}. ${WORDS[k][1]}` }))] : []), ...(now.waits.length ? [{ t: "h2", x: t("To close before the day", "ما يجب إغلاقه قبل اليوم") }, ...now.waits.map((k) => ({ t: "p", x: `${WORDS[k][0]}. ${WORDS[k][1]}` }))] : []), { t: "h2", x: t("Decision", "القرار") }, { t: "p", x: t("Name, signature and date:", "الاسم والتوقيع والتاريخ:") }] }; }, [], false);
