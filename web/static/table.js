// Reads a table that someone pasted or dropped: commas, semicolons or tabs, quotes, and a header row if there is one.
const Table = (() => {
  const MOST = 20000;
  function read(text) {
    const clean = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").trim();
    if (!clean) return { columns: [], rows: [], cut: false };
    const first = clean.split("\n", 1)[0], mark = [",", ";", "\t", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const lines = [];
    let cell = "", line = [], quoted = false;
    for (let i = 0; i < clean.length; i++) {
      const c = clean[i];
      if (quoted) { if (c === '"') { if (clean[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; continue; }
      if (c === '"' && !cell) quoted = true;
      else if (c === mark) { line.push(cell.trim()); cell = ""; }
      else if (c === "\n") { line.push(cell.trim()); if (line.some(Boolean)) lines.push(line); line = []; cell = ""; if (lines.length > MOST + 1) break; }
      else cell += c;
    }
    if (cell || line.length) { line.push(cell.trim()); if (line.some(Boolean)) lines.push(line); }
    const named = lines[0].every((x) => x && number(x) === null), width = lines[0].length;
    const columns = named ? unique(lines[0]) : lines[0].map((_, i) => `column ${i + 1}`);
    const all = (named ? lines.slice(1) : lines).map((l) => Array.from({ length: width }, (_, i) => l[i] ?? ""));
    return { columns, rows: all.slice(0, MOST), cut: all.length > MOST };
  }
  const unique = (names) => names.map((n, i) => (names.indexOf(n) === i ? n : `${n} ${i + 1}`));
  // A number the way people write it: 1,200.50, ١٢٠٠ or -3. Anything else gives null. A leading zero means a code, not a number.
  function number(text) {
    const s = String(text).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace("٫", ".").trim();
    if (!/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s) || /^-?0\d/.test(s)) return null;
    return Number(s.replace(/,/g, ""));
  }
  const quoted = (x) => { const s = String(x); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  // A cell that starts like a formula would run when the file is opened in Excel, so it is made plain text.
  const write = (columns, rows) => [columns, ...rows].map((r) => r.map((x) => quoted(typeof x === "string" && /^[=+@\t]|^-\D/.test(x) ? `'${x}` : x)).join(",")).join("\n") + "\n";
  return { read, number, write };
})();
if (typeof module !== "undefined") module.exports = Table;
