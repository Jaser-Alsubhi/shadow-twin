#!/usr/bin/env node
// The same tools as the website, on your own computer. Nothing is sent anywhere.
const fs = require("fs"), path = require("path"), at = path.join(__dirname, "..", "web", "static");
const Table = require(path.join(at, "table.js")), Rules = require(path.join(at, "rules.calc.js")), Differ = require(path.join(at, "differ.calc.js")), Cobol = require(path.join(at, "cobol.calc.js"));
const HELP = `shadow-twin: work out, compare and check old systems, on this computer.

  shadow-twin rules past.csv [--answer price]             the rules behind the answers, as Python
  shadow-twin compare old.csv new.csv [--answer price] [--key id] [--allow 0]
                                                          what differs and why. Ends with 1 if too much does
  shadow-twin tests past.csv [--answer price]             inputs on the edge of every rule, as CSV
  shadow-twin cobol program.cob                           a COBOL program in plain sentences
  shadow-twin mcp                                         the same four tools for an AI assistant
`;
class Wrong extends Error {}
const open = (file) => { if (!file) throw new Wrong("Name a file."); try { return fs.readFileSync(file, "utf8"); } catch { throw new Wrong(`Cannot read ${file}`); } };
const table = (text) => { const t = Table.read(text); if (!t.rows.length) throw new Wrong("There are no rows in that table."); return t; };
const column = (t, name) => { if (!name) return t.columns.length - 1; const i = t.columns.indexOf(name); if (i < 0) throw new Wrong(`There is no column called ${name}. The columns are: ${t.columns.join(", ")}`); return i; };
const share = (ok, all) => (ok === all ? "100%" : `${(Math.floor((ok / all) * 10000) / 100).toFixed(2)}%`);
const learn = (text, answer) => { const t = table(text); if (t.rows.length < 40) throw new Wrong("That is too little to learn from. Give it at least 40 rows, better 500."); return { t, m: Rules.learn(t, column(t, answer)) }; };

const tools = {
  rules({ past, answer }) {
    const { m } = learn(past, answer);
    return `# ${m.matched} of ${m.held} rows kept aside for the test gave the same answer (${share(m.matched, m.held)}).\n${m.matched / m.held < 0.3 ? "# That is too little. These rules are not the real ones.\n" : ""}${Rules.python(m)}`;
  },
  compare({ old, now, answer, key }) {
    const a = table(old), b = table(now), name = a.columns[column(a, answer)];
    column(b, name);
    if (key) { column(a, key); column(b, key); }
    const r = Differ.compare(a, b, { key: key ? [key] : [], answer: name }), say = (c) => (c.is !== undefined ? `${c.name} is ${c.is}` : c.from !== undefined && c.to !== undefined ? `${c.name} is from ${c.from} to ${c.to}` : c.from !== undefined ? `${c.name} is ${c.from} or more` : `${c.name} is ${c.to} or less`);
    const out = [r.checked ? `${r.wrong.length} of ${r.checked} answers differ. They agree on ${share(r.same, r.checked)}.` : "No row matches between the two files."];
    if (r.under || r.over) out.push(`Added up, the new system is ${r.under.toFixed(2)} too low and ${r.over.toFixed(2)} too high.`);
    if (r.missing) out.push(`${r.missing} rows are missing from the new file.`);
    if (r.extra) out.push(`${r.extra} rows are only in the new file.`);
    for (const c of r.causes) out.push(`${c.hit} of the ${c.of} differences happen when ${c.when.map(say).join(" and ")}. ${c.hit === c.all ? "Every such row differs." : `${c.all} rows are like that.`}`);
    for (const w of r.wrong.slice(0, 10)) out.push(`  ${a.columns.map((n, i) => `${n}=${w.row[i]}`).join(" ")} new=${w.now}`);
    return { text: out.join("\n"), bad: r.checked ? r.wrong.length + r.missing : Infinity };
  },
  tests({ past, answer }) { const { t, m } = learn(past, answer), made = Rules.tests(t, m); if (!made.rows.length) throw new Wrong("There is no limit in this table, so ordinary test rows will do."); return Table.write(made.names, made.rows); },
  cobol({ source }) {
    const r = Cobol.tell(source);
    if (!r) throw new Wrong("There is no procedure division in that file, so there is nothing to read.");
    const put = (steps, deep) => steps.flatMap((s) => [`${"  ".repeat(deep)}${s.text}  [line ${s.line}]`, ...put(s.inner, deep + 1)]);
    return [...r.parts.flatMap((p) => [`\n${p.title}`, ...put(p.steps, 1)]), ...(r.looks.length ? ["\nLook twice", ...r.looks.map((l) => `  Line ${l.line}: ${l.text}`)] : []), ...(r.unread.length ? [`\n${r.unread.length} statements were not translated.`] : [])].join("\n").trim();
  },
};

