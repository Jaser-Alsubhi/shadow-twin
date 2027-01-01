// Works out the rules behind a table of past inputs and outputs, with no AI.
// It splits the rows where the behaviour changes, and looks inside each part for a constant, a category or a straight-line formula.
// The rules are then tried on rows they have never seen, and that score is the one shown.
const Rules = ((table) => {
  const DEEP = 7, SMALL = 6, MOST = 4000;
  const shuffle = (list, seed = 7) => { const a = [...list]; let s = seed; for (let i = a.length - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function shape(data, target) {
    const inputs = data.columns.map((name, i) => {
      if (i === target) return null;
      const seen = new Set(data.rows.map((r) => r[i])), numbers = data.rows.map((r) => table.number(r[i]));
      if (numbers.every((n) => n !== null)) return { name, i, kind: "number" };
      return seen.size <= 30 ? { name, i, kind: "choice", options: [...seen] } : { name, i, kind: "ignored" };
    }).filter(Boolean);
    const outs = data.rows.map((r) => table.number(r[target])), few = new Set(data.rows.map((r) => r[target])).size <= Math.min(12, data.rows.length / 4);
    return { inputs, numeric: outs.every((n) => n !== null) && !few };
  }
  // How many decimals the old system keeps, so that a formula is judged the way its answers are written.
  const places = (values) => Math.min(4, Math.max(0, ...values.map((v) => (String(v).split(".")[1] || "").length)));

  // Least squares on the numeric inputs. Returns the weights and what is left over.
  function line(rows, xs, y) {
    const k = xs.length + 1, A = Array.from({ length: k }, () => new Float64Array(k + 1)), mid = xs.map((x) => rows.reduce((s, r) => s + r[x], 0) / rows.length), wide = xs.map((x, j) => Math.sqrt(rows.reduce((s, r) => s + (r[x] - mid[j]) ** 2, 0) / rows.length) || 0);
    for (const r of rows) {
      const v = [1, ...xs.map((x, j) => (wide[j] ? (r[x] - mid[j]) / wide[j] : 0))];
      for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) A[a][b] += v[a] * v[b]; A[a][k] += v[a] * r[y]; }
    }
    for (let a = 0; a < k; a++) A[a][a] += 1e-9 * rows.length;
    for (let a = 0; a < k; a++) {
      let p = a;
      for (let b = a + 1; b < k; b++) if (Math.abs(A[b][a]) > Math.abs(A[p][a])) p = b;
      [A[a], A[p]] = [A[p], A[a]];
      if (Math.abs(A[a][a]) < 1e-12) return null;
      for (let b = 0; b < k; b++) if (b !== a) { const f = A[b][a] / A[a][a]; if (f) for (let c = a; c <= k; c++) A[b][c] -= f * A[a][c]; }
    }
    const w = A.map((row, a) => row[k] / row[a]), slopes = xs.map((_, j) => (wide[j] ? w[j + 1] / wide[j] : 0));
    return { base: w[0] - slopes.reduce((s, b, j) => s + b * mid[j], 0), slopes };
  }
  const value = (leaf, r, xs) => leaf.base + leaf.slopes.reduce((s, b, j) => s + (b ? b * r[xs[j]] : 0), 0);
  const nice = (v, n) => Number(v.toPrecision(n));

  // The simplest answer that fits a group of rows: one value first, then a formula with as few parts and digits as possible.
  function answer(rows, y, xs, step) {
    const count = new Map();
    for (const r of rows) count.set(r[y], (count.get(r[y]) || 0) + 1);
    const [common, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    let best = { kind: "value", value: common, right: n };
    if (step === null || n === rows.length) return best;
    const round = (v) => Math.round(v / step) * step, hit = (leaf) => rows.reduce((s, r) => s + (Math.abs(round(value(leaf, r, xs)) - r[y]) <= step * 1.01 ? 1 : 0), 0);
    const near = [...rows];
    for (let turn = 0; turn < 2; turn++) {
      const made = line(near.length > SMALL ? near : rows, xs, y);
      if (!made) break;
      let leaf = { kind: "formula", ...made }, right = hit(leaf);
      for (let j = 0; j < xs.length; j++) {  // an input that changes nothing is left out
        const less = { ...leaf, slopes: leaf.slopes.map((b, q) => (q === j ? 0 : b)) };
        const only = line(near, xs.filter((_, q) => less.slopes[q] !== 0), y);
        if (!only) continue;
        let at = 0;
        const again = { kind: "formula", base: only.base, slopes: less.slopes.map((b) => (b !== 0 ? only.slopes[at++] : 0)) }, r = hit(again);
        if (r >= right) { leaf = again; right = r; }
      }
      for (const digits of [2, 3, 4, 5, 6]) {
        const tidy = { kind: "formula", base: nice(leaf.base, digits + 1), slopes: leaf.slopes.map((b) => nice(b, digits)) }, r = hit(tidy);
        if (r >= right) { leaf = tidy; right = r; break; }
      }
      if (Math.abs(leaf.base) < step / 50) leaf.base = 0;
      if (right > best.right) best = { ...leaf, right };
      near.length = 0;  // a second look without the rows that did not fit
      near.push(...rows.map((r) => [Math.abs(value(leaf, r, xs) - r[y]), r]).sort((a, b) => a[0] - b[0]).slice(0, Math.ceil(rows.length * 0.8)).map((p) => p[1]));
      if (right === rows.length) break;
    }
    return best;
  }

  const spread = (rows, y, xs, numeric) => {
    if (!rows.length) return 0;
    if (!numeric) { const c = new Map(); for (const r of rows) c.set(r[y], (c.get(r[y]) || 0) + 1); let g = rows.length; for (const n of c.values()) g -= (n * n) / rows.length; return g; }
    const made = line(rows, xs, y);
    return made ? rows.reduce((s, r) => s + Math.abs(value(made, r, xs) - r[y]), 0) : 0;
  };

  function cuts(rows, input) {
    if (input.kind === "choice") return [...new Set(rows.map((r) => r[input.i]))].map((v) => ({ input, is: v }));
    const all = [...new Set(rows.map((r) => r[input.i]))].sort((a, b) => a - b);
    if (all.length < 2) return [];
    const out = [];
    for (let q = 1; q < Math.min(all.length, 25); q++) { const at = Math.floor((q * all.length) / Math.min(all.length, 25)); if (at) out.push({ input, below: all[at], from: at, all }); }
    return out;
  }
  const inside = (cut, r) => (cut.input.kind === "choice" ? r[cut.input.i] === cut.is : r[cut.input.i] < cut.below);
  const tried = (rows, cut, y, xs, numeric) => { const a = [], b = []; for (const r of rows) (inside(cut, r) ? a : b).push(r); return a.length < SMALL || b.length < SMALL ? Infinity : spread(a, y, xs, numeric) + spread(b, y, xs, numeric); };

  function grow(rows, y, known, xs, step, numeric, deep) {
    const leaf = answer(rows, y, xs, step), exact = leaf.right / rows.length;
    if (exact === 1 || deep >= DEEP || rows.length < SMALL * 2) return { leaf, rows: rows.length };
    const some = rows.length > 500 ? shuffle(rows, 11).slice(0, 500) : rows, whole = spread(some, y, xs, numeric);
    let best = null, low = whole;
    for (const input of known) for (const cut of cuts(some, input)) { const s = tried(some, cut, y, xs, numeric); if (s < low - 1e-9) { low = s; best = cut; } }
    if (!best || (exact > 0.97 && low > whole * 0.5)) return { leaf, rows: rows.length };
    if (best.input.kind === "number") {  // now the exact place, among every value that really occurs
      const all = [...new Set(rows.map((r) => r[best.input.i]))].sort((a, b) => a - b), at = all.findIndex((v) => v >= best.below), wide = Math.ceil(all.length / 20) + 1;
      let sharp = Infinity, from = Math.max(1, at - wide), to = Math.min(all.length - 1, at + wide);
      for (let round = 0; round < 4; round++) {
        const gap = Math.max(1, Math.floor((to - from) / 24));
        let put = best.below, mid = at;
        for (let q = from; q <= to; q += gap) { const s = tried(rows, { input: best.input, below: all[q] }, y, xs, numeric); if (s < sharp) { sharp = s; put = all[q]; mid = q; } else if (all[q] === put) mid = q; }
        best = { input: best.input, below: put, last: all[Math.max(0, all.indexOf(put) - 1)] };
        if (gap === 1) break;
        mid = all.indexOf(put); from = Math.max(1, mid - gap); to = Math.min(all.length - 1, mid + gap);
      }
    }
    const a = [], b = [];
    for (const r of rows) (inside(best, r) ? a : b).push(r);
    if (a.length < SMALL || b.length < SMALL) return { leaf, rows: rows.length };
    const left = grow(a, y, known, xs, step, numeric, deep + 1), right = grow(b, y, known, xs, step, numeric, deep + 1);
    const good = (n) => (n.leaf ? n.leaf.right : good(n.left) + good(n.right));
    return good(left) + good(right) > leaf.right ? { cut: best, left, right } : { leaf, rows: rows.length };
  }

  function learn(data, target) {
    const { inputs, numeric } = shape(data, target), known = inputs.filter((c) => c.kind !== "ignored"), xs = known.filter((c) => c.kind === "number").map((c) => c.i);
    const rows = shuffle(data.rows.map((r) => r.map((x, i) => (i === target ? (numeric ? table.number(x) : x) : xs.includes(i) ? table.number(x) : x))));
    const step = numeric ? 10 ** -places(data.rows.slice(0, 3000).map((r) => r[target].replace(/,/g, ""))) : null, hold = Math.max(1, Math.floor(rows.length / 5)), held = rows.slice(0, hold), taught = rows.slice(hold, hold + MOST);
    const tree = grow(taught, target, known, xs, step, numeric, 0), model = { tree, xs, step, target, inputs, columns: data.columns };
    const wrong = held.filter((r) => !same(predict(model, r), r[target], step));
    // A rule is only as good as its record on rows it never saw.
    const list = flat(tree).map((rule) => ({ ...rule, tested: 0, right: 0 }));
    for (const r of held) { const rule = list.find((x) => x.when.every((c) => (c.no ? !inside(c.cut, r) : inside(c.cut, r)))); rule.tested++; if (same(predict(model, r), r[target], step)) rule.right++; }
    return { ...model, rules: list, held: held.length, matched: held.length - wrong.length, taught: taught.length, wrong: wrong.slice(0, 8).map((r) => ({ row: r, said: predict(model, r) })), ignored: inputs.filter((c) => c.kind === "ignored").map((c) => c.name) };
  }
  const same = (a, b, step) => (step === null ? a === b : Math.abs(a - b) <= step * 1.01);
  function predict(model, r) {
    let node = model.tree;
    while (node.cut) node = inside(node.cut, r) ? node.left : node.right;
    return node.leaf.kind === "value" ? node.leaf.value : Number((Math.round(value(node.leaf, r, model.xs) / model.step) * model.step).toFixed(6));
  }
  const flat = (node, when = []) => (node.leaf ? [{ when, leaf: node.leaf, rows: node.rows }] : [...flat(node.left, [...when, { cut: node.cut }]), ...flat(node.right, [...when, { cut: node.cut, no: true }])]);
  // Several conditions on one input become one: at least 500 and below 2,000.
  function gather(when) {
    const by = new Map();
    for (const { cut, no } of when) {
      const at = by.get(cut.input.i) || { input: cut.input, not: [] };
      if (cut.input.kind === "choice") { if (no) at.not.push(cut.is); else at.is = cut.is; }
      else if (no) at.from = Math.max(at.from ?? -Infinity, cut.below); else if (!(at.below <= cut.below)) { at.below = cut.below; at.last = cut.last; }
      by.set(cut.input.i, at);
    }
    for (const at of by.values()) if (at.not.length && at.is === undefined) { const left = at.input.options.filter((v) => !at.not.includes(v)); if (left.length <= at.not.length + 1) at.any = left; }
    return [...by.values()];
  }
  // Every place where the behaviour changes, for writing tests right at the edge.
  function edgesOf(model) {
    const out = new Map();
    for (const { when } of flat(model.tree)) for (const { cut } of when) { const at = out.get(cut.input.i) || new Set(); if (cut.input.kind === "choice") at.add(cut.is); else { at.add(cut.below); if (cut.last !== undefined) at.add(cut.last); } out.set(cut.input.i, at); }
    return out;
  }
  function tests(table, model, at) {
    const edges = at || edgesOf(model), inputs = model.inputs;
    // The smallest step the column uses: 1 for whole numbers, 0.01 for money.
    const step = (i) => 10 ** -Math.min(4, Math.max(...table.rows.slice(0, 500).map((r) => (r[i].split(".")[1] || "").length)));
    const near = (c) => { const e = edges.get(c.i); if (!e) return []; if (c.kind === "choice") return [...e]; const s = step(c.i), all = new Set(); for (const v of e) for (const d of [-s, 0, s]) all.add(Number((v + d).toFixed(4))); return [...all].sort((a, b) => a - b); };
    const places = inputs.map((c) => ({ c, near: near(c) })), rows = [], seen = new Set(), typical = table.rows.filter((_, i) => i % Math.ceil(table.rows.length / 12) === 0);
    const add = (r) => { const k = r.join("\u0001"); if (!seen.has(k) && rows.length < 600) { seen.add(k); rows.push(r); } };
    for (const p of places) for (const v of p.near) for (const r of typical.slice(0, 6)) add(inputs.map((c) => (c === p.c ? String(v) : r[c.i])));
    for (let a = 0; a < places.length; a++) for (let b = a + 1; b < places.length; b++) for (const v of places[a].near) for (const w of places[b].near) add(inputs.map((c, i) => (i === a ? String(v) : i === b ? String(w) : typical[(rows.length * 7) % typical.length][c.i])));
    return { names: inputs.map((c) => c.name), rows, places };
  }
  function python(model) {
    const key = (i) => `row[${JSON.stringify(model.columns[i])}]`, put = (v) => JSON.stringify(v), plain = (v) => (table.number(v) !== null ? String(table.number(v)) : put(v)), out = ["def old_system(row):", '    """Written by Shadow Twin from past inputs and outputs. Test it before you rely on it."""'];
    const walk = (node, pad) => {
      if (node.leaf) {
        if (node.leaf.kind === "value") return out.push(`${pad}return ${plain(node.leaf.value)}`);
        const sum = [...node.leaf.slopes.map((b, j) => (b ? `${put(b)} * ${key(model.xs[j])}` : "")).filter(Boolean), ...(node.leaf.base ? [put(node.leaf.base)] : [])].join(" + ").replace(/\+ -/g, "- ") || "0";
        return out.push(`${pad}return round(${sum}, ${Math.max(0, Math.round(-Math.log10(model.step)))})`);
      }
      const { cut } = node;
      out.push(`${pad}if ${key(cut.input.i)} ${cut.input.kind === "choice" ? `== ${put(cut.is)}` : `< ${put(cut.below)}`}:`);
      walk(node.left, `${pad}    `);
      walk(node.right, pad);
    };
    walk(model.tree, "    ");
    return out.join("\n") + "\n";
  }
  return { learn, predict, gather, edges: edgesOf, tests, python, inside, shape };
})(typeof Table !== "undefined" ? Table : require("./table.js"));
if (typeof module !== "undefined") module.exports = Rules;
