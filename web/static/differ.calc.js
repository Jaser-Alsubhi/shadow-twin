// Sets the answers of two systems next to each other: how many differ, what it costs, and what the wrong ones have in common.
const Differ = ((table) => {
  // key: the columns that name a row, or none when both files are in the same order.
  function compare(old, now, { key = [], answer, money = false }) {
    const at = (t, name) => t.columns.indexOf(name), name = (t, r) => key.map((k) => r[at(t, k)]).join("\u0001"), y = at(old, answer), z = at(now, answer);
    const other = new Map(), twice = new Set();
    if (key.length) for (const r of now.rows) { const n = name(now, r); if (other.has(n)) twice.add(n); other.set(n, r); }
    const wrong = [], used = new Set();
    let same = 0, missing = 0, under = 0, over = 0;
    old.rows.forEach((r, i) => {
      const n = key.length ? name(old, r) : i, s = key.length ? other.get(n) : now.rows[i];
      if (!s) { missing++; return; }
      used.add(n);
      const a = table.number(r[y]), b = table.number(s[z]), ok = a !== null && b !== null ? Math.abs(a - b) < 1e-9 : r[y] === s[z];
      if (ok) { same++; return; }
      const gap = a !== null && b !== null ? b - a : null;
      if (gap !== null) { if (gap < 0) under -= gap; else over += gap; }
      wrong.push({ row: r, old: r[y], now: s[z], gap, line: i + 1 });
    });
    const extra = key.length ? [...other.keys()].filter((n) => !used.has(n)).length : Math.max(0, now.rows.length - old.rows.length), checked = same + wrong.length;
    return { checked, same, wrong, missing, extra, twice: twice.size, rate: checked ? same / checked : 0, under, over, money, causes: causes(old, wrong, answer, key) };
  }
  // One condition, or two together, that covers the wrong rows and as few right ones as possible.
  function causes(old, wrong, answer, key) {
    if (!wrong.length || wrong.length === old.rows.length) return [];
    const bad = new Set(wrong.map((w) => w.row)), rows = old.rows, tests = [];
    old.columns.forEach((name, i) => {
      if (name === answer || key.includes(name) && new Set(rows.map((r) => r[i])).size === rows.length) return;
      const numbers = rows.map((r) => table.number(r[i])), seen = [...new Set(rows.map((r) => r[i]))];
      if (seen.length <= 30) for (const v of seen) tests.push({ name, is: v, ok: (r) => r[i] === v });
      if (seen.length > 4 && numbers.every((n) => n !== null)) {
        const all = [...new Set(wrong.map((w) => table.number(w.row[i])))].sort((a, b) => a - b), low = all[0], high = all[all.length - 1];
        tests.push({ name, from: low, ok: (r) => table.number(r[i]) >= low }, { name, to: high, ok: (r) => table.number(r[i]) <= high });
        if (low !== high) tests.push({ name, from: low, to: high, ok: (r) => { const n = table.number(r[i]); return n >= low && n <= high; } });
      }
    });
    const mark = (list) => { let hit = 0, all = 0; for (const r of rows) if (list.every((t) => t.ok(r))) { all++; if (bad.has(r)) hit++; } return { list, hit, all, score: hit ? (2 * hit) / (all + bad.size) : 0 }; };
    const one = tests.map((t) => mark([t])).sort((a, b) => b.score - a.score || a.all - b.all), two = [];
    for (let a = 0; a < Math.min(one.length, 14); a++) for (let b = a + 1; b < Math.min(one.length, 14); b++) if (one[a].list[0].name !== one[b].list[0].name) two.push(mark([one[a].list[0], one[b].list[0]]));
    const base = bad.size / rows.length;
    return [...one, ...two.filter((x) => x.score > (one[0] ? one[0].score : 0) + 0.02)].filter((x) => x.hit / x.all > base * 1.5 && x.hit >= Math.max(2, bad.size * 0.2)).sort((a, b) => b.score - a.score || a.list.length - b.list.length).filter((x, n, all) => x.score > all[0].score * 0.7 && all.findIndex((y) => y.list.map((t) => t.name).join() === x.list.map((t) => t.name).join()) === n).slice(0, 2).map(({ list, hit, all }) => ({ when: list.map(({ name, is, from, to }) => ({ name, is, from, to })), hit, all, of: bad.size }));
  }
  // The questions that decide whether a switch is safe. Anything unanswered counts as a no.
  function ready({ rate, checked, edges, rollback, parallel, owner, data, sign }) {
    const stops = [], waits = [];
    if (!(rate >= 0.999)) stops.push("rate");
    if (!rollback) stops.push("rollback");
    if (!edges) (rate === 1 ? waits : stops).push("edges");
    if (rate < 1 && rate >= 0.999) waits.push("rest");
    if (!(checked >= 1000)) waits.push("few");
    if (!parallel) waits.push("parallel");
    if (!owner) waits.push("owner");
    if (!data) waits.push("data");
    if (!sign) waits.push("sign");
    return { answer: stops.length ? "no" : waits.length ? "wait" : "go", stops, waits };
  }
  return { compare, ready };
})(typeof Table !== "undefined" ? Table : require("./table.js"));
if (typeof module !== "undefined") module.exports = Differ;
