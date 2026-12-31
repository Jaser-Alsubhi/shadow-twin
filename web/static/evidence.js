// The evidence sections of the home page. Every number comes from /api/assessment.
const sar = halalas => "SAR " + (halalas / 100).toFixed(2);
const percentage = (v, places = 2) => (v * 100).toFixed(places) + "%";
const label = run => (run.program ? "Program " + run.program : "Sealed program") + ", run " + run.run;

function grid(headings, rows) {
  const table = element("table");
  const line = (cells, tag) => {
    const tr = element("tr");
    cells.forEach(c => tr.append(element(tag, c)));
    table.append(tr);
  };
  line(headings, "th");
  rows.forEach(r => line(r, "td"));
  return table;
}

get("/api/assessment").then(a => {
  $("decision").textContent = a.verdict;
  $("risk").textContent = a.risk;
  $("money").textContent = sar(a.random.money.undercharged);
  $("evidence-line").textContent =
    `${percentage(a.random.rate)} right on random parcels, ${percentage(a.edges.rate)} on ${a.edges.total.toLocaleString("en-GB")} parcels aimed at its thresholds. ` +
    `It says "not sure" on ${a.unsure.flagged} of ${a.unsure.of.toLocaleString("en-GB")} fresh parcels, which covered ${a.unsure.caught} of its ${a.unsure.mismatches} mistakes there.`;
  const answer = v => v[0] === "OK" ? sar(v[1]) : v[0];
  $("failures").replaceChildren(a.failures.length ? grid(
    ["Weight", "Zone", "Value", "Day", "Old", "Twin", "Rules"],
    a.failures.map(f => [f.weight_g + " g", f.zone, sar(f.value), f.day, answer(f.old), answer(f.twin), f.rules.join(", ")])
  ) : element("p", "No mismatches found."));
  $("proof").replaceChildren(grid(["Rule", "Example parcel", "Both answered"],
    a.rules.flatMap(r => r.examples.slice(0, 2).map(e => [r.number,
      `${e.weight_g} g, zone ${e.zone}, ${sar(e.value)}, day ${e.day}${e.fragile ? ", fragile" : ""}${e.member ? ", member" : ""}`,
      answer(e.answer)]))));
  $("ranking").replaceChildren(grid(["Run", "Risk", "AI agent", "No AI", "At thresholds", "Minutes"],
    [...a.runs].sort((x, y) => y.risk - x.risk).map(r => [label(r), r.risk, percentage(r.agent),
      percentage(r.baseline, 1), percentage(r.edges), r.minutes])));
  const pick = $("run-pick");
  a.runs.forEach((r, i) => { const o = element("option", label(r)); o.value = i; pick.append(o); });
  const draw = () => $("rounds").replaceChildren(...a.runs[pick.value].history.map((v, i) => {
    const column = element("div"), bar = element("i");
    bar.style.height = Math.max(2, v * 90) + "px";
    column.append(element("span", percentage(v, 1)), bar, element("span", "Round " + (i + 1)));
    return column;
  }));
  pick.onchange = draw;
  if (a.runs.length) draw();
}).catch(() => $("decision").textContent = "Unavailable");

get("/api/extra").then(x => $("extra").replaceChildren(grid(["Program", "Matched on unseen inputs"],
  [["Days between two dates", x.daysdiff], ["Day of the week", x.weekday], ["Loyalty pricing with memory", x.loyalty]]
    .map(([name, v]) => [name, v === null ? "Not run yet" : percentage(v)])))).catch(() => {});

// Beat the AI
let parcel, played = 0, won = 0, lost = 0;
const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function deal() {
  parcel = {weight_g: between(1, 20000), zone: between(1, 4), value: between(0, 2000) * 100,
    day: between(1, 7), fragile: Math.random() < 0.5, member: Math.random() < 0.5};
  $("puzzle").textContent = `${parcel.weight_g} g, zone ${parcel.zone}, declared ${sar(parcel.value)}, day ${parcel.day}, ` +
    `${parcel.fragile ? "fragile" : "not fragile"}, ${parcel.member ? "member" : "not a member"}.`;
  $("play-result").textContent = $("guess").value = "";
  $("answer").disabled = false;
}
$("answer").onclick = async () => {
  if ($("guess").value === "") return;
  $("answer").disabled = true;
  try {
    const r = await get("/api/price", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(parcel)});
    const mine = Math.abs(Math.round(+$("guess").value * 100) - r.legacy.price);
    const theirs = Math.abs(r.twin.price - r.legacy.price);
    played++;
    if (mine < theirs) won++; else if (theirs < mine) lost++;
    $("play-result").textContent = `Old program: ${money(r.legacy)}. Twin: ${money(r.twin)}. You were ${sar(mine)} away.`;
    $("score").textContent = `${played} played. You ${won}, twin ${lost}, draws ${played - won - lost}.`;
  } catch (e) {
    $("play-result").textContent = e.message;
    $("answer").disabled = false;
  }
};
$("next").onclick = deal;
deal();

function saving() {
  const n = id => Math.max(0, +$(id).value || 0);
  const weeks = n("s-programs") * (n("s-weeks") - n("s-ai"));
  $("saving").textContent = weeks >= 0
    ? `${weeks} engineer weeks, about SAR ${(weeks * n("s-cost")).toLocaleString("en-GB")}.`
    : `This method would cost ${-weeks} more engineer weeks.`;
}
["s-programs", "s-weeks", "s-ai", "s-cost"].forEach(id => $(id).oninput = saving);
saving();
