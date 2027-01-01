let made = null;
const pick = $("target"), box = intake("data", (table) => { $("go").disabled = pick.disabled = !table || table.columns.length < 2; if (table) choose(pick, table.columns, table.columns[table.columns.length - 1]); });
function work() {
  const table = box.table;
  if (!table) return;
  if (table.rows.length < 40) { $("say").textContent = t("That is too little to find the limits. Give it at least 40 rows, better 500.", "هذا قليل لإيجاد الحدود. أعطه 40 صفاً على الأقل، والأفضل 500."); return; }
  const model = Rules.learn(table, Number(pick.value)), edges = Rules.edges(model), inputs = model.inputs, names = inputs.map((c) => c.name);
  if (!edges.size) { $("say").textContent = t("We found no limit in this table. One formula covers all of it, so ordinary test rows will do.", "لم نجد أي حد في هذا الجدول. معادلة واحدة تغطيه كله، فتكفي صفوف اختبار عادية."); return; }
  $("say").textContent = "";
  // The smallest step the column uses: 1 for whole numbers, 0.01 for money.
  const step = (i) => 10 ** -Math.min(4, Math.max(...table.rows.slice(0, 500).map((r) => (r[i].split(".")[1] || "").length)));
  const near = (c) => { const e = edges.get(c.i); if (!e) return []; if (c.kind === "choice") return [...e]; const s = step(c.i), all = new Set(); for (const v of e) for (const d of [-s, 0, s]) all.add(Number((v + d).toFixed(4))); return [...all].sort((a, b) => a - b); };
  const places = inputs.map((c) => ({ c, near: near(c) })), rows = [], seen = new Set(), typical = table.rows.filter((_, i) => i % Math.ceil(table.rows.length / 12) === 0);
  const add = (r) => { const k = r.join("\u0001"); if (!seen.has(k) && rows.length < 600) { seen.add(k); rows.push(r); } };
  for (const p of places) for (const v of p.near) for (const r of typical.slice(0, 6)) add(inputs.map((c) => (c === p.c ? String(v) : r[c.i])));
  for (let a = 0; a < places.length; a++) for (let b = a + 1; b < places.length; b++) for (const v of places[a].near) for (const w of places[b].near) add(inputs.map((c, i) => (i === a ? String(v) : i === b ? String(w) : typical[(rows.length * 7) % typical.length][c.i])));
  made = { names, rows };
  const limits = places.filter((p) => p.near.length && p.c.kind === "number").length;
  $("answer").textContent = t(`${num(rows.length)} tests, right where it matters`, `${num(rows.length)} اختباراً في المكان المهم`);
  $("edges").replaceChildren(make("p", t(`We found limits in ${limits} ${limits === 1 ? "column" : "columns"}. A limit is known only as closely as your data shows it, so more rows give sharper tests.`, `وجدنا حدوداً في ${limits === 1 ? "عمود واحد" : `${limits} أعمدة`}. لا يُعرف الحد إلا بقدر ما تظهره بياناتك، فكلما زادت الصفوف زادت الدقة.`)), grid([t("Column", "العمود"), t("Values to test", "القيم المختبرة")], places.filter((p) => p.near.length).map((p) => [p.c.name, p.near.slice(0, 14).map((v) => (typeof v === "number" ? num(v) : v)).join(ar ? "، " : ", ")])));
  $("rows").replaceChildren(make("h3", t("The first ten", "أول عشرة")), grid(names, rows.slice(0, 10)));
  reveal($("out"));
}
$("f").onsubmit = (event) => { event.preventDefault(); work(); };
for (const b of document.querySelectorAll("[data-sample]")) b.onclick = async () => { try { box.put(await fetchSample(b.dataset.sample)); work(); } catch (error) { $("say").textContent = error.message; } };
$("csv").onclick = () => save("edge-tests.csv", "text/csv", Table.write(made.names, made.rows));
$("pytest").onclick = () => save("test_edges.py", "text/x-python", `"""Inputs on the edge of every rule, made by Shadow Twin. Fill in the two functions, then run pytest."""
import pytest

NAMES = ${JSON.stringify(made.names)}
ROWS = [
${made.rows.map((r) => `    ${JSON.stringify(r)},`).join("\n")}
]


def old_system(row: dict):
    raise NotImplementedError("call the old system here")


def new_system(row: dict):
    raise NotImplementedError("call the new system here")


@pytest.mark.parametrize("values", ROWS, ids=lambda v: " ".join(v))
def test_both_give_the_same_answer(values):
    row = dict(zip(NAMES, values))
    assert new_system(row) == old_system(row)
`);
try { const kept = sessionStorage.getItem("table"), target = sessionStorage.getItem("target"); if (kept) { sessionStorage.removeItem("table"); sessionStorage.removeItem("target"); box.put(kept); if (target) pick.value = target; work(); } } catch { /* storage is off */ }
