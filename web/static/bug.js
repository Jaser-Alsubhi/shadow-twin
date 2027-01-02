$("f").onsubmit = async (event) => {
  event.preventDefault();
  const bug = new FormData($("f")).get("bug");
  busy($("go"), true, t("Sending traffic", "نرسل الطلبات"));
  $("say").textContent = "";
  try {
    const r = await ask(`/api/rollout?bug=${bug}`, {}), back = r.outcome === "rolled_back", last = r.stages[r.stages.length - 1], e = r.edges;
    const caught = back || (e && bug && e.wrong > e.known);
    $("answer").textContent = !bug ? (back ? t("Sent back", "أُعيد") : t("It got through the traffic", "عبر الطلبات العادية")) : back ? t("Caught, and sent back", "انكشف وأُعيد") : caught ? t("Traffic missed it. The edges did not.", "فات الطلبات العادية، وكشفته الحواف.") : t("It got past us", "لقد مرّ دون أن نكشفه");
    $("story").textContent = back ? t(`At ${last.share * 100}% of traffic, ${last.mismatches} of ${last.requests} answers were wrong. Every request went back to the old program.`, `عند ${last.share * 100}% من الطلبات كانت ${last.mismatches} من ${last.requests} إجابة خاطئة. عادت كل الطلبات إلى البرنامج القديم.`)
      : t(`All four stages passed. Then we tried ${e ? e.tried : 0} parcels on the edges of the rules, and ${e ? e.wrong : 0} came out wrong${e && e.known ? `. The rebuild's own missing rule explains ${e.known} of them` : ""}. It would not be allowed to take over.`, `مرت المراحل الأربع كلها. ثم جربنا ${e ? e.tried : 0} طرداً على حواف القواعد فأخطأ ${e ? e.wrong : 0}${e && e.known ? `، منها ${e.known} بسبب القاعدة المفقودة أصلاً` : ""}. فلا يُسمح له بأن يتولى العمل.`);
    $("stages").replaceChildren(...r.stages.map((s) => { const row = make("div", "", "block"), bar = make("div", "", `meter${s.passed ? "" : " bad"}`), fill = make("i"); row.append(make("p", t(`${s.share * 100}% of traffic: ${s.mismatches} of ${s.requests} wrong`, `${s.share * 100}% من الطلبات: أخطأ ${s.mismatches} من ${s.requests}`)), bar); bar.append(fill); requestAnimationFrame(() => { fill.style.width = `${Math.max(2, s.share * 100)}%`; }); return row; }));
    $("log").textContent = r.audit.join("\n") + (e ? `\nedges: ${e.tried} parcels tried, ${e.wrong} wrong${e.example ? `, for example ${JSON.stringify(e.example)}` : ""}` : "");
    reveal($("out"));
  } catch (error) { $("say").textContent = error.message; }
  busy($("go"), false);
};
