// The mark that moves. The circles sit on top of each other as far as the two programs agree, and drift apart when they do not.
const Mark = (() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function on(svg) {
    const left = svg.querySelectorAll(".cl"), right = svg.querySelectorAll(".cr");
    let now = Number(svg.dataset.apart || 14), run = 0;
    const put = (d) => { now = d; left.forEach((c) => c.setAttribute("cx", 50 - d)); right.forEach((c) => c.setAttribute("cx", 50 + d)); };
    put(now);
    return { to(d, ms = 1100) {
      const from = now, began = performance.now(), mine = ++run;
      if (still) return put(d);
      const step = (at) => { if (mine !== run) return; const x = Math.min(1, (at - began) / ms), e = 1 - (1 - x) ** 4; put(from + (d - from) * e); if (x < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    } };
  }
  return { on };
})();
