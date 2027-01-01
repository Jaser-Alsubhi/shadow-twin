let last = null;
const sides = {}, same = () => sides.old?.table && sides.new?.table;
function ready() {
  const ok = same(), key = $("key"), col = $("answerCol");
  $("go").disabled = key.disabled = col.disabled = !ok;
  if (!ok) return;
  const names = sides.old.table.columns.filter((c) => sides.new.table.columns.includes(c)), rows = sides.old.table.rows, at = (n) => sides.old.table.columns.indexOf(n);
  if (!names.length) { $("say").textContent = t("The two files have no column name in common.", "لا يوجد اسم عمود مشترك بين الملفين."); $("go").disabled = true; return; }
  $("say").textContent = "";
  const own = names.find((n) => new Set(rows.map((r) => r[at(n)])).size === rows.length);
  key.replaceChildren(Object.assign(make("option", t("Same order, row by row", "بالترتيب نفسه صفاً بصف")), { value: "" }), ...names.map((n) => Object.assign(make("option", n), { value: n, selected: n === own && names.length > 1 })));
  col.replaceChildren(...names.map((n) => Object.assign(make("option", n), { value: n, selected: n === names[names.length - 1] })));
}
sides.old = intake("old", ready);
sides.new = intake("new", ready);
const condition = ({ name, is, from, to }) => (is !== undefined ? t(`“${name}” is ${is}`, `«${name}» هو ${is}`) : from !== undefined && to !== undefined ? t(`“${name}” is from ${num(from)} to ${num(to)}`, `«${name}» من ${num(from)} إلى ${num(to)}`) : from !== undefined ? t(`“${name}” is ${num(from)} or more`, `«${name}» يساوي ${num(from)} أو أكثر`) : t(`“${name}” is ${num(to)} or less`, `«${name}» يساوي ${num(to)} أو أقل`));
const cause = (c) => t(`${c.hit} of the ${c.of} differences happen when ${c.when.map(condition).join(" and ")}. ${c.hit === c.all ? "Every such row differs." : `${c.all} rows are like that.`}`, `${c.hit} من ${c.of} فرقاً تظهر عندما ${c.when.map(condition).join(" و")}. ${c.hit === c.all ? "كل صف كهذا مختلف." : `وعدد الصفوف المشابهة ${c.all}.`}`);
function run() {
  const key = $("key").value, answer = $("answerCol").value, r = Differ.compare(sides.old.table, sides.new.table, { key: key ? [key] : [], answer });
  last = { ...r, answer, columns: sides.old.table.columns };
  const money = r.under || r.over;
  $("answer").textContent = !r.checked ? t("No row matches between the two files", "لا يوجد صف مشترك بين الملفين") : r.wrong.length ? t(`${num(r.wrong.length)} of ${num(r.checked)} answers differ`, `${num(r.wrong.length)} من ${num(r.checked)} إجابة مختلفة`) : t(`All ${num(r.checked)} answers are the same`, `كل الإجابات متطابقة (${num(r.checked)})`);
  $("sum").textContent = [t(`They agree on ${percentOf(r.same, r.checked)}.`, `يتفقان في ${percentOf(r.same, r.checked)}.`), money ? t(`Added up, the new system is ${num(Math.round(r.under * 100) / 100)} too low and ${num(Math.round(r.over * 100) / 100)} too high.`, `بالمجموع ينقص النظام الجديد ${num(Math.round(r.under * 100) / 100)} ويزيد ${num(Math.round(r.over * 100) / 100)}.`) : "", r.missing ? t(`${num(r.missing)} rows are missing from the new file.`, `${num(r.missing)} صفاً غير موجود في الملف الجديد.`) : "", r.extra ? t(`${num(r.extra)} rows are only in the new file.`, `${num(r.extra)} صفاً في الملف الجديد فقط.`) : "", r.twice ? t("Some names appear twice in the new file, so choose another column if you can.", "بعض الأسماء مكررة في الملف الجديد، فاختر عموداً آخر إن أمكن.") : ""].filter(Boolean).join(" ");
  $("bar").style.width = `${r.rate * 100}%`;
  $("causes").replaceChildren(...(r.causes.length ? [make("h3", t("What the wrong answers have in common", "ما يجمع بين الإجابات الخاطئة")), ...r.causes.map((c) => { const p = make("p", cause(c), "note"); p.dir = "auto"; return p; })] : r.wrong.length ? [make("p", t("The wrong answers share nothing we can name. They may come from something that is not in these columns.", "لا يجمع بين الأخطاء شيء نستطيع تسميته. قد يكون السبب خارج هذه الأعمدة."), "quiet")] : []));
  $("rows").replaceChildren(...(r.wrong.length ? [make("h3", t("The differences", "الفروق")), grid([...last.columns, t("New system", "النظام الجديد"), t("Gap", "الفرق")], r.wrong.slice(0, 15).map((w) => [...w.row, w.now, w.gap === null ? "" : num(Math.round(w.gap * 100) / 100)])), ...(r.wrong.length > 15 ? [make("p", t("The first 15 are shown. The download has them all.", "تظهر أول 15، والملف فيه كلها."), "quiet")] : [])] : []));
  $("csv").hidden = !r.wrong.length;
  try { sessionStorage.setItem("compared", JSON.stringify({ checked: r.checked, wrong: r.wrong.length })); } catch { /* storage is off */ }
  reveal($("out"));
}
$("f").onsubmit = (event) => { event.preventDefault(); if (same()) run(); };
$("example").onclick = async () => { try { const [a, b] = await Promise.all([fetchSample("old"), fetchSample("new")]); sides.old.put(a); sides.new.put(b); run(); } catch (error) { $("say").textContent = error.message; } };
$("csv").onclick = () => save("differences.csv", "text/csv", Table.write([...last.columns, "new", "gap"], last.wrong.map((w) => [...w.row, w.now, w.gap ?? ""])));
Paper.menu($("get"), t("comparison report", "تقرير المقارنة"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: $("answer").textContent }, { t: "small", x: today() }, { t: "p", x: $("sum").textContent }, ...(last.causes.length ? [{ t: "h2", x: t("What the wrong answers have in common", "ما يجمع بين الإجابات الخاطئة") }, ...last.causes.map((c) => ({ t: "p", x: cause(c) }))] : []), ...(last.wrong.length ? [{ t: "h2", x: t("Examples", "أمثلة") }, ...last.wrong.slice(0, 15).map((w) => ({ t: "p", x: `${last.columns.map((c, i) => `${c} ${w.row[i]}`).join(ar ? "، " : ", ")}. ${t("New", "الجديد")}: ${w.now}` }))] : []), { t: "small", x: t("Agreement on these rows does not prove that the systems are identical.", "الاتفاق على هذه الصفوف لا يثبت أن النظامين متطابقان.") }] }), [], false);
