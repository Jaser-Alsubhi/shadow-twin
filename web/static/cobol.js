let told = null;
const area = $("source"), lineOf = (n) => t(`line ${n}`, `سطر ${n}`);
area.addEventListener("input", () => { $("go").disabled = !area.value.trim(); });
function steps(list) {
  const ol = make("ol");
  ol.append(...list.map((s) => {
    const li = make("li"), p = make("p", "", s.off ? "off" : ""), cut = s.go ? s.text.split(/(“[^”]*”)/) : [s.text];
    p.append(...cut.map((x, i) => { if (i !== 1) return x; const a = make("a", x); a.href = `#part-${s.go}`; return a; }));
    p.dir = ar ? "rtl" : "ltr";
    p.append(" ", make("small", lineOf(s.line)));
    li.append(p);
    if (s.inner.length) li.append(steps(s.inner));
    return li;
  }));
  return ol;
}
function read() {
  told = Cobol.tell(area.value, ar);
  if (!told || !told.size) { told = null; $("out").hidden = true; $("say").textContent = t("There is no PROCEDURE DIVISION in it, so there is nothing that runs. Paste the whole program.", "لا يوجد فيه PROCEDURE DIVISION، فلا شيء يُنفذ. الصق البرنامج كاملاً."); return; }
  $("say").textContent = "";
  $("answer").textContent = t(`${num(told.size)} steps in ${told.parts.length} ${told.parts.length === 1 ? "part" : "parts"}`, `${num(told.size)} خطوة في ${told.parts.length === 1 ? "جزء واحد" : told.parts.length === 2 ? "جزأين" : `${told.parts.length} ${told.parts.length < 11 ? "أجزاء" : "جزءاً"}`}`);
  const names = (list) => list.join(ar ? "، " : ", ");
  $("sum").textContent = [told.inputs.length ? t(`It takes in ${names(told.inputs.map((f) => f.name))}.`, `يأخذ ${names(told.inputs.map((f) => f.name))}.`) : "", told.files.length ? t(`It works with these files: ${names(told.files)}.`, `يتعامل مع الملفات: ${names(told.files)}.`) : "", told.calls.length ? t(`It calls other programs: ${names(told.calls)}.`, `يستدعي برامج أخرى: ${names(told.calls)}.`) : "", told.unread.length ? t(`${told.unread.length} ${told.unread.length === 1 ? "statement is" : "statements are"} not translated.`, `عدد الأوامر غير المترجمة: ${told.unread.length}.`) : t("Every statement is translated.", "كل الأوامر مترجمة.")].filter(Boolean).join(" ");
  $("looks").replaceChildren(...(told.looks.length ? [make("h3", t("Look twice here", "انتبه هنا")), (() => { const ul = make("ul", "", "looksat"); ul.append(...told.looks.map((l) => { const li = make("li", l.text); li.append(" ", make("small", lineOf(l.line))); return li; })); return ul; })()] : []));
  $("parts").replaceChildren(...told.parts.map((p) => { const box = make("section", "", "part"), h = make("h3", p.title); h.id = `part-${p.name}`; h.dir = "auto"; box.append(h, steps(p.steps)); return box; }));
  $("numbers").replaceChildren(...(told.numbers.length ? [make("h3", t("Numbers written into the code", "أرقام مكتوبة داخل الشيفرة")), make("p", t("These are the rules someone has to confirm.", "هذه هي القواعد التي يجب أن يؤكدها أحد."), "quiet"), grid([t("Number", "الرقم"), t("Where it is used", "أين يُستخدم"), t("Line", "السطر")], told.numbers.map((n) => [num(n.value), n.text, n.line]))] : []));
  reveal($("out"));
}
$("f").onsubmit = (event) => { event.preventDefault(); read(); };
const take = async (file) => { if (!file) return; if (file.size > 2e6) { $("say").textContent = t("That file is over 2 MB. Take one program at a time.", "الملف أكبر من 2 ميجابايت. خذ برنامجاً واحداً في كل مرة."); return; } area.value = await file.text(); $("go").disabled = false; read(); };
$("file").onchange = (event) => { take(event.target.files[0]); event.target.value = ""; };
$("box").addEventListener("dragover", (event) => { event.preventDefault(); $("box").classList.add("over"); });
$("box").addEventListener("dragleave", () => $("box").classList.remove("over"));
$("box").addEventListener("drop", (event) => { event.preventDefault(); $("box").classList.remove("over"); take(event.dataTransfer.files[0]); });
for (const b of document.querySelectorAll("[data-sample]")) b.onclick = async () => { try { const reply = await fetch(`/sample/${b.dataset.sample}.cob`); if (!reply.ok) throw new Error(); area.value = await reply.text(); $("go").disabled = false; read(); } catch { $("say").textContent = t("The example did not load. Try again.", "لم يُحمّل المثال. حاول مرة أخرى."); } };
const lines = (list, deep = 0) => list.flatMap((s) => [{ t: "p", x: `${"\u00a0".repeat(deep * 6)}${s.text} (${lineOf(s.line)})` }, ...lines(s.inner, deep + 1)]);
Paper.menu($("get"), t("program in words", "البرنامج بالكلمات"), () => ({ dir: ar ? "rtl" : "ltr", blocks: [{ t: "h1", x: told.name || t("The program in words", "البرنامج بالكلمات") }, { t: "small", x: today() }, { t: "p", x: $("sum").textContent }, ...(told.looks.length ? [{ t: "h2", x: t("Look twice here", "انتبه هنا") }, ...told.looks.map((l) => ({ t: "p", x: `${l.text} (${lineOf(l.line)})` }))] : []), ...told.parts.flatMap((p) => [{ t: "h2", x: p.title }, ...lines(p.steps)])] }), [], false);
