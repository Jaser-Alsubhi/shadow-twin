// Finds the written answer that a question is closest to. Rare words weigh more, and a weak match is not an answer.
const Ask = (() => {
  const EMPTY = new Set("a an the is are am was it its i you we he she they my your our me us do does did can could would should will to of in on at for with and or if be been this that there here so just please tell about what how why which who when where any some than then as by from not no have has had get got give make need want like على من في إلى عن ما هل كيف لماذا هذا هذه أو و أن لا كم أي هو هي لي أنا نحن مع إن كان يكون هناك لدي أريد ممكن شو وش ايش".split(" "));
  const plain = (w) => w.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة$/, "ه").replace(/ى$/, "ي");
  const QUIET = new Set([...EMPTY].map(plain));
  const stem = (w) => (/[\u0600-\u06ff]/.test(w) ? (w.length > 4 ? w.replace(/^(وال|بال|لل|ال)/, "") : w).replace(/(ها|هم|نا|كم|ات|ون|ين|ي|ه|ك)$/, (e, _, i) => (i >= 3 ? "" : e)) : w.replace(/(ations?|ing|ness|ies|ied|ed|es|s|e|y)$/, (e, _, i) => (i >= 3 ? "" : e)));
  const words = (text) => [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(plain).filter((w) => !QUIET.has(w)).map(stem))];
  const ABOUT = new Set(["what", "whats", "s", "this", "thing", "shadow", "twin", "site", "website", "shadowtwin", "شادو", "توين", "موقع", "مشروع", "project"].map(plain).map(stem));
  const near = (a, b) => { if (a === b) return 1; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return 0; let i = 0, j = 0, miss = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++miss > 1) return 0; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } } return 0.8; };
  function find(question, list) {
    const asked = words(question), bags = list.map((x) => ({ q: words(x.q), k: words(x.k) })), often = new Map();
    for (const b of bags) for (const w of new Set([...b.q, ...b.k])) often.set(w, (often.get(w) || 0) + 1);
    if (!asked.length || asked.every((w) => ABOUT.has(w))) return [{ i: 0, score: 1, share: 1 }];
    return bags.map((b, i) => {
      let score = 0, hits = 0;
      for (const w of asked) { let best = 0; for (const [set, worth] of [[b.q, 1.3], [b.k, 1]]) for (const have of set) { const n = near(w, have); if (n) best = Math.max(best, n * worth * Math.log(1 + list.length / often.get(have))); } if (best) hits++; score += best; }
      return { i, score, share: hits / asked.length };
    }).filter((x) => x.score > 1.2 && (x.share >= 0.34 || x.score > 4)).sort((a, b) => b.score - a.score || b.share - a.share);
  }
  return { find, words };
})();
if (typeof module !== "undefined") module.exports = Ask;
