let made = null;
const pick = $("target"), box = intake("data", (table) => { $("go").disabled = pick.disabled = !table || table.columns.length < 2; if (table) choose(pick, table.columns, table.columns[table.columns.length - 1]); });
function work() {
  const table = box.table;
  if (!table) return;
  if (table.rows.length < 40) { $("say").textContent = t("That is too little to find the limits. Give it at least 40 rows, better 500.", "هذا قليل لإيجاد الحدود. أعطه 40 صفاً على الأقل، والأفضل 500."); return; }
  const model = Rules.learn(table, Number(pick.value)), edges = Rules.edges(model), inputs = model.inputs, names = inputs.map((c) => c.name);
  if (!edges.size) { $("say").textContent = t("We found no limit in this table. One formula covers all of it, so ordinary test rows will do.", "لم نجد أي حد في هذا الجدول. معادلة واحدة تغطيه كله، فتكفي صفوف اختبار عادية."); return; }
  $("say").textContent = "";
  const { rows, places } = Rules.tests(table, model, edges);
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
