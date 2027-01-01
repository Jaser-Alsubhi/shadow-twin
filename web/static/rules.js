let found = null;
const pick = $("target"), box = intake("data", (table) => {
  $("go").disabled = pick.disabled = !table || table.columns.length < 2;
  if (table) choose(pick, table.columns, table.columns[table.columns.length - 1]);
});
// A condition in words: weight from 500 to 2,000, zone is B.
function words({ input, is, not, any, from, below, last }) {
  const name = `“${input.name}”`;
  if (input.kind === "choice") return is !== undefined ? t(`${name} is ${is}`, `${name} هو ${is}`) : any ? t(`${name} is ${any.join(" or ")}`, `${name} هو ${any.join(" أو ")}`) : t(`${name} is not ${not.join(" or ")}`, `${name} ليس ${not.join(" ولا ")}`);
  const up = below !== undefined ? (last !== undefined ? t(`up to ${num(last)}`, `حتى ${num(last)}`) : t(`under ${num(below)}`, `أقل من ${num(below)}`)) : "";
  return from !== undefined ? (up ? t(`${name} is from ${num(from)} ${up}`, `${name} من ${num(from)} ${up}`) : t(`${name} is ${num(from)} or more`, `${name} يساوي ${num(from)} أو أكثر`)) : `${name} ${up}`;
}
function result(model, leaf) {
  if (leaf.kind === "value") return `${model.columns[model.target]} = ${typeof leaf.value === "number" ? num(leaf.value) : leaf.value}`;
  const parts = leaf.slopes.map((b, j) => (b ? [b, model.columns[model.xs[j]]] : null)).filter(Boolean), text = parts.map(([b, n], i) => `${b < 0 ? (i ? " − " : "−") : i ? " + " : ""}${Math.abs(b) === 1 ? "" : `${num(Math.abs(b))} × `}${n}`).join("");
  return `${model.columns[model.target]} = ${text}${leaf.base ? ` ${leaf.base < 0 ? "−" : "+"} ${num(Math.abs(leaf.base))}` : ""}` || "0";
}
const head = (model) => (model.matched === model.held ? t("We found every rule in this table", "وجدنا كل القواعد في هذا الجدول") : model.matched / model.held >= 0.9 ? t("We found most of it", "وجدنا معظمها") : model.matched / model.held >= 0.5 ? t("We found part of it", "وجدنا جزءاً منها") : t("We could not work this one out", "لم نستطع معرفة قواعده"));
const inWords = (model, rule) => [rule.when.length ? `${t("When", "عندما")} ${Rules.gather(rule.when).map(words).join(t(" and ", " و"))}` : t("Always", "دائماً"), result(model, rule.leaf)];
async function work() {
  const table = box.table;
  if (!table) return;
  if (table.rows.length < 40) { $("say").textContent = t("That is too little to learn from. Give it at least 40 rows, better 500.", "هذا قليل جداً. أعطه 40 صفاً على الأقل، والأفضل 500."); return; }
  busy($("go"), true, t("Working it out", "نستخرجها"));
  $("say").textContent = "";
  await new Promise((go) => setTimeout(go, 30));  // lets the button change before the work starts
  try {
    const m = Rules.learn(table, Number(pick.value)), share = m.matched / m.held;
    found = m;
    $("answer").textContent = head(m);
    $("sum").textContent = t(`Tried on ${num(m.held)} rows it had not seen, it gave the same answer as your system on ${num(m.matched)}, which is ${percentOf(m.matched, m.held)}.${m.ignored.length ? ` Left out because every row is different: ${m.ignored.join(", ")}.` : ""}`, `جرّبناها على ${num(m.held)} صفاً لم ترها، فأعطت إجابة نظامك نفسها في ${num(m.matched)} منها، أي ${percentOf(m.matched, m.held)}.${m.ignored.length ? ` أعمدة تُركت لأن كل صف فيها مختلف: ${m.ignored.join("، ")}.` : ""}`);
    $("bar").style.width = `${share * 100}%`;
    const shown = [...m.rules].sort((a, b) => b.rows - a.rows).slice(0, 40);
    $("rules").replaceChildren(...(share < 0.3 ? [] : shown.map((rule) => {
      const li = make("li"), [when, then] = inWords(m, rule), a = make("p", when), b = make("p", then, "then"), sure = rule.tested ? rule.right / rule.tested : null;
      a.dir = b.dir = "auto";
      li.append(a, b, make("p", sure === null ? t(`${num(rule.rows)} rows, none of them kept for the test`, `${num(rule.rows)} صفاً، لم يُبق منها شيء للاختبار`) : t(`Right on ${rule.right} of ${rule.tested} test rows${sure < 0.95 ? ". We are not sure about this one." : ""}`, `صحيحة في ${rule.right} من ${rule.tested} صف اختبار${sure < 0.95 ? ". لسنا متأكدين منها." : ""}`), sure !== null && sure < 0.95 ? "off" : "quiet"));
      return li;
    })));
    if (m.rules.length > 40 && share >= 0.3) $("rules").append(make("li", t(`And ${m.rules.length - 40} smaller ones, in the Python version.`, `و${m.rules.length - 40} قواعد أصغر في نسخة Python.`)));
    $("wrong").replaceChildren(...(m.wrong.length ? [make("h3", share < 0.3 ? t("What the rules would have to explain", "ما يجب أن تفسره القواعد") : t("Rows it got wrong", "صفوف أخطأت فيها")), grid([...m.columns, t("It said", "قالت")], m.wrong.map((w) => [...w.row.map((c) => (typeof c === "number" ? num(c) : c)), typeof w.said === "number" ? num(w.said) : w.said]))] : []));
    for (const id of ["py", "toTests"]) $(id).hidden = share < 0.3;
    reveal($("out"));
  } catch (error) { console.error(error); $("say").textContent = t("We could not read that table. Check that each row has the same columns.", "لم نستطع قراءة الجدول. تأكد أن كل صف فيه الأعمدة نفسها."); }
  busy($("go"), false);
}
$("f").onsubmit = (event) => { event.preventDefault(); work(); };
for (const b of document.querySelectorAll("[data-sample]")) b.onclick = async () => { try { box.put(await fetchSample(b.dataset.sample)); await work(); } catch (error) { $("say").textContent = error.message; } };
$("py").onclick = () => copy(Rules.python(found));
$("toTests").onclick = () => { try { sessionStorage.setItem("table", document.querySelector("#data textarea").value.slice(0, 2e6)); sessionStorage.setItem("target", pick.value); } catch { /* storage is off */ } };
Paper.menu($("get"), "rulebook", () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Rulebook", "كتاب القواعد") }, { t: "small", x: today() }, { t: "p", x: $("sum").textContent }, ...found.rules.slice(0, 60).flatMap((rule) => { const [when, then] = inWords(found, rule); return [{ t: "p", x: `${when}: ${then}` }]; }), { t: "small", x: t("Worked out from past inputs and outputs. Show it to someone who knows the business before you rely on it.", "استُخرجت من مدخلات ومخرجات سابقة. اعرضها على من يعرف العمل قبل الاعتماد عليها.") }] }), [], false);
