// Works out the rules behind a table of past inputs and outputs, with no AI.
// It builds the sums that money systems use (products, shares, instalments, compounding, days between dates, the balance carried forward),
// splits the rows where the behaviour changes, and finds one formula and one way of rounding inside each part.
// The rules are then tried on rows they have never seen, and that score is the one shown.
const Rules = ((table) => {
  const DEEP = 8, SMALL = 6, MOST = 4000, TERMS = 4, DAY = 864e5;
  const shuffle = (list, seed = 7) => { const a = [...list]; let s = seed; for (let i = a.length - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nice = (v, n) => Number(v.toPrecision(n));
  const clean = (v) => Number(v.toFixed(8));

  // A date written as 2026-03-31 or 31/03/2026, as a day number. Anything else gives null.
  function day(text) {
    let m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(text).trim()), y, mo, d;
    if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
    else if ((m = /^(\d\d?)\/(\d\d?)\/(\d{4})$/.exec(String(text).trim()))) [y, mo, d] = [+m[3], +m[2], +m[1]];
    else return null;
    const at = new Date(Date.UTC(y, mo - 1, d));
    return at.getUTCMonth() === mo - 1 && at.getUTCDate() === d ? at.getTime() / DAY : null;
  }
  const parts = (n) => { const d = new Date(n * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth(); return { day: d.getUTCDate(), month: m + 1, week: d.getUTCDay(), end: new Date((n + 1) * DAY).getUTCMonth() !== m, year: (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / DAY }; };
  const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function kindOf(data, i) {
    const values = data.rows.map((r) => r[i]), seen = new Set(values);
    if (values.every((v) => table.number(v) !== null)) return { kind: "number" };
    if (values.every((v) => day(v) !== null)) return { kind: "date" };
    return seen.size <= 30 ? { kind: "choice", options: [...seen] } : { kind: "ignored" };
  }
  const numericAnswer = (data, t) => data.rows.every((r) => table.number(r[t]) !== null) && new Set(data.rows.map((r) => r[t])).size > Math.min(12, data.rows.length / 4);
  // How many decimals the old system keeps.
  const places = (values) => Math.min(4, Math.max(0, ...values.map((v) => (String(v).split(".")[1] || "").length)));

  // Every quantity a rule may use. Each one knows how to work itself out from a row, its name in words and its Python.
  function build(data, target, options) {
    const { skip = [], by = null, order = null } = options, features = [], inputs = [];
    const key = (name) => `row[${JSON.stringify(name)}]`;
    const add = (f) => { features.push({ ...f, i: features.length }); return features[features.length - 1]; };
    const base = [], dates = [];
    data.columns.forEach((name, i) => {
      if (i === target || skip.includes(i) || i === by) return;
      const k = kindOf(data, i);
      inputs.push({ name, i, ...k });
      if (k.kind === "number") base.push(add({ name, kind: "number", raw: i, of: (r) => r[i], py: key(name), split: true }));
      if (k.kind === "choice") add({ name, kind: "choice", raw: i, options: k.options, of: (r) => r[i], py: key(name), split: true });
      if (k.kind === "date") dates.push({ name, i });
    });
    const yearDays = [];
    for (const d of dates) {
      const get = (p) => (r) => parts(r[d.i])[p], py = (p) => `parts(${key(d.name)})[${JSON.stringify(p)}]`;
      add({ name: `day of ${d.name}`, ar: `يوم ${d.name}`, kind: "number", of: get("day"), py: py("day"), split: true });
      add({ name: `month of ${d.name}`, ar: `شهر ${d.name}`, kind: "number", of: get("month"), py: py("month"), split: true });
      add({ name: `weekday of ${d.name}`, ar: `يوم الأسبوع في ${d.name}`, kind: "choice", options: WEEK, of: (r) => WEEK[parts(r[d.i]).week], py: py("weekday"), split: true });
      add({ name: `${d.name} is the last day of a month`, ar: `${d.name} آخر يوم في الشهر`, kind: "choice", options: ["yes", "no"], of: (r) => (parts(r[d.i]).end ? "yes" : "no"), py: py("end"), split: true });
      yearDays.push(add({ name: `days in the year of ${d.name}`, ar: `أيام سنة ${d.name}`, kind: "number", of: get("year"), py: py("year"), split: true }));
    }
    for (let a = 0; a < dates.length; a++) for (let b = a + 1; b < dates.length; b++) {
      const [x, y] = [dates[a], dates[b]], forward = data.rows.reduce((s, r) => s + Math.sign(day(r[y.i]) - day(r[x.i])), 0) >= 0, [from, to] = forward ? [x, y] : [y, x];
      base.push(add({ name: `days from ${from.name} to ${to.name}`, ar: `الأيام من ${from.name} إلى ${to.name}`, kind: "number", of: (r) => r[to.i] - r[from.i], py: `days(${key(from.name)}, ${key(to.name)})`, split: true }));
    }
    const width = data.columns.length;
    if (by !== null) {  // what the same account had on the line before
      if (numericAnswer(data, target)) base.push(add({ name: `previous ${data.columns[target]}`, ar: `${data.columns[target]} السابق`, kind: "number", raw: width, of: (r) => r[width], py: "previous", split: true, carried: true }));
      if (order !== null && kindOf(data, order).kind === "date") base.push(add({ name: "days since the line before", ar: "الأيام منذ السطر السابق", kind: "number", raw: width + 1, of: (r) => r[width + 1], py: `days(before[${JSON.stringify(data.columns[order])}], ${key(data.columns[order])})`, split: true }));
    }
    const seen = base.map((f) => { const all = data.rows.slice(0, 3000).map((r) => (f.raw !== undefined && f.raw < width ? table.number(r[f.raw]) : null)).filter((v) => v !== null); return { f, min: all.length ? Math.min(...all) : 0, max: all.length ? Math.max(...all) : 0, whole: all.length > 0 && all.every(Number.isInteger) }; });
    const times = (list) => add({ name: list.map((f) => f.name).join(" × "), ar: list.map((f) => f.ar || f.name).join(" × "), kind: "number", of: (r) => list.reduce((s, f) => s * f.of(r), 1), py: list.map((f) => f.py).join(" * "), term: true });
    const few = base.slice(0, 7);
    for (let a = 0; a < few.length; a++) for (let b = a + 1; b < few.length; b++) {
      const two = times([few[a], few[b]]);
      for (let c = b + 1; c < few.length; c++) {
        const three = times([few[a], few[b], few[c]]);
        for (const y of yearDays.slice(0, 1)) add({ name: `${three.name} ÷ ${y.name}`, ar: `${three.ar} ÷ ${y.ar}`, kind: "number", of: (r) => three.of(r) / y.of(r), py: `${three.py} / ${y.py}`, term: true });
      }
      void two;
    }
    for (const a of few) for (const b of few) {  // one quantity as a share of another
      const low = seen.find((s) => s.f === b);
      if (a === b || (b.raw !== undefined && b.raw < width && low.min <= 0)) continue;
      add({ name: `${a.name} ÷ ${b.name}`, ar: `${a.ar || a.name} ÷ ${b.ar || b.name}`, kind: "number", of: (r) => (b.of(r) ? a.of(r) / b.of(r) : 0), py: `share(${a.py}, ${b.py})`, term: true, split: true });
    }
    // Two amounts added together as a share of a third: what the debts take out of a salary.
    const money = seen.filter((s) => s.max > 100).map((s) => s.f).slice(0, 4);
    for (let a = 0; a < money.length; a++) for (let b = a + 1; b < money.length; b++) for (const c of money) {
      const [x, y, z] = [money[a], money[b], c];
      if (z === x || z === y || seen.find((s) => s.f === z).min <= 0) continue;
      add({ name: `(${x.name} + ${y.name}) ÷ ${z.name}`, ar: `(${x.ar || x.name} + ${y.ar || y.name}) ÷ ${z.ar || z.name}`, kind: "number", of: (r) => (z.of(r) ? (x.of(r) + y.of(r)) / z.of(r) : 0), py: `share(${x.py} + ${y.py}, ${z.py})`, split: true });
    }
    // Two amounts added: what has been sent this month plus this transfer.
    for (let a = 0; a < money.length; a++) for (let b = a + 1; b < money.length; b++) {
      const [x, y] = [money[a], money[b]];
      add({ name: `${x.name} + ${y.name}`, ar: `${x.ar || x.name} + ${y.ar || y.name}`, kind: "number", of: (r) => x.of(r) + y.of(r), py: `(${x.py} + ${y.py})`, split: true, term: true });
    }
    // Money over time: an instalment, or an amount that grows. A rate is a small positive number, a length is a whole number of periods.
    const rates = seen.filter((s) => s.max > 0 && s.max <= 60 && s.min >= 0), lengths = seen.filter((s) => s.whole && s.min >= 1 && s.max <= 600 && s.max > 1), sums = seen.filter((s) => s.max > 100);
    for (const p of sums.slice(0, 3)) for (const q of rates.slice(0, 3)) for (const n of lengths.slice(0, 3)) {
      if (new Set([p.f, q.f, n.f]).size < 3) continue;
      const [P, R, N] = [p.f, q.f, n.f];
      for (const [per, label, ar] of [[1200, "monthly", "شهرياً"], [100, "each period", "كل فترة"]]) {
        add({ name: `level payment on ${P.name} at ${R.name}% ${label} over ${N.name}`, ar: `قسط ثابت على ${P.name} بنسبة ${R.name}% ${ar} لمدة ${N.name}`, kind: "number", of: (r) => { const i = R.of(r) / per, n = N.of(r); return i ? (P.of(r) * i) / (1 - (1 + i) ** -n) : P.of(r) / n; }, py: `level(${P.py}, ${R.py} / ${per}, ${N.py})`, term: true });
        add({ name: `${P.name} compounded at ${R.name}% ${label} for ${N.name}`, ar: `${P.name} بعائد مركب ${R.name}% ${ar} لمدة ${N.name}`, kind: "number", of: (r) => P.of(r) * (1 + R.of(r) / per) ** N.of(r), py: `${P.py} * (1 + ${R.py} / ${per}) ** ${N.py}`, term: true });
      }
    }
    return { features, inputs, dates: dates.map((d) => d.i) };
  }

  // Least squares. cols are columns of the worked-out rows, y is the answer column.
  function line(rows, cols, y) {
    const k = cols.length + 1, A = Array.from({ length: k }, () => new Float64Array(k + 1)), mid = cols.map((x) => { let s = 0; for (const r of rows) s += r[x]; return s / rows.length; });
    const wide = cols.map((x, j) => { let s = 0; for (const r of rows) s += (r[x] - mid[j]) ** 2; return Math.sqrt(s / rows.length) || 0; }), v = new Float64Array(k);
    for (const r of rows) {
      v[0] = 1; for (let j = 0; j < cols.length; j++) v[j + 1] = wide[j] ? (r[cols[j]] - mid[j]) / wide[j] : 0;
      for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) A[a][b] += v[a] * v[b]; A[a][k] += v[a] * r[y]; }
    }
    for (let a = 0; a < k; a++) A[a][a] += 1e-10 * rows.length;
    for (let a = 0; a < k; a++) {
      let p = a;
      for (let b = a + 1; b < k; b++) if (Math.abs(A[b][a]) > Math.abs(A[p][a])) p = b;
      [A[a], A[p]] = [A[p], A[a]];
      if (Math.abs(A[a][a]) < 1e-12) return null;
      for (let b = 0; b < k; b++) if (b !== a) { const f = A[b][a] / A[a][a]; if (f) for (let c = a; c <= k; c++) A[b][c] -= f * A[a][c]; }
    }
    const w = A.map((row, a) => row[k] / row[a]), slopes = cols.map((_, j) => (wide[j] ? w[j + 1] / wide[j] : 0));
    return { base: w[0] - slopes.reduce((s, b, j) => s + b * mid[j], 0), cols: [...cols], slopes };
  }
  const value = (f, r) => { let s = f.base; for (let j = 0; j < f.cols.length; j++) if (f.slopes[j]) s += f.slopes[j] * r[f.cols[j]]; return s; };
  const off = (f, rows, y) => { let s = 0; for (const r of rows) s += Math.abs(value(f, r) - r[y]); return s; };
  const squares = (f, rows, y) => { let s = 0; for (const r of rows) s += (value(f, r) - r[y]) ** 2; return s; };
  const rounded = (v, how) => { const q = v / how.to, s = Math.sign(q) || 1, a = Math.abs(q); return clean(s * (how.mode === "down" ? Math.floor(a + 1e-7) : how.mode === "up" ? Math.ceil(a - 1e-7) : Math.floor(a + 0.5 + 1e-7)) * how.to); };

  // The few quantities that explain a group of rows best, added one at a time.
  function choose(rows, candidates, y, most = TERMS) {
    const chosen = [];
    let low = Infinity;
    const some = rows.length > 300 ? shuffle(rows, 3).slice(0, 300) : rows;
    while (chosen.length < most) {
      let best = null;
      for (const c of candidates) { if (chosen.includes(c)) continue; const f = line(some, [...chosen, c], y); if (!f) continue; const s = squares(f, some, y); if (s < low * (1 - 1e-6)) { low = s; best = c; } }
      if (best === null) break;
      chosen.push(best);
      if (low < 1e-6 * some.length) break;
    }
    return chosen;
  }

  // The simplest answer that fits a group of rows: one value first, then a formula with as few parts as possible, then how it is rounded.
  function answer(rows, y, ctx) {
    const count = new Map();
    for (const r of rows) count.set(r[y], (count.get(r[y]) || 0) + 1);
    const [common, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    let best = { kind: "value", value: common, right: n, size: 0 };
    if (ctx.step === null || n === rows.length) return best;
    const step = ctx.step, hows = [1, 5, 10, 25, 50, 100].flatMap((m) => ["half", "down", "up"].map((mode) => ({ mode, to: clean(m * step) })));
    const hit = (f, how, set = rows) => { let s = 0; for (const r of set) if (Math.abs(rounded(value(f, r), how) - r[y]) < step / 2) s++; return s; };
    const close = (f, set) => { let s = 0; for (const r of set) if (Math.abs(value(f, r) - r[y]) <= step * 1.5) s++; return s; };
    const offer = (f) => {
      if (!f) return;
      const size = f.slopes.filter(Boolean).length, some = rows.length > 250 ? rows.slice(0, 250) : rows;
      for (const how of [hows[0], hows[1], hows[2]]) if (hit(f, how, some) + close(f, some) * 0.01 > 0) {
        const right = hit(f, how);
        if (right > best.right || (right === best.right && size < best.size)) best = { kind: "formula", ...f, how, right, size };
      }
    };
    const tidy = (f) => {  // the shortest way to write the numbers that is no worse
      offer(f);
      if (!f) return;
      // One over a whole number, such as a day of a 365-day year, is tried exactly.
      offer({ ...f, base: Math.abs(f.base) < step / 20 ? 0 : nice(f.base, 6), slopes: f.slopes.map((b) => (b && Math.abs(b) < 0.5 && Math.abs(1 / b - Math.round(1 / b)) < Math.abs(0.001 / b) ? 1 / Math.round(1 / b) : nice(b, 6))) });
      for (const digits of [2, 3, 4, 5, 6, 8, 10]) offer({ ...f, base: Math.abs(f.base) < step / 20 ? 0 : nice(f.base, digits), slopes: f.slopes.map((b) => nice(b, digits)) });
    };
    const attempt = (cols, set) => {
      let f = line(set, cols, y);
      if (!f) return;
      for (let turn = 0; turn < 3; turn++) {  // look again without the rows that fit worst
        tidy(f);
        if (best.right === rows.length) return;
        const near = set.map((r) => [Math.abs(value(f, r) - r[y]), r]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(SMALL, Math.ceil(set.length * (0.85 - turn * 0.15)))).map((p) => p[1]);
        f = line(near, cols, y) || f;
      }
    };
    const singles = ctx.terms.map((c) => { const f = line(rows.length > 200 ? rows.slice(0, 200) : rows, [c], y); return f && { c, miss: off(f, rows.length > 200 ? rows.slice(0, 200) : rows, y) }; }).filter(Boolean).sort((a, b) => a.miss - b.miss);
    for (const s of singles.slice(0, 8)) { attempt([s.c], rows); if (best.right === rows.length) return best; }
    // Every pair, on a few rows: one at a time can miss two quantities that only work together.
    const few = rows.length > 60 ? rows.slice(0, 60) : rows, pairs = [];
    if (ctx.terms.length <= 90) for (let a = 0; a < ctx.terms.length; a++) for (let b = a + 1; b < ctx.terms.length; b++) {
      const f = line(few, [ctx.terms[a], ctx.terms[b]], y);
      if (!f) continue;
      const miss = off(f, few, y);
      if (pairs.length < 4 || miss < pairs[3].miss) { pairs.push({ cols: f.cols, miss }); pairs.sort((p, q) => p.miss - q.miss); pairs.length = Math.min(pairs.length, 4); }
    }
    for (const p of pairs) { attempt(p.cols, rows); if (best.right === rows.length) return best; }
    const picked = choose(rows, ctx.terms, y);
    for (let size = 1; size <= picked.length; size++) { attempt(picked.slice(0, size), rows); if (best.right === rows.length) return best; }
    attempt(ctx.plain, rows);
    for (const s of singles.slice(0, 6)) { for (const t of ctx.plain) if (t !== s.c) attempt([s.c, t], rows); if (best.right === rows.length) break; }
    if (best.kind === "formula") {  // drop any part that changes nothing, and try the finer ways of rounding
      for (let j = 0; j < best.cols.length; j++) if (best.slopes[j]) { const less = best.cols.filter((_, q) => q !== j && best.slopes[q]); const f = less.length && line(rows, less, y); if (f) tidy(f); }
      const f = { base: best.base, cols: best.cols, slopes: best.slopes };
      for (const how of hows) { const right = hit(f, how); if (right > best.right) best = { ...best, how, right }; }
    }
    return best;
  }

  const spread = (rows, y, cols, numeric) => {
    if (!rows.length) return 0;
    if (!numeric) { const c = new Map(); for (const r of rows) c.set(r[y], (c.get(r[y]) || 0) + 1); let g = rows.length; for (const n of c.values()) g -= (n * n) / rows.length; return g; }
    const f = line(rows, cols, y);
    return f ? off(f, rows, y) : off(line(rows, [], y), rows, y);
  };
  function cuts(rows, input) {
    if (input.kind === "choice") return [...new Set(rows.map((r) => r[input.i]))].map((v) => ({ input, is: v }));
    const all = [...new Set(rows.map((r) => r[input.i]))].sort((a, b) => a - b);
    if (all.length < 2) return [];
    const out = [];
    for (let q = 1; q < Math.min(all.length, 25); q++) { const at = Math.floor((q * all.length) / Math.min(all.length, 25)); if (at) out.push({ input, below: all[at] }); }
    return out;
  }
  const inside = (cut, r) => (cut.input.kind === "choice" ? r[cut.input.i] === cut.is : r[cut.input.i] < cut.below);
  const tried = (rows, cut, y, cols, numeric) => { const a = [], b = []; for (const r of rows) (inside(cut, r) ? a : b).push(r); return a.length < SMALL || b.length < SMALL ? Infinity : spread(a, y, cols, numeric) + spread(b, y, cols, numeric); };
  // A limit is most likely a round number: the roundest one that still falls in the gap seen in the rows.
  function round(low, high) {
    for (let e = 9; e >= -6; e--) for (const m of [5, 2.5, 2, 1]) { const unit = m * 10 ** e, v = clean(Math.ceil((low + unit * 1e-9) / unit) * unit); if (v > low && v <= high) return v; }
    return high;
  }

  function grow(rows, y, ctx, deep) {
    const leaf = answer(rows, y, ctx), exact = leaf.right / rows.length;
    if (exact === 1 || deep >= DEEP || rows.length < SMALL * 2) return { leaf, rows: rows.length };
    const some = rows.length > 400 ? shuffle(rows, 11).slice(0, 400) : rows, cols = ctx.step === null ? [] : choose(some, ctx.terms, y, 3), whole = spread(some, y, cols, ctx.numeric);
    const found = [];
    for (const input of ctx.splits) { let best = null, low = Infinity; for (const cut of cuts(some, input)) { const s = tried(some, cut, y, cols, ctx.numeric); if (s < low) { low = s; best = cut; } } if (best) found.push({ cut: best, low }); }
    found.sort((a, b) => a.low - b.low);
    let best = null, sharp = whole - 1e-9;
    for (const { cut } of found.slice(0, 4)) {
      let here = cut, s = Infinity;
      if (cut.input.kind === "number") {  // now the exact place, among every value that really occurs
        const all = [...new Set(rows.map((r) => r[cut.input.i]))].sort((a, b) => a - b), at = all.findIndex((v) => v >= cut.below), wide = Math.ceil(all.length / 20) + 1;
        let from = Math.max(1, at - wide), to = Math.min(all.length - 1, at + wide), mid = at;
        for (let turn = 0; turn < 5; turn++) {
          const gap = Math.max(1, Math.floor((to - from) / 16));
          for (let q = from; q <= to; q += gap) { const now = tried(rows, { input: cut.input, below: all[q] }, y, cols, ctx.numeric); if (now < s) { s = now; mid = q; } }
          if (gap === 1) break;
          from = Math.max(1, mid - gap); to = Math.min(all.length - 1, mid + gap);
        }
        here = { input: cut.input, below: round(all[mid - 1], all[mid]), last: all[mid - 1] };
      } else s = tried(rows, cut, y, cols, ctx.numeric);
      s /= rows.length;
      if (s < (best ? sharp : whole / some.length - 1e-12)) { sharp = s; best = here; }
    }
    // Nothing helps yet: split on a category anyway, its two parts may each follow a rule of their own.
    if (!best && exact < 0.9) best = ctx.splits.filter((s) => s.kind === "choice").flatMap((s) => cuts(rows, s)).find((c) => { const n = rows.filter((r) => inside(c, r)).length; return n >= SMALL && rows.length - n >= SMALL; }) || null;
    if (!best) return { leaf, rows: rows.length };
    const a = [], b = [];
    for (const r of rows) (inside(best, r) ? a : b).push(r);
    if (a.length < SMALL || b.length < SMALL) return { leaf, rows: rows.length };
    const left = grow(a, y, ctx, deep + 1), right = grow(b, y, ctx, deep + 1);
    const good = (n) => (n.leaf ? n.leaf.right : good(n.left) + good(n.right));
    return good(left) + good(right) > leaf.right ? { cut: best, left, right } : { leaf, rows: rows.length };
  }

  // Cells as values: numbers, day numbers for dates, and for an account the answer and date on its line before.
  function parse(data, target, built, options) {
    const { by = null, order = null } = options, width = data.columns.length, numeric = numericAnswer(data, target);
    const kinds = data.columns.map((_, i) => (built.dates.includes(i) ? "date" : data.rows.every((r) => table.number(r[i]) !== null) ? "number" : "text"));
    const rows = data.rows.map((r, n) => { const out = r.map((x, i) => (i === target && !numeric ? x : kinds[i] === "number" ? table.number(x) : kinds[i] === "date" ? day(x) : x)); out[width] = null; out[width + 1] = 0; out.line = n; return out; });
    if (by === null) return { rows, numeric, chains: null };
    const chains = new Map();
    for (const r of rows) (chains.get(data.rows[r.line][by]) || chains.set(data.rows[r.line][by], []).get(data.rows[r.line][by])).push(r);
    const when = (r) => (order === null ? r.line : day(data.rows[r.line][order]) ?? table.number(data.rows[r.line][order]) ?? r.line);
    for (const chain of chains.values()) {
      chain.sort((a, b) => when(a) - when(b) || a.line - b.line);
      chain.forEach((r, i) => { if (i) { r[width] = chain[i - 1][target]; r[width + 1] = order === null ? 0 : when(r) - when(chain[i - 1]); } });
    }
    return { rows, numeric, chains: [...chains.values()] };
  }
  const worked = (features, r, y) => { const out = features.map((f) => { const v = f.of(r); return typeof v === "number" && !Number.isFinite(v) ? 0 : v; }); out.push(r[y]); out.row = r; return out; };

  function learn(data, target, options = {}) {
    const built = build(data, target, options), { features } = built, { rows: parsed, numeric, chains } = parse(data, target, built, options), width = data.columns.length, y = features.length;
    const step = numeric ? 10 ** -places(data.rows.slice(0, 3000).map((r) => r[target].replace(/,/g, ""))) : null;
    // With accounts, whole accounts are kept aside, so the test has to carry the balance forward by itself.
    let held, taught, groups = null;
    if (chains) {
      groups = shuffle(chains.filter((c) => c.length > 1));
      const keep = Math.max(1, Math.floor(groups.length / 5));
      held = groups.slice(0, keep).flatMap((c) => c.slice(1)); taught = groups.slice(keep).flatMap((c) => c.slice(1)); groups = groups.slice(0, keep);
    } else { const all = shuffle(parsed), hold = Math.max(1, Math.floor(all.length / 5)); held = all.slice(0, hold); taught = all.slice(hold); }
    taught = shuffle(taught, 5).slice(0, MOST).map((r) => worked(features, r, target));
    const terms = features.filter((f) => f.kind === "number" && (!f.split || f.term || f.raw !== undefined || /^(days|previous)/.test(f.name))).map((f) => f.i);
    const ctx = { step, numeric, terms, plain: features.filter((f) => f.kind === "number" && f.raw !== undefined).map((f) => f.i), splits: features.filter((f) => f.split) };
    const tree = grow(taught, y, ctx, 0), model = { tree, features, step, target, numeric, inputs: built.inputs, columns: data.columns, options };
    const list = flat(tree).map((rule) => ({ ...rule, tested: 0, right: 0 }));
    const said = new Map();
    const check = (r) => {
      const at = worked(features, r, target), got = leafAt(model, at), rule = list.find((x) => x.when.every((c) => (c.no ? !inside(c.cut, at) : inside(c.cut, at))));
      rule.tested++;
      if (same(got, r[target], step)) rule.right++;
      said.set(r, got);
    };
    if (groups) for (const chain of groups) { let before = chain[0][target]; for (const r of chain.slice(1)) { const copy = [...r]; copy[width] = before; copy.line = r.line; check(copy); before = said.get(copy); said.set(r, said.get(copy)); said.delete(copy); } }
    else for (const r of held) check(r);
    const wrong = held.filter((r) => !same(said.get(r), r[target], step));
    const close = step === null ? held.length - wrong.length : held.filter((r) => Math.abs(said.get(r) - r[target]) <= step * 1.01).length;
    return { ...model, rules: list, held: held.length, matched: held.length - wrong.length, close, taught: taught.length, wrong: wrong.slice(0, 8).map((r) => ({ row: data.rows[r.line], said: said.get(r), line: r.line })), said: new Map([...said].map(([r, v]) => [r.line, v])), ignored: built.inputs.filter((c) => c.kind === "ignored").map((c) => c.name) };
  }
  const same = (a, b, step) => (step === null ? a === b : Math.abs(a - b) < step / 2);
  function leafAt(model, at) {
    let node = model.tree;
    while (node.cut) node = inside(node.cut, at) ? node.left : node.right;
    return node.leaf.kind === "value" ? node.leaf.value : rounded(value(node.leaf, at), node.leaf.how);
  }

  // Several answers at once. Each later answer may be built on the ones before it.
  function learnAll(data, targets, options = {}) {
    const models = targets.map((target, n) => learn(data, target, { ...options, skip: targets.slice(n + 1) }));
    const lines = [...models[models.length - 1].said.keys()].filter((l) => models.every((m) => m.said.has(l)));
    const both = models.length === 1 ? models[0].matched : lines.filter((l) => models.every((m) => same(m.said.get(l), m.numeric ? table.number(data.rows[l][m.target]) : data.rows[l][m.target], m.step))).length;
    return { models, held: models.length === 1 ? models[0].held : lines.length, matched: both };
  }

  const flat = (node, when = []) => (node.leaf ? [{ when, leaf: node.leaf, rows: node.rows }] : [...flat(node.left, [...when, { cut: node.cut }]), ...flat(node.right, [...when, { cut: node.cut, no: true }])]);
  // Several conditions on one quantity become one: at least 500 and below 2,000.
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
  // Every place where the behaviour changes on a column of the table, for writing tests right at the edge.
  function edgesOf(model) {
    const out = new Map();
    for (const { when } of flat(model.tree)) for (const { cut } of when) {
      const col = cut.input.raw;
      if (col === undefined || col >= model.columns.length) continue;
      const at = out.get(col) || new Set();
      if (cut.input.kind === "choice") at.add(cut.is); else { at.add(cut.below); if (cut.last !== undefined) at.add(cut.last); }
      out.set(col, at);
    }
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

  const HELPERS = {
    "parts(": ["def parts(text):", '    d = read_date(text)', '    return {"day": d.day, "month": d.month, "weekday": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][d.weekday()],', '            "end": "yes" if (d + timedelta(1)).month != d.month else "no", "year": 366 if calendar.isleap(d.year) else 365}'],
    "days(": ["def days(start, end):", "    return (read_date(end) - read_date(start)).days"],
    "read_date(": ["def read_date(text):", '    return datetime.strptime(text, "%d/%m/%Y" if "/" in text else "%Y-%m-%d").date()'],
    "share(": ["def share(a, b):", "    return a / b if b else 0"],
    "level(": ["def level(amount, rate, periods):", "    return amount * rate / (1 - (1 + rate) ** -periods) if rate else amount / periods"],
    "rounded(": ["def rounded(value, step, mode):", "    q = abs(value / step)", '    q = math.floor(q + 1e-7) if mode == "down" else math.ceil(q - 1e-7) if mode == "up" else math.floor(q + 0.5 + 1e-7)', "    return round(math.copysign(q * step, value), 8)"],
  };
  function python(models) {
    const all = [].concat(models.models || models), body = [], put = (v) => JSON.stringify(v);
    all.forEach((model, n) => {
      const name = all.length === 1 ? "old_system" : `answer_${n + 1}`, numberOf = (v) => (table.number(v) !== null ? String(table.number(v)) : put(v));
      const carried = model.features.some((f) => f.carried), before = model.options.by != null && model.options.order != null;
      body.push("", "", `def ${name}(row${carried ? ", previous" : ""}${before ? ", before=None" : ""}):`, `    """Gives ${model.columns[model.target].replace(/["\\]/g, "")}. Written by Shadow Twin from past inputs and outputs. Test it before you rely on it."""`);
      const walk = (node, pad) => {
        if (node.leaf) {
          const leaf = node.leaf;
          if (leaf.kind === "value") return body.push(`${pad}return ${model.numeric || table.number(leaf.value) !== null ? numberOf(leaf.value) : put(leaf.value)}`);
          const sum = [...leaf.cols.map((c, j) => (leaf.slopes[j] ? `${leaf.slopes[j]} * ${model.features[c].py}` : "")).filter(Boolean), ...(leaf.base ? [String(leaf.base)] : [])].join(" + ").replace(/\+ -/g, "- ") || "0";
          return body.push(`${pad}return rounded(${sum}, ${leaf.how.to}, ${put(leaf.how.mode)})`);
        }
        const { cut } = node;
        body.push(`${pad}if ${model.features[cut.input.i].py} ${cut.input.kind === "choice" ? `== ${put(cut.is)}` : `< ${cut.below}`}:`);
        walk(node.left, `${pad}    `);
        walk(node.right, pad);
      };
      walk(model.tree, "    ");
    });
    const text = body.join("\n"), need = new Set();
    const look = (code) => { for (const [call, lines] of Object.entries(HELPERS)) if (!need.has(call) && code.includes(call)) { need.add(call); look(lines.slice(1).join("\n")); } };
    look(text);
    const uses = [need.has("rounded(") && "import math", need.has("parts(") && "import calendar", need.has("read_date(") && "from datetime import datetime, timedelta"].filter(Boolean);
    const helpers = [...need].flatMap((call) => ["", "", ...HELPERS[call]]);
    return [...uses, ...helpers].join("\n").replace(/^\n+/, "") + text + "\n";
  }
  return { learn, learnAll, gather, edges: edgesOf, tests, python, inside, day };
})(typeof Table !== "undefined" ? Table : require("./table.js"));
if (typeof module !== "undefined") module.exports = Rules;
