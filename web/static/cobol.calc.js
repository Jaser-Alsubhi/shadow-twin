// Turns COBOL into plain sentences, in English or Arabic. No AI: each statement has its own sentence, and what it does not know it says so.
const Cobol = (() => {
  const VERBS = new Set("accept add alter call cancel close compute continue delete display divide evaluate exec exit go goback if initialize inspect merge move multiply open perform read release return rewrite search set sort start stop string subtract unstring write next".split(" "));
  const STOPS = new Set(["else", "when", "end-if", "end-evaluate", "end-perform", "end-read", "end-compute", "end-add", "end-subtract", "end-multiply", "end-divide", "end-call", "end-write", "end-rewrite", "end-delete", "end-start", "end-search", "end-string", "end-unstring", "end-return", "end-accept", "end-display"]);
  const HANDLERS = [[["on", "size", "error"], "size"], [["size", "error"], "size"], [["at", "end"], "end"], [["invalid", "key"], "key"], [["on", "exception"], "fault"], [["on", "overflow"], "long"]];

  // Fixed format keeps six columns for numbers and a seventh for marks. Free format does not.
  function lines(source) {
    const raw = source.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"), free = /source\s+format\s+(is\s+)?free/i.test(source) || !raw.some((l) => /^.{6}[ *\/-] {0,3}(identification|procedure|data|environment)\s+division/i.test(l));
    return raw.map((l) => (free ? (/^\s*(\*|>>)/.test(l) ? "" : l.replace(/\*>.*$/, "")) : /[*\/$dD]/.test(l[6] || " ") ? "" : l.slice(7, 72).replace(/\*>.*$/, "")));
  }
  function cut(source) {
    const out = [];
    lines(source).forEach((text, i) => { for (const m of text.matchAll(/"[^"]*"?|'[^']*'?|\d+\.\d+|[A-Za-z0-9][\w-]*|<=|>=|<>|\*\*|[=<>+\-*/().:]/g)) out.push({ s: /^["']/.test(m[0]) ? `"${m[0].replace(/^["']|["']$/g, "")}"` : m[0].toLowerCase(), line: i + 1 }); });
    return out;
  }

  function read(source) {
    const all = cut(source), at = all.findIndex((t, i) => t.s === "procedure" && all[i + 1]?.s === "division"), known = at < 0 ? null : data(all.slice(0, at));
    if (!known) return null;
    let p = at + 2;
    while (all[p] && all[p].s !== ".") p++;
    p++;
    const see = (n = 0) => all[p + n]?.s, parts = [];
    const starts = () => see() !== undefined && !VERBS.has(see()) && !STOPS.has(see()) && (see(1) === "." || (see(1) === "section" && see(2) === "."));
    const handler = () => { const no = see() === "not" ? 1 : 0; for (const [words, kind] of HANDLERS) if (words.every((w, i) => see(no + i) === w)) return { kind, no: Boolean(no), skip: no + words.length }; return null; };
    const until = (extra = []) => { const got = []; let deep = 0; while (p < all.length && see() !== "." && !STOPS.has(see()) && !(VERBS.has(see()) && !deep) && !extra.includes(see()) && !handler()) { if (see() === "(") deep++; if (see() === ")") deep--; got.push(all[p++].s); } return got; };
    const block = () => { const got = []; while (p < all.length && see() !== "." && !STOPS.has(see()) && !handler()) got.push(one()); return got; };
    function one() {
      const { s: verb, line } = all[p];
      if (!VERBS.has(verb)) { const args = until(); if (!args.length) p++; return { verb: "?", args: args.length ? args : [verb], line }; }
      p++;
      if (verb === "if") {
        const test = until(["then", "next"]);
        if (see() === "then") p++;
        const yes = block();
        let no = [];
        if (see() === "else") { p++; no = block(); }
        if (see() === "end-if") p++;
        return { verb, test, yes, no, line };
      }
      if (verb === "evaluate") {
        const subject = until(), cases = [];
        while (see() === "when") {
          const tests = [];
          while (see() === "when") { p++; tests.push(until()); }
          cases.push({ tests, steps: block() });
        }
        if (see() === "end-evaluate") p++;
        return { verb, subject, cases, line };
      }
      if (verb === "exec") { const got = []; while (p < all.length && see() !== "end-exec") got.push(all[p++].s); p++; return { verb, args: got, line }; }
      if (verb === "perform") {
        const named = !["until", "varying", "with", "test"].includes(see()) && see(1) !== "times" && !VERBS.has(see()), who = named ? [all[p++].s] : [];
        if (named && ["thru", "through"].includes(see())) { p++; who.push(all[p++].s); }
        const how = until(), inner = named ? [] : block();
        if (see() === "end-perform") p++;
        return { verb, who, how, inner, line };
      }
      const args = until(), after = [];
      for (let h = handler(); h; h = handler()) { p += h.skip; after.push({ kind: h.kind, no: h.no, steps: block() }); }
      if (see() === `end-${verb}`) p++;
      return { verb, args, after, line };
    }
    let part = { name: "", line: all[p]?.line || 1, steps: [] };
    while (p < all.length) {
      if (see() === ".") { p++; continue; }
      if (starts()) { if (part.steps.length || part.name) parts.push(part); part = { name: see(), line: all[p].line, steps: [] }; p += see(1) === "section" ? 3 : 2; continue; }
      if (STOPS.has(see())) { p++; continue; }
      const h = handler();
      if (h) { p += h.skip; continue; }
      part.steps.push(one());
    }
    if (part.steps.length || part.name) parts.push(part);
    return { parts, ...known };
  }

  // The data division: every field with its size, and the named conditions.
  function data(all) {
    const fields = new Map(), flags = new Map(), id = all.findIndex((t) => t.s === "program-id");
    let parent = [], part = "", sentence = [], record = false;
    for (const t of all) {
      if (t.s !== "." ) { sentence.push(t); continue; }
      const w = sentence.map((x) => x.s), line = sentence[0]?.line;
      sentence = [];
      if (w[1] === "section") { part = w[0]; continue; }
      if (w[0] === "fd" || w[0] === "sd") { record = true; continue; }
      if (!/^\d+$/.test(w[0] || "")) continue;
      const level = Number(w[0]), name = w[1], find = (...k) => { const i = w.findIndex((x) => k.includes(x)); return i < 0 ? -1 : w[i + 1] === "is" ? i + 2 : i + 1; };
      if (level === 88) { const v = find("value", "values"); if (parent.length && v > 0) flags.set(name, { of: parent[parent.length - 1].name, is: w.slice(v).filter((x) => x !== "are") }); continue; }
      while (parent.length && parent[parent.length - 1].level >= level) parent.pop();
      const p = find("pic", "picture"), picture = p > 0 ? picked(w.slice(p)) : "", f = { name, level, line, part, file: part === "file" && record, picture, decimals: decimals(picture), group: !picture, of: parent.map((x) => x.name) };
      if (name && name !== "filler") fields.set(name, f);
      parent.push(f);
    }
    return { fields, flags, name: id >= 0 ? (all[id + 1]?.s === "." ? all[id + 2]?.s : all[id + 1]?.s) || "" : "" };
  }
  const PICTURE = /^[sxa9vzp\d()+\-*/.,$]+$/;
  const picked = (w) => { let out = ""; for (const x of w) { if (!PICTURE.test(x) || /^(comp|value|usage|occurs)/.test(x)) break; out += x; } return out; };
  const decimals = (p) => { const after = p.split("v")[1]; if (!after) return 0; return after.replace(/9\((\d+)\)/g, (_, n) => "9".repeat(Math.min(18, Number(n)))).replace(/[^9]/g, "").length; };

  const OPS = { "*": "×", "/": "÷", "+": "+", "-": "−", "**": "^" };
  function tell(source, arabic = false) {
    const t = (en, ar) => (arabic ? ar : en), program = read(source);
    if (!program) return null;
    const { fields, flags, parts } = program, short = (n) => n.replace(/^(ws|wk|wrk|in|ls|lk|fd)-(?=.)/, ""), twice = new Map();
    for (const n of fields.keys()) twice.set(short(n), (twice.get(short(n)) || 0) + 1);
    const call = (n) => (fields.has(n) && twice.get(short(n)) === 1 ? short(n) : n).replace(/-/g, " "), titles = new Set(parts.map((x) => x.name));
    const say = (w) => (w === undefined ? "" : w[0] === '"' ? `“${w.slice(1, -1)}”` : /^\d/.test(w) && Number.isFinite(Number(w)) ? Number(w).toLocaleString("en-GB", { maximumFractionDigits: 9 }) : ["zero", "zeros", "zeroes"].includes(w) ? "0" : ["space", "spaces"].includes(w) ? t("blank", "فراغ") : ["high-values", "high-value"].includes(w) ? t("the highest value", "أعلى قيمة") : ["low-values", "low-value"].includes(w) ? t("the lowest value", "أدنى قيمة") : call(w));
    const tidy = (x) => x.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ ([),])/g, "$1").trim();
    const plain = (w) => w !== undefined && !(w in OPS) && !["(", ")", "of", "function"].includes(w), FUNCTIONS = { "integer-part": t("the whole part of", "الجزء الصحيح من"), integer: t("the whole part of", "الجزء الصحيح من"), trim: t("trimmed", "بلا فراغات"), mod: t("the remainder of", "باقي قسمة"), max: t("the largest of", "الأكبر من"), min: t("the smallest of", "الأصغر من"), abs: t("the size of", "القيمة المطلقة لـ") };
    const called = (w) => FUNCTIONS[w] || w.replace(/-/g, " ");
    const sum = (ws) => tidy(ws.map((w, i) => (w === "function" ? "" : ws[i - 1] === "function" ? called(w) : w in OPS ? OPS[w] : "()".includes(w) ? w : w === "of" ? t("of", "من") : `${plain(ws[i - 1]) && ws[i - 2] !== "function" ? t(", ", "، ") : ""}${say(w)}`)).join(" "));
    const list = (ws) => { const got = []; for (let i = 0; i < ws.length; i++) { if (["rounded", "by", "reference", "content", "value"].includes(ws[i])) continue; if (ws[i] === "(") { const end = ws.indexOf(")", i); got[got.length - 1] += ` (${ws.slice(i + 1, end < 0 ? undefined : end).map(say).join(" ")})`; i = end < 0 ? ws.length : end; } else if (ws[i] === "of" || ws[i] === "in") { got[got.length - 1] += ` ${t("of", "من")} ${say(ws[++i])}`; } else got.push(say(ws[i])); } return got.join(t(" and ", " و")); };
    function when(ws) {
      let out = "", deep = 0;
      for (let i = 0; i < ws.length; i++) {
        if (ws[i] === "(") deep++;
        if (ws[i] === ")") deep--;
        const w = ws[i], not = (k) => ws[i + 1] === k, put = (x) => { out += ` ${x} `; };
        if (w === "not" && ws[i + 1] === "(") put(t("none of", "لا ينطبق"));
        else if (w === "not" && (not("=") || not("equal"))) { i++; if (ws[i + 1] === "to") i++; put(t("is not", "ليس")); }
        else if (w === "not" && (not(">") || not("greater"))) { i++; if (ws[i + 1] === "than") i++; put(t("is at most", "لا يزيد على")); }
        else if (w === "not" && (not("<") || not("less"))) { i++; if (ws[i + 1] === "than") i++; put(t("is at least", "لا يقل عن")); }
        else if (w === "not") put(flags.has(ws[i + 1]) ? t("it is not true that", "ليس صحيحاً أن") : t("is not", "ليس"));
        else if (w === "is" && ["=", "<", ">", "<=", ">=", "not", "equal", "greater", "less"].includes(ws[i + 1])) continue;
        else if (w === "=" || w === "equal" || w === "is") { if (ws[i + 1] === "to") i++; put(t("is", "هو")); }
        else if (w === "<>") put(t("is not", "ليس"));
        else if (w === ">" || w === "greater" || w === "<" || w === "less") { const up = w === ">" || w === "greater"; if (not("than")) i++; if (not("or") && ws[i + 2] === "equal") { i += 2; if (ws[i + 1] === "to") i++; put(up ? t("is at least", "لا يقل عن") : t("is at most", "لا يزيد على")); } else put(up ? t("is more than", "أكبر من") : t("is less than", "أقل من")); }
        else if (w === ">=") put(t("is at least", "لا يقل عن"));
        else if (w === "<=") put(t("is at most", "لا يزيد على"));
        else if (w === "and") put(t("and", "و"));
        else if (w === "or") put(t("or", "أو"));
        else if (w === "numeric") put(t("is a number", "رقم"));
        else if (w === "function") put(called(ws[++i]));
        else if (w in OPS) put(OPS[w]);
        else if ("()".includes(w)) put(w);
        else if (flags.has(w)) { const f = flags.get(w); put(`${call(f.of)} ${t("is", "هو")} ${f.is.map((x) => (["thru", "through"].includes(x) ? t("to", "إلى") : say(x))).join(" ")}`); }
        else put(`${deep > 0 && plain(ws[i - 1]) && !["and", "or", "not", "=", "<", ">", "<=", ">=", "is", "than", "to"].includes(ws[i - 1]) ? t(", ", "، ") : ""}${say(w)}`);
      }
      return tidy(out);
    }
    const numbers = [], looks = [], unread = [], calls = new Set(), files = new Set(), used = new Set();
    let here = "";
    const note = (line, text) => looks.push({ line, text });
    const split = (ws, ...keys) => { const i = ws.findIndex((w) => keys.includes(w)); return i < 0 ? [ws, null, ""] : [ws.slice(0, i), ws.slice(i + 1), ws[i]]; };
    const kept = (to, line, risky) => { if (!risky || to.includes("rounded")) return; for (const n of to) if (fields.has(n) && fields.get(n).picture) { const d = fields.get(n).decimals; note(line, t(`${call(n)} keeps ${d} decimal ${d === 1 ? "place" : "places"} and the rest is cut off, not rounded. New code usually rounds.`, `${call(n)} يحتفظ بـ${d} من المنازل العشرية ويقص الباقي دون تقريب. والشيفرة الجديدة تقرّب عادة.`)); } };
    // The most decimals a sum of products can have: 2.35 × 1.15 has four.
    const fine = (x) => { let most = 0, now = 0; for (const w of [...x, "+"]) { if (w === "+" || w === "-") { most = Math.max(most, now); now = 0; } else if (fields.has(w)) now += fields.get(w).decimals; else if (/^10+$/.test(w)) now -= w.length - 1; else if (/^\d/.test(w)) now += (w.split(".")[1] || "").length; } return most; };
    const safe = (by, step) => { if (by && by[0] && fields.has(by[0]) && !step.after.some((a) => a.kind === "size")) note(step.line, t(`It divides by ${call(by[0])} and nothing handles a zero.`, `يقسم على ${call(by[0])} ولا شيء يعالج الصفر.`)); };
    const rounded = (ws) => (ws.includes("rounded") ? t(", rounded", "، مع التقريب") : "");
    const AFTER = { size: [t("If the number does not fit", "إذا لم يتسع الحقل للرقم"), t("If the number fits", "إذا اتسع الحقل للرقم")], end: [t("If there is nothing left to read", "إذا لم يبق ما يُقرأ"), t("If something was read", "إذا قُرئ شيء")], key: [t("If that record does not exist or is refused", "إذا لم يوجد السجل أو رُفض"), t("If the record is fine", "إذا كان السجل سليماً")], fault: [t("If that fails", "إذا فشل ذلك"), t("If that works", "إذا نجح ذلك")], long: [t("If the text is too long", "إذا كان النص أطول من اللازم"), t("If the text fits", "إذا اتسع النص")] };

    function sentence(step) {
      const { verb, args: a = [], line } = step, skip = () => { unread.push({ line, text: [verb === "?" ? "" : verb, ...a].join(" ").trim() }); return t(`Not translated: ${[verb === "?" ? "" : verb, ...a].join(" ").trim().slice(0, 90)}`, `لم يُترجم: ${[verb === "?" ? "" : verb, ...a].join(" ").trim().slice(0, 90)}`); };
      switch (verb) {
        case "move": { const [x, to] = split(a, "to"); if (!to) return skip(); return t(`Set ${list(to)} to ${sum(x.filter((w) => w !== "all" && w !== "corresponding" && w !== "corr"))}`, `اجعل ${list(to)} يساوي ${sum(x.filter((w) => w !== "all"))}`); }
        case "add": { const [x, rest, key] = split(a, "to", "giving"); if (!rest) return skip(); const [to, give] = split(rest, "giving"); if (give) return t(`Set ${list(give)} to ${list([...x, ...to])} added together${rounded(give)}`, `اجعل ${list(give)} يساوي مجموع ${list([...x, ...to])}${rounded(give)}`); return key === "giving" ? t(`Set ${list(to)} to ${list(x)} added together${rounded(to)}`, `اجعل ${list(to)} يساوي مجموع ${list(x)}${rounded(to)}`) : t(`Add ${list(x)} to ${list(to)}${rounded(to)}`, `أضف ${list(x)} إلى ${list(to)}${rounded(to)}`); }
        case "subtract": { const [x, rest] = split(a, "from"); if (!rest) return skip(); const [from, give] = split(rest, "giving"); return give ? t(`Set ${list(give)} to ${list(from)} less ${list(x)}${rounded(give)}`, `اجعل ${list(give)} يساوي ${list(from)} ناقص ${list(x)}${rounded(give)}`) : t(`Take ${list(x)} off ${list(from)}${rounded(from)}`, `اطرح ${list(x)} من ${list(from)}${rounded(from)}`); }
        case "multiply": { const [x, rest] = split(a, "by"); if (!rest) return skip(); const [by, give] = split(rest, "giving"), to = give || by; kept(to, line, fine([...x, "*", ...by]) > Math.min(...to.filter((w) => fields.has(w)).map((w) => fields.get(w).decimals))); return t(`Set ${list(to)} to ${list(x)} × ${list(by)}${rounded(to)}`, `اجعل ${list(to)} يساوي ${list(x)} × ${list(by)}${rounded(to)}`); }
        case "divide": { const [x, rest, key] = split(a, "by", "into"); if (!rest) return skip(); const [y, give] = split(rest, "giving"), [to, left] = give ? split(give, "remainder") : [y, null], top = key === "by" ? x : y, under = key === "by" ? y : x; kept(to, line, !left); safe(under, step); return t(`Set ${list(to)} to ${list(top)} ÷ ${list(under)}${rounded(to)}${left ? `, and ${list(left)} to what is left over` : ""}`, `اجعل ${list(to)} يساوي ${list(top)} ÷ ${list(under)}${rounded(to)}${left ? `، و${list(left)} يساوي الباقي` : ""}`); }
        case "compute": { const [to, x] = split(a, "=", "equal"); if (!x) return skip(); kept(to, line, x.includes("/") || x.includes("**") || fine(x) > Math.min(...to.filter((w) => fields.has(w)).map((w) => fields.get(w).decimals))); const by = x.indexOf("/"); if (by >= 0) safe([x[by + 1]], step); return t(`Set ${list(to)} to ${sum(x)}${rounded(to)}`, `اجعل ${list(to)} يساوي ${sum(x)}${rounded(to)}`); }
        case "accept": { const [x, from] = split(a, "from"); return from ? t(`Get ${list(x)} from the system (${from.join(" ")})`, `خذ ${list(x)} من النظام (${from.join(" ")})`) : t(`Wait for ${list(x)} to come in`, `انتظر وصول ${list(x)}`); }
        case "display": return t(`Show ${sum(split(a, "upon")[0]).replace(/” “/g, "”, “")}`, `اعرض ${sum(split(a, "upon")[0])}`);
        case "open": files.add(a[a.length - 1]); return t(`Open ${a.filter((w) => !["input", "output", "i-o", "extend"].includes(w)).map(call).join(", ")} ${a.includes("output") ? "to write a new file" : a.includes("extend") ? "to add to it" : a.includes("i-o") ? "to read and change it" : "to read"}`, `افتح ${a.filter((w) => !["input", "output", "i-o", "extend"].includes(w)).map(call).join("، ")} ${a.includes("output") ? "لكتابة ملف جديد" : a.includes("extend") ? "للإضافة إليه" : a.includes("i-o") ? "للقراءة والتعديل" : "للقراءة"}`);
        case "close": return t(`Close ${a.map(call).join(", ")}`, `أغلق ${a.map(call).join("، ")}`);
        case "read": files.add(a[0]); return t(`Read the next record of ${call(a[0] || "")}`, `اقرأ السجل التالي من ${call(a[0] || "")}`);
        case "write": case "rewrite": case "release": return verb === "rewrite" ? t(`Replace the record ${call(a[0] || "")}`, `استبدل السجل ${call(a[0] || "")}`) : t(`Write the record ${call(a[0] || "")}`, `اكتب السجل ${call(a[0] || "")}`);
        case "delete": return t(`Delete a record of ${call(a[0] || "")}`, `احذف سجلاً من ${call(a[0] || "")}`);
        case "call": { const [x, w] = split(a, "using"), who = (x[0] || "").replace(/"/g, ""); calls.add(who); return t(`Hand over to another program, ${who}${w ? `, with ${list(w)}` : ""}`, `سلّم العمل إلى برنامج آخر، ${who}${w ? `، ومعه ${list(w)}` : ""}`); }
        case "initialize": return t(`Empty ${list(a)}`, `أفرغ ${list(a)}`);
        case "set": { const [x, to] = split(a, "to"), [up, by] = split(a, "up", "down"); if (to && to[0] === "true" && flags.has(x[0])) { const f = flags.get(x[0]); return t(`Set ${call(f.of)} to ${say(f.is[0])}`, `اجعل ${call(f.of)} يساوي ${say(f.is[0])}`); } if (to) return t(`Set ${list(x)} to ${list(to)}`, `اجعل ${list(x)} يساوي ${list(to)}`); return by ? t(`Move ${list(up)} ${a.includes("up") ? "up" : "down"} by ${list(by)}`, `حرّك ${list(up)} ${a.includes("up") ? "للأعلى" : "للأسفل"} بمقدار ${list(by)}`) : skip(); }
        case "string": { const [x, into] = split(a, "into"); return into ? t(`Join ${list(x.filter((w) => !["delimited", "size"].includes(w)))} into ${call(into[0])}`, `اجمع ${list(x.filter((w) => !["delimited", "size"].includes(w)))} في ${call(into[0])}`) : skip(); }
        case "go": { const to = a[0] === "to" ? a[1] : a[0]; used.add(to); note(line, t(`It jumps to “${call(to || "")}” and does not come back. Follow the order by hand here.`, `يقفز إلى «${call(to || "")}» ولا يعود. تتبّع الترتيب يدوياً هنا.`)); return t(`Jump to “${call(to || "")}”`, `اقفز إلى «${call(to || "")}»`); }
        case "stop": case "goback": return t("End the program", "أنهِ البرنامج");
        case "exit": return a[0] === "program" ? t("Go back to the program that called this one", "ارجع إلى البرنامج المستدعي") : a[0] === "perform" ? t("Leave the loop", "اخرج من التكرار") : t("Leave this part", "اخرج من هذا الجزء");
        case "continue": case "next": return t("Do nothing and carry on", "لا تفعل شيئاً وتابع");
        case "exec": note(line, t("It talks to a database or a screen here. That part is not translated.", "يتصل هنا بقاعدة بيانات أو شاشة. هذا الجزء غير مترجم.")); return skip();
        default: return skip();
      }
    }
    const count = (ws, text, line) => { for (const w of ws) if (/^\d+(\.\d+)?$/.test(w) && Number(w) > 1) numbers.push({ value: Number(w), line, part: here, text }); };
    function walk(steps) {
      return steps.flatMap((step) => {
        const { line } = step;
        if (step.verb === "if") {
          const text = t(`If ${when(step.test)}`, `إذا كان ${when(step.test)}`);
          count(step.test, text, line);
          return [{ line, text, inner: walk(step.yes) }, ...(step.no.length ? [{ line, text: t("Otherwise", "وإلا"), inner: walk(step.no) }] : [])];
        }
        if (step.verb === "evaluate") {
          const ordered = ["true", "false"].includes(step.subject[0]), many = step.subject.includes("also");
          if (!step.cases.some((c) => c.tests.some((x) => x[0] === "other"))) note(line, t("It lists cases and has none for everything else. An unexpected value passes through in silence.", "يسرد حالات ولا يذكر ما عداها، فتمر القيمة غير المتوقعة بصمت."));
          return step.cases.map(({ tests, steps: inner }, i) => {
            const words = tests.map((x) => (x[0] === "other" ? null : ordered && !many ? when(x) : many ? x.map((w) => (w === "also" ? "+" : say(w))).join(" ") : `${say(step.subject[0])} ${/^(=|<|>|<=|>=|<>|not|equal|greater|less)$/.test(x[0]) ? "" : t("is", "هو")} ${when(x.map((w) => (w === "thru" || w === "through" ? "to" : w))).replace(/\bto\b/, t("to", "إلى"))}`));
            const text = words.includes(null) ? t("In any other case", "في أي حالة أخرى") : t(`${i && ordered ? "Or else, if" : "If"} ${words.join(" or ")}`.replace(/  +/g, " "), `${i && ordered ? "وإلا إذا كان" : "إذا كان"} ${words.join(" أو ")}`);
            tests.forEach((x) => count(x, text, line));
            return { line: steps0(inner, line), text, inner: walk(inner) };
          });
        }
        if (step.verb === "perform") {
          const [, stop] = split(step.how, "until"), [, vary] = split(step.how, "varying"), times = step.how.indexOf("times"), who = step.who.map((n) => { used.add(n); return `“${call(n)}”`; });
          if (step.who.length === 2) { let on = false; for (const x of parts) { if (x.name === step.who[0]) on = true; if (on) used.add(x.name); if (x.name === step.who[1]) on = false; } }
          const loop = vary ? t(`, counting ${say(vary[0])} from ${say(vary[2])}${stop ? `, until ${when(stop)}` : ""}`, `، مع عدّ ${say(vary[0])} من ${say(vary[2])}${stop ? ` حتى ${when(stop)}` : ""}`) : stop ? t(` again and again until ${when(stop)}`, ` مرة بعد مرة حتى ${when(stop)}`) : times > 0 ? t(`, ${say(step.how[times - 1])} times`, `، ${say(step.how[times - 1])} مرة`) : "";
          const text = step.who.length ? t(`Do ${who.join(" to ")}${loop}`, `نفّذ ${who.join(" حتى ")}${loop}`) : t(`Repeat${loop.replace(/^ again and again/, "")}`, `كرر${loop.replace(/^ مرة بعد مرة/, "")}`);
          count(step.how, text, line);
          return [{ line, text, go: step.who.length && titles.has(step.who[0]) ? step.who[0] : "", inner: walk(step.inner) }];
        }
        const text = sentence(step);
        count(step.args || [], text, line);
        return [{ line, text, off: unread.some((u) => u.line === line), inner: [] }, ...(step.after || []).map((a) => ({ line, text: AFTER[a.kind][a.no ? 1 : 0], inner: walk(a.steps) }))];
      });
    }
    const steps0 = (inner, line) => inner[0]?.line || line;
    const told = parts.map((x) => { here = x.name; return { name: x.name, title: x.name ? call(x.name) : t("Start", "البداية"), line: x.line, steps: walk(x.steps) }; });
    // A part that nothing calls, after the program has ended, never runs.
    const ends = (s) => s.verb === "goback" || (s.verb === "stop") || (s.verb === "go");
    let over = false;
    for (const x of parts) { if (over && !used.has(x.name)) note(x.line, t(`Nothing ever runs “${call(x.name)}”.`, `لا شيء يشغّل «${call(x.name)}» أبداً.`)); over = x.steps.length ? ends(x.steps[x.steps.length - 1]) || (over && used.has(x.name)) : over; }
    const taken = new Set();
    for (const x of parts) (function dig(steps) { for (const s of steps) { if (s.verb === "accept" && !s.args.includes("from")) taken.add(s.args[0]); if (s.yes) { dig(s.yes); dig(s.no); } if (s.cases) s.cases.forEach((c) => dig(c.steps)); if (s.inner) dig(s.inner); } })(x.steps);
    const inputs = [...fields.values()].filter((f) => !f.group && (f.part === "linkage" || f.file || taken.has(f.name) || f.of.some((n) => taken.has(n)))).map((f) => ({ name: call(f.name), picture: f.picture }));
    const size = told.reduce((n, x) => n + (function all(s) { return s.reduce((m, y) => m + 1 + all(y.inner), 0); })(x.steps), 0);
    looks.sort((a, b) => a.line - b.line);
    return { name: program.name, parts: told, inputs, numbers: numbers.sort((a, b) => a.line - b.line), looks: looks.filter((x, i) => looks.findIndex((y) => y.text === x.text) === i), unread, calls: [...calls], files: [...files].filter(Boolean).map(call), size };
  }
  return { tell, read };
})();
if (typeof module !== "undefined") module.exports = Cobol;