// A connection for AI assistants: one JSON message per line, in and out.
const text = (d) => ({ type: "string", description: d }), ANSWER = text("The column with the system's answer. The last one when left out.");
const OFFER = [
  { name: "find_rules", run: (a) => tools.rules({ past: open(a.file), answer: a.answer }), description: "Works out the rules behind a CSV of past inputs and answers, and says how many unseen rows they got right. Gives Python.", properties: { file: text("Path to the CSV"), answer: ANSWER }, required: ["file"] },
  { name: "compare_systems", run: (a) => tools.compare({ old: open(a.old_file), now: open(a.new_file), answer: a.answer, key: a.key }).text, description: "Compares the answers of an old and a new system, adds up the difference and names what the wrong rows have in common.", properties: { old_file: text("Path to the old system's CSV"), new_file: text("Path to the new system's CSV"), answer: ANSWER, key: text("The column that names a row. Row by row when left out.") }, required: ["old_file", "new_file"] },
  { name: "make_edge_tests", run: (a) => tools.tests({ past: open(a.file), answer: a.answer }), description: "Writes test inputs just below, on and just above every limit found in a CSV of past inputs and answers.", properties: { file: text("Path to the CSV"), answer: ANSWER }, required: ["file"] },
  { name: "read_cobol", run: (a) => tools.cobol({ source: open(a.file) }), description: "Turns a COBOL program into plain sentences with line numbers, and lists what deserves a second look.", properties: { file: text("Path to the program") }, required: ["file"] },
];
function answer({ id, method, params = {} }) {
  const good = (result) => ({ jsonrpc: "2.0", id, result });
  if (method === "initialize") return good({ protocolVersion: params.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "shadow-twin", version: require("../package.json").version } });
  if (method === "ping") return good({});
  if (method === "tools/list") return good({ tools: OFFER.map(({ name, description, properties, required }) => ({ name, description, inputSchema: { type: "object", properties, required }, annotations: { readOnlyHint: true } })) });
  if (method === "tools/call") {
    const tool = OFFER.find((t) => t.name === params.name);
    if (!tool) return { jsonrpc: "2.0", id, error: { code: -32602, message: `There is no tool called ${params.name}` } };
    try { return good({ content: [{ type: "text", text: tool.run(params.arguments || {}) }] }); } catch (error) { return good({ isError: true, content: [{ type: "text", text: error instanceof Wrong ? error.message : "That file could not be read as expected." }] }); }
  }
  return id === undefined ? null : { jsonrpc: "2.0", id, error: { code: -32601, message: "Unknown method" } };
}
function serve() {
  require("readline").createInterface({ input: process.stdin }).on("line", (line) => {
    if (!line.trim()) return;
    let out;
    try { out = answer(JSON.parse(line)); } catch { out = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "That was not JSON" } }; }
    if (out) process.stdout.write(`${JSON.stringify(out)}\n`);
  });
}

function main(args) {
  const files = [], flags = {};
  for (let i = 0; i < args.length; i++) if (args[i].startsWith("--")) flags[args[i].slice(2)] = args[++i]; else files.push(args[i]);
  const [what, a, b] = files;
  if (what === "mcp") return serve();
  if (what === "rules") return console.log(tools.rules({ past: open(a), answer: flags.answer }));
  if (what === "tests") return process.stdout.write(tools.tests({ past: open(a), answer: flags.answer }));
  if (what === "cobol") return console.log(tools.cobol({ source: open(a) }));
  if (what === "compare") { const r = tools.compare({ old: open(a), now: open(b), answer: flags.answer, key: flags.key }); console.log(r.text); process.exitCode = r.bad > Number(flags.allow || 0) ? 1 : 0; return; }
  console.log(HELP);
  process.exitCode = what && what !== "help" ? 2 : 0;
}
try { main(process.argv.slice(2)); } catch (error) { if (!(error instanceof Wrong)) throw error; console.error(error.message); process.exitCode = 2; }
