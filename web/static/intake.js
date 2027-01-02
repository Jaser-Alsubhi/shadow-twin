// A box that takes a pasted table or a dropped file. The file is read in the browser and goes nowhere.
function intake(id, changed) {
  const box = $(id), area = box.querySelector("textarea"), info = box.querySelector(".info"), state = { table: null };
  const look = () => {
    const found = Table.read(area.value);
    state.table = found.rows.length ? found : null;
    info.textContent = !area.value.trim() ? "" : !found.rows.length ? t("There is no row under the names yet.", "لا يوجد صف تحت الأسماء بعد.") : t(`${num(found.rows.length)} rows, ${found.columns.length} columns.${found.cut ? " Only the first 20,000 are read." : ""}`, `${num(found.rows.length)} صفاً، ${found.columns.length} أعمدة.${found.cut ? " تُقرأ أول 20,000 فقط." : ""}`);
    changed(state.table);
  };
  let wait;
  area.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(look, 250); });
  const take = async (file) => { if (!file) return; if (file.size > 8e6) { info.textContent = t("That file is over 8 MB. Take a part of it.", "الملف أكبر من 8 ميجابايت. خذ جزءاً منه."); return; } if (/\.xls$/i.test(file.name)) { info.textContent = t("That is an old Excel file. Save it as .xlsx first.", "هذا ملف Excel قديم. احفظه بصيغة ‎.xlsx أولاً."); return; } if (/\.xls[xm]$/i.test(file.name)) { try { const [head, ...rows] = await Excel.read(file); area.value = Table.write(head, rows); } catch { area.value = ""; info.textContent = t("We could not open that Excel file.", "تعذّر فتح ملف Excel."); return; } look(); return; } const text = await file.text(); if (text.slice(0, 20000).includes("\u0000")) { area.value = ""; look(); info.textContent = t("That is not a table. Choose a CSV file.", "هذا ليس جدولاً. اختر ملف CSV."); return; } area.value = text; look(); };
  box.querySelector("input[type=file]").onchange = (event) => { take(event.target.files[0]); event.target.value = ""; };
  box.addEventListener("dragover", (event) => { event.preventDefault(); box.classList.add("over"); });
  box.addEventListener("dragleave", () => box.classList.remove("over"));
  box.addEventListener("drop", (event) => { event.preventDefault(); box.classList.remove("over"); take(event.dataTransfer.files[0]); });
  state.put = (text) => { area.value = text; look(); };
  state.look = look;
  return state;
}
const fetchSample = async (name) => { const reply = await fetch(`/sample/${name}.csv`); if (!reply.ok) throw new Error(t("The example did not load. Try again.", "لم يُحمّل المثال. حاول مرة أخرى.")); return reply.text(); };
function choose(select, names, pick) { select.replaceChildren(...names.map((n, i) => Object.assign(make("option", n), { value: i, selected: n === pick }))); }
