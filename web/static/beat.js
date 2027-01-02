const narrow = (...a) => { const box = grid(...a); for (const td of box.querySelectorAll("td:first-child")) td.className = "wide"; return box; };
let list = [], at = 0, known = [], score = [0, 0], open = false, turn = 0;
const fine = (p) => p.old[0] === "OK" && p.weight_g > 0;
const fill = async () => { while (list.length - at < 4) list.push(...(await ask("/api/examples")).filter(fine)); };
const study = () => $("known").replaceChildren(narrow([t("Parcel", "الطرد"), t("Price", "السعر")], known.map((p) => [parcelText(p), sar(p.old[1])])));
async function round() {
  try { await fill(); } catch (error) { $("say").textContent = error.message; return; }
  open = true; turn++;
  $("round").textContent = t(`Round ${turn}`, `الجولة ${turn}`);
  $("puzzle").textContent = parcelText(list[at]);
  $("guess").value = ""; $("say").textContent = ""; $("next").hidden = true; $("f").hidden = false;
}
$("f").onsubmit = (event) => {
  event.preventDefault();
  if (!open || $("guess").value === "") return $("guess").focus();
  const p = list[at++], real = p.old[1], mine = Math.round(Number($("guess").value) * 100), its = p.twin[1], a = Math.abs(mine - real), b = Math.abs(its - real);
  open = false;
  if (a <= b) score[0] += a === 0 ? 2 : 1;
  if (b <= a) score[1] += b === 0 ? 2 : 1;
  $("you").textContent = score[0]; $("it").textContent = score[1];
  $("say").textContent = `${t(`It was ${sar(real)}.`, `كان السعر ${sar(real)}.`)} ${a === 0 ? t("Exactly right.", "تخمينك مطابق.") : t(`You were ${sar(a)} away.`, `ابتعدت ${sar(a)}.`)} ${b === 0 ? t("The rebuilt program had it exactly.", "أصاب البرنامج الجديد تماماً.") : t(`The rebuilt program was ${sar(b)} away.`, `ابتعد البرنامج الجديد ${sar(b)}.`)}`;
  known.unshift(p); study();
  $("f").hidden = true; $("next").hidden = false; $("next").focus();
};
$("next").onclick = () => round().then(() => $("guess").focus());
$("more").onclick = async () => { try { await fill(); known.unshift(list.splice(at + 1, 1)[0], list.splice(at + 1, 1)[0]); study(); } catch (error) { toast(error.message); } };
(async () => { try { await fill(); known = list.splice(0, 5); study(); await round(); } catch (error) { $("say").textContent = error.message; } })();
