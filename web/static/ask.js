// The assistant on every page. A model answers when the site has one. When it cannot, the written answers do.
(() => {
  const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "", $ = (id) => document.getElementById(id), t = (en, arabic) => (ar ? arabic : en);
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  let list = null, waiting = "", said = [];
  const pages = JSON.parse($("askBox").dataset.pages);
  try { said = JSON.parse(sessionStorage.getItem("ask") || "[]"); } catch { /* storage is off */ }
  const keep = () => { try { sessionStorage.setItem("ask", JSON.stringify(said.slice(-20))); } catch { /* storage is off */ } };
  const FIRST = t(["What is Shadow Twin?", "Can I use it on my own system?", "What does it get wrong?"], ["ما هو Shadow Twin؟", "هل أستطيع استخدامه على نظامي؟", "ما الذي يخطئ فيه؟"]);

  // The small part of Markdown a model uses: paragraphs, lists, bold, code and paths to pages. Built as elements, never as HTML.
  function inline(node, text) {
    for (const part of text.split(/(\*\*[^*]+\*\*|`[^`]+`|\/(?:ar\/)?[a-z]+(?:-[a-z]+)*(?![\w/-]))/)) {
      if (!part) continue;
      const page = part[0] === "/" && pages.includes(part.replace(/^\/(ar\/)?/, ""));
      if (part.startsWith("**")) node.append(make("b", part.slice(2, -2)));
      else if (part[0] === "`") inline(node, part.slice(1, -1));
      else if (page) { const a = make("a", part); a.setAttribute("href", `${ar ? "/ar" : ""}/${encodeURIComponent(part.replace(/^\/(ar\/)?/, ""))}`); node.append(a); }
      else node.append(part);
    }
  }
  function rich(box, text) {
    box.replaceChildren();
    let list = null;
    for (const line of text.split("\n")) {
      const item = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
      if (item) { if (!list) { list = make(/^\s*\d/.test(line) ? "ol" : "ul"); box.append(list); } const li = make("li"); li.dir = "auto"; inline(li, item[1]); list.append(li); continue; }
      list = null;
      if (line.trim()) { const p = make("p"); p.dir = "auto"; inline(p, line.replace(/^#+\s*/, "")); box.append(p); }
    }
  }
  const down = () => { $("askLog").scrollTop = $("askLog").scrollHeight; };

  // Shows the answer as it arrives, a few letters at a time, so it reads as writing and not as a block dropping in.
  async function think(question) {
    const before = said.slice(-7, -1).map((m) => ({ me: !!m.me, text: m.text.slice(0, 4000) }));
    const box = make("div", "", "it");
    box.innerHTML = "<span class='dots' aria-hidden='true'><i></i><i></i><i></i></span>";
    $("askLog").querySelector(".chips")?.remove(); $("askLog").append(box); down();
    const reply = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: question, before }) });
    if (!reply.ok || !reply.body) throw new Error();
    const reader = reply.body.getReader(), decoder = new TextDecoder(), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let full = "", shown = 0, done = false;
    const typing = new Promise((finish) => { const tick = () => { if (shown < full.length) { shown = still || document.hidden ? full.length : Math.min(full.length, shown + Math.max(2, Math.ceil((full.length - shown) / 24))); rich(box, full.slice(0, shown)); down(); } if (done && shown >= full.length) finish(); else setTimeout(tick, 16); }; tick(); });
    for (;;) { const piece = await reader.read(); if (piece.done) break; full += decoder.decode(piece.value, { stream: true }); }
    done = true; await typing;
    if (!full.trim()) throw new Error();
    return full;
  }

  function chips(questions) { const row = make("div", "", "chips"); for (const q of questions) { const b = make("button", q, "line small"); b.type = "button"; b.onclick = () => put(q); row.append(b); } return row; }
  function draw() {
    const log = $("askLog");
    log.replaceChildren(make("p", t("Ask about the project, its results or which tool to use.", "اسأل عن المشروع أو نتائجه أو الأداة التي تناسبك."), "it"));
    for (const m of said) {
      const box = make("div", "", m.me ? "me" : "it");
      if (m.me) box.append(make("p", m.text)); else rich(box, m.text);
      if (m.page) { const a = make("a", m.name); a.href = `${base}/${m.page}`; box.append(a); }
      log.append(box);
    }
    const last = said[said.length - 1];
    log.append(chips(last && last.next ? last.next : said.length ? [] : FIRST));
    log.scrollTop = log.scrollHeight;
  }
  let busy = false;
  async function put(question) {
    if (busy) return;
    busy = true; said.push({ me: true, text: question }); draw();
    if (!$("askBox").dataset.ai) { written(question); busy = false; return; }
    try { said.push({ text: await think(question) }); keep(); draw(); }
    catch { written(question); }
    finally { busy = false; }
  }
  function written(question) {
    const side = ar ? "ar" : "en", asked = /[\u0600-\u06ff]/.test(question) ? "ar" : /[a-z]/i.test(question) ? "en" : side;
    const found = Ask.find(question, list.map((x) => x[asked])), best = found[0], others = (skip) => found.filter((x) => x.i !== skip).slice(0, 2).map((x) => list[x.i][asked].q);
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
