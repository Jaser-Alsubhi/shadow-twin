let found = null;
const pick = $("target"), more = $("more"), account = $("account"), order = $("order");
const box = intake("data", (table) => {
  $("go").disabled = pick.disabled = !table || table.columns.length < 2;
  more.hidden = !table || table.columns.length < 3;
  if (table) { choose(pick, table.columns, table.columns[table.columns.length - 1]); options(table.columns); }
});
// The less common choices: more answer columns, and an account whose balance carries from line to line.
function options(names) {
  const label = (n, i) => { const l = make("label", "", "tick"), box = Object.assign(document.createElement("input"), { type: "checkbox", value: i, name: "also" }); l.append(box, n); return l; };
  $("also").replaceChildren(...names.map(label));
  for (const select of [account, order]) select.replaceChildren(...[t("None", "لا يوجد"), ...names].map((n, i) => Object.assign(make("option", n), { value: i - 1 })));
}
function setOptions(table, { answers, by, sort }) {
  const at = (name) => table.columns.indexOf(name);
  if (answers) { const [first, ...rest] = answers.split(",").map(at); pick.value = first; for (const b of $("also").querySelectorAll("input")) b.checked = rest.includes(+b.value); }
  if (by) account.value = at(by);
  if (sort) order.value = at(sort);
  more.open = Boolean(by || (answers && answers.includes(",")));
}
const named = (input) => `“${ar && input.ar ? input.ar : input.name}”`;
// A condition in words: weight from 500 to 2,000, zone is B.
function words({ input, is, not, any, from, below, last }) {
  const name = named(input), n = (x) => num(Math.round(x * 1e6) / 1e6);
  if (input.kind === "choice") return is !== undefined ? t(`${name} is ${is}`, `${name} هو ${is}`) : any ? t(`${name} is ${any.join(" or ")}`, `${name} هو ${any.join(" أو ")}`) : t(`${name} is not ${not.join(" or ")}`, `${name} ليس ${not.join(" ولا ")}`);
  const up = below !== undefined ? (last !== undefined ? t(`up to ${n(last)}`, `حتى ${n(last)}`) : t(`under ${n(below)}`, `أقل من ${n(below)}`)) : "";
  return from !== undefined ? (up ? t(`${name} is from ${n(from)} ${up}`, `${name} من ${n(from)} ${up}`) : t(`${name} is ${n(from)} or more`, `${name} يساوي ${n(from)} أو أكثر`)) : `${name} ${up}`;
}
// A number in a formula, without a long tail: 0.000833333 is written as 1 ÷ 1200.
function tidy(b) {
  const over = 1 / b;
  if (b < 1 && Math.abs(over - Math.round(over)) < 1e-6 * over) return `÷ ${num(Math.round(over))}`;
  return `× ${Number(b.toPrecision(6))}`;
}
function result(model, leaf) {
  const answer = model.columns[model.target];
  if (leaf.kind === "value") return `${answer} = ${typeof leaf.value === "number" ? num(leaf.value) : leaf.value}`;
  const used = leaf.slopes.map((b, j) => [b, model.features[leaf.cols[j]]]).filter(([b]) => Math.abs(b) > 1e-9);
  const text = used.map(([b, f], i) => {
    const size = Math.abs(b), plain = ar && f.ar ? f.ar : f.name, name = /[ ×÷+]/.test(plain) && (used.length > 1 || size !== 1) ? `(${plain})` : plain;
    return `${b < 0 ? (i ? " − " : "−") : i ? " + " : ""}${Math.abs(size - 1) < 1e-9 ? name : `${name} ${tidy(size)}`}`;
  }).join("");
  const base = Math.abs(leaf.base) >= model.step / 2 ? ` ${leaf.base < 0 ? "−" : "+"} ${num(Math.round(Math.abs(leaf.base) * 1e4) / 1e4)}` : "";
  const how = leaf.how.mode === "down" ? t("rounded down to", "مقرّباً للأسفل إلى") : leaf.how.mode === "up" ? t("rounded up to", "مقرّباً للأعلى إلى") : t("rounded to", "مقرّباً إلى");
  return `${answer} = ${text || "0"}${base}, ${how} ${leaf.how.to}`;
}
const head = (m) => (m.matched === m.held ? t("We found every rule in this table", "وجدنا كل القواعد في هذا الجدول") : m.matched / m.held >= 0.9 ? t("We found most of it", "وجدنا معظمها") : m.matched / m.held >= 0.5 ? t("We found part of it", "وجدنا جزءاً منها") : t("We could not work this one out", "لم نستطع معرفة قواعده"));
const inWords = (model, rule) => [rule.when.length ? `${t("When", "عندما")} ${Rules.gather(rule.when).map(words).join(t(" and ", " و"))}` : t("Always", "دائماً"), result(model, rule.leaf)];
const checked = (rule) => (rule.tested ? t(`Right on ${rule.right} of ${rule.tested} test rows${rule.right / rule.tested < 0.95 ? ". We are not sure about this one." : ""}`, `صحيحة في ${rule.right} من ${rule.tested} صف اختبار${rule.right / rule.tested < 0.95 ? ". لسنا متأكدين منها." : ""}`) : t(`${num(rule.rows)} rows, none of them kept for the test`, `${num(rule.rows)} صفاً، لم يُبق منها شيء للاختبار`));
const biggest = (model) => [...model.rules].sort((a, b) => b.rows - a.rows);
function card(model, rule) {
  const li = make("li"), [when, then] = inWords(model, rule), a = make("p", when), b = make("p", then, "then");
  a.dir = b.dir = "auto";
  li.append(a, b, make("p", checked(rule), rule.tested && rule.right / rule.tested < 0.95 ? "off" : "quiet"));
  return li;
}
async function work() {
  const table = box.table;
  if (!table) return;
  if (table.rows.length < 40) { $("say").textContent = t("That is too little to learn from. Give it at least 40 rows, better 500.", "هذا قليل جداً. أعطه 40 صفاً على الأقل، والأفضل 500."); return; }
  busy($("go"), true, t("Working it out", "نستخرجها"));
  $("say").textContent = "";
  await new Promise((go) => setTimeout(go, 30));  // lets the button change before the work starts
  try {
    const first = Number(pick.value), by = Number(account.value), sort = Number(order.value);
    const targets = [first, ...[...$("also").querySelectorAll("input:checked")].map((b) => +b.value).filter((i) => i !== first && i !== by)];
    const all = Rules.learnAll(table, targets, { by: by >= 0 && !targets.includes(by) ? by : null, order: sort >= 0 ? sort : null });
    const share = all.matched / all.held, ignored = [...new Set(all.models.flatMap((m) => m.ignored))];
    found = all;
    $("answer").textContent = head(all);
    $("sum").textContent = t(`Tried on ${num(all.held)} rows it had not seen, it gave the same answer as your system on ${num(all.matched)}, which is ${percentOf(all.matched, all.held)}.${ignored.length ? ` Left out because every row is different: ${ignored.join(", ")}.` : ""}`, `جرّبناها على ${num(all.held)} صفاً لم ترها، فأعطت إجابة نظامك نفسها في ${num(all.matched)} منها، أي ${percentOf(all.matched, all.held)}.${ignored.length ? ` أعمدة تُركت لأن كل صف فيها مختلف: ${ignored.join("، ")}.` : ""}`);
    $("bar").style.width = `${share * 100}%`;
    $("rules").replaceChildren(...all.models.flatMap((m) => {
      if (m.matched / m.held < 0.3) return [];
      const title = all.models.length > 1 ? [make("li", m.columns[m.target], "group")] : [];
      const rest = m.rules.length > 40 ? [make("li", t(`And ${m.rules.length - 40} smaller ones, in the Excel and Python files.`, `و${m.rules.length - 40} قواعد أصغر في ملفي Excel وPython.`))] : [];
      return [...title, ...biggest(m).slice(0, 40).map((rule) => card(m, rule)), ...rest];
    }));
    $("wrong").replaceChildren(...all.models.filter((m) => m.wrong.length).flatMap((m) => [make("h3", m.matched / m.held < 0.3 ? t("What the rules would have to explain", "ما يجب أن تفسره القواعد") : t("Rows it got wrong", "صفوف أخطأت فيها")), grid([...m.columns, t("It said", "قالت")], m.wrong.map((w) => [...w.row, typeof w.said === "number" ? num(w.said) : w.said]))]));
    $("toTests").hidden = share < 0.3;
    reveal($("out"));
  } catch (error) { console.error(error); $("say").textContent = t("We could not read that table. Check that each row has the same columns.", "لم نستطع قراءة الجدول. تأكد أن كل صف فيه الأعمدة نفسها."); }
  busy($("go"), false);
}
$("f").onsubmit = (event) => { event.preventDefault(); work(); };
for (const b of document.querySelectorAll("[data-sample]")) b.onclick = async () => {
  try {
    box.put(await fetchSample(b.dataset.sample));
    setOptions(box.table, b.dataset);
    for (const other of document.querySelectorAll("[data-sample]")) other.setAttribute("aria-pressed", String(other === b));
    await work();
  } catch (error) { $("say").textContent = error.message; }
};
$("toTests").onclick = () => { try { sessionStorage.setItem("table", document.querySelector("#data textarea").value.slice(0, 2e6)); sessionStorage.setItem("target", pick.value); } catch { /* storage is off */ } };
const python = () => Rules.python(found.models.length > 1 ? found : found.models[0]);
const workbook = () => Paper.xlsx([
  [t("Rules", "القواعد"), [[t("Answer", "الإجابة"), t("When", "عندما"), t("Then", "إذن"), t("Checked", "التحقق")], ...found.models.flatMap((m) => biggest(m).map((rule) => [m.columns[m.target], ...inWords(m, rule), checked(rule)]))]],
  [t("Rows it got wrong", "صفوف أخطأت فيها"), [[...found.models[0].columns, t("It said", "قالت"), t("For", "في")], ...found.models.flatMap((m) => m.wrong.map((w) => [...w.row, w.said, m.columns[m.target]]))]],
]);
$("py").onclick = () => copy(python());
Paper.menu($("get"), "rulebook", () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: t("Rulebook", "كتاب القواعد") }, { t: "small", x: today() }, { t: "p", x: $("sum").textContent }, ...found.models.flatMap((m) => [...(found.models.length > 1 ? [{ t: "h2", x: m.columns[m.target] }] : []), ...biggest(m).slice(0, 60).map((rule) => { const [when, then] = inWords(m, rule); return { t: "p", x: `${when}: ${then}` }; })]), { t: "small", x: t("Worked out from past inputs and outputs. Show it to someone who knows the business before you rely on it.", "استُخرجت من مدخلات ومخرجات سابقة. اعرضها على من يعرف العمل قبل الاعتماد عليها.") }] }),
  [["Excel", async () => Paper.give(workbook(), "rulebook.xlsx")], ["Python", async () => Paper.give(new Blob([python()], { type: "text/x-python" }), "rules.py")]], false);
