const NAMES = JSON.parse($("works").dataset.names);
async function draw() {
  let works = [];
  try { works = (await Keep.all()).sort((a, b) => b.at - a.at); } catch { $("none").textContent = t("This browser does not let pages keep anything.", "لا يسمح هذا المتصفح للصفحات بالحفظ."); }
  $("none").hidden = works.length > 0;
  $("some").hidden = !works.length;
  $("works").replaceChildren(...works.map((w) => {
    const li = make("li"), h = make("h3"), a = make("a", w.title || NAMES[w.tool]), row = make("p", "", "acts"), drop = make("button", t("Delete", "احذف"), "line small");
    a.href = `${base}/${w.tool}#kept=${w.id}`;
    drop.type = "button";
    drop.setAttribute("aria-label", `${t("Delete", "احذف")}: ${w.title || NAMES[w.tool]}`);
    drop.onclick = async () => { await Keep.drop(w.id); toast(t("Deleted", "تم الحذف")); draw(); };
    h.append(a); row.append(drop);
    const side = make("div"); side.append(h, make("p", `${NAMES[w.tool]}${t(", ", "، ")}${new Date(w.at).toLocaleString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { dateStyle: "long", timeStyle: "short" })}`, "quiet")); li.append(side, row);
    return li;
  }));
}
$("all").onclick = async () => { await Keep.clear(); toast(t("Everything is deleted", "حُذف كل شيء")); draw(); };
$("out").onclick = async () => save("shadow-twin-work.json", "application/json", JSON.stringify((await Keep.all()).map(({ id, ...w }) => w)));
$("in").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const works = JSON.parse(await file.text()), fine = Array.isArray(works) ? works.filter((w) => w && NAMES[w.tool] && typeof w.at === "number" && w.fields && typeof w.fields === "object") : [];
    if (!fine.length) throw new Error();
    for (const w of fine.slice(0, 200)) await Keep.add({ tool: w.tool, title: String(w.title || "").slice(0, 120), at: w.at, fields: w.fields });
    toast(t(`${fine.length} brought in`, `أُضيف ${fine.length}`));
    draw();
  } catch { toast(t("That file is not a copy from this page.", "هذا الملف ليس نسخة من هذه الصفحة.")); }
};
draw();
