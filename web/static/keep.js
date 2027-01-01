// Work kept on this device, in the browser's own database. There is no account and no copy with us.
const Keep = (() => {
  const open = () => new Promise((yes, no) => { const q = indexedDB.open("shadow-twin", 1); q.onupgradeneeded = () => q.result.createObjectStore("work", { keyPath: "id", autoIncrement: true }); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
  const act = async (mode, run) => { const db = await open(); return new Promise((yes, no) => { const job = db.transaction("work", mode), got = run(job.objectStore("work")); job.oncomplete = () => { db.close(); yes(got && got.result); }; job.onerror = job.onabort = () => { db.close(); no(job.error); }; }); };
  return { add: (x) => act("readwrite", (s) => s.put(x)), all: () => act("readonly", (s) => s.getAll()), one: (id) => act("readonly", (s) => s.get(id)), drop: (id) => act("readwrite", (s) => s.delete(id)), clear: () => act("readwrite", (s) => s.clear()) };
})();
(() => {
  const main = document.querySelector("main"), spot = (main.querySelector(".get, #get") || $("pytest"))?.closest(".acts"), tool = location.pathname.replace(/^\/ar(?=\/|$)/, "").slice(1);
  if (!spot) return;
  const fields = () => [...main.querySelectorAll("textarea, select, input:not([type=file])")], name = (f) => f.id || `${f.closest("[id]").id}:${f.tagName}`;
  const set = (f, v) => { if (f.type === "checkbox") f.checked = v; else f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); };
  const button = make("button", t("Keep on this device", "احفظه على هذا الجهاز"), "line");
  button.type = "button";
  let id = null;
  button.onclick = async () => {
    const work = { tool, title: ($("answer")?.textContent || "").slice(0, 120), at: Date.now(), fields: Object.fromEntries(fields().map((f) => [name(f), f.type === "checkbox" ? f.checked : f.value])), ...(id ? { id } : {}) };
    try { id = await Keep.add(work); toast(t("Kept. You find it under Your work.", "حُفظ. تجده في «أعمالك».")); } catch { toast(t("This browser did not let us keep it. It may be full or in private mode.", "لم يسمح المتصفح بالحفظ. قد يكون ممتلئاً أو في وضع خاص.")); }
  };
  spot.append(button);
  const wanted = location.hash.match(/^#kept=(\d+)$/);
  if (wanted) (async () => {
    try {
      const work = await Keep.one(Number(wanted[1]));
      history.replaceState(null, "", location.pathname);
      if (!work || work.tool !== tool) return;
      const put = (kind) => { for (const f of fields()) if ((f.tagName === "TEXTAREA") === kind && work.fields[name(f)] !== undefined) set(f, work.fields[name(f)]); };
      put(true);  // the table first, because the lists of columns are made from it
      await new Promise((go) => setTimeout(go, 400));
      put(false);
      id = work.id;
      if ($("go") && !$("go").disabled) $("go").click();
    } catch { toast(t("It could not be opened.", "تعذر فتحه.")); }
  })();
})();
