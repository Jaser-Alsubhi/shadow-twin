// The assistant on every page. Its answers are written ones, and it says so when it has none.
(() => {
  const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "", $ = (id) => document.getElementById(id), t = (en, arabic) => (ar ? arabic : en);
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  let list = null, waiting = "", said = [];
  try { said = JSON.parse(sessionStorage.getItem("ask") || "[]"); } catch { /* storage is off */ }
  const keep = () => { try { sessionStorage.setItem("ask", JSON.stringify(said.slice(-20))); } catch { /* storage is off */ } };
  const FIRST = t(["What is Shadow Twin?", "Can I use it on my own system?", "What does it get wrong?"], ["ما هو Shadow Twin؟", "هل أستطيع استخدامه على نظامي؟", "ما الذي يخطئ فيه؟"]);

  function chips(questions) { const row = make("div", "", "chips"); for (const q of questions) { const b = make("button", q, "line small"); b.type = "button"; b.onclick = () => put(q); row.append(b); } return row; }
  function draw() {
    const log = $("askLog");
    log.replaceChildren(make("p", t("Ask about the project, its results or which tool to use.", "اسأل عن المشروع أو نتائجه أو الأداة التي تناسبك."), "it"));
    for (const m of said) {
      const box = make("div", "", m.me ? "me" : "it");
      box.append(make("p", m.text));
      if (m.page) { const a = make("a", m.name); a.href = `${base}/${m.page}`; box.append(a); }
      log.append(box);
    }
    const last = said[said.length - 1];
    log.append(chips(last && last.next ? last.next : said.length ? [] : FIRST));
    log.scrollTop = log.scrollHeight;
  }
  function put(question) {
    const side = ar ? "ar" : "en", asked = /[\u0600-\u06ff]/.test(question) ? "ar" : /[a-z]/i.test(question) ? "en" : side;
    const found = Ask.find(question, list.map((x) => x[asked])), best = found[0], others = (skip) => found.filter((x) => x.i !== skip).slice(0, 2).map((x) => list[x.i][asked].q);
    said.push({ me: true, text: question });
    if (best) said.push({ text: list[best.i][asked].a, page: list[best.i].page, name: list[best.i][`name_${side}`], next: others(best.i) });
    else said.push({ text: t("I do not have an answer to that, and I would rather not guess. Try other words, or one of these.", "ليس لدي جواب عن هذا، ولا أريد التخمين. جرّب كلمات أخرى أو واحداً من هذه."), next: FIRST });
    keep(); draw();
  }
  async function open(yes) {
    $("askBox").hidden = !yes; $("askOpen").hidden = yes; $("askOpen").setAttribute("aria-expanded", yes);
    if (!yes) { $("askOpen").focus(); return; }
    if (!list) { $("askLog").replaceChildren(make("p", t("One moment", "لحظة"), "it")); try { const reply = await fetch("/api/answers"); if (!reply.ok) throw new Error(); list = await reply.json(); } catch { $("askLog").replaceChildren(make("p", t("This did not load. Close it and try again.", "لم يُحمّل هذا. أغلقه وحاول مرة أخرى."), "it")); return; } }
    draw();
    if (waiting) { put(waiting); waiting = ""; }
    if (matchMedia("(min-width: 40rem)").matches) $("askText").focus();
  }
  $("askOpen").onclick = () => open(true);
  $("askClose").onclick = () => open(false);
  $("askForm").onsubmit = (event) => { event.preventDefault(); const q = $("askText").value.trim(); if (!q) return; $("askText").value = ""; if (list) put(q.slice(0, 300)); else waiting = q.slice(0, 300); };
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !$("askBox").hidden) open(false); });
  // On a phone the button steps aside while you read down, and comes back when you scroll up.
  let was = scrollY;
  addEventListener("scroll", () => { const now = scrollY; if (Math.abs(now - was) < 12) return; $("askOpen").classList.toggle("away", now > was && now > 200 && innerWidth < 640); was = now; }, { passive: true });
})();
