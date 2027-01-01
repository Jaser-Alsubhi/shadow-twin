// Small things several pages share.
const ar = document.documentElement.lang === "ar", base = ar ? "/ar" : "";
const $ = (id) => document.getElementById(id), t = (en, arabic) => (ar ? arabic : en);
function make(tag, text, cls) { const node = document.createElement(tag); if (text !== undefined && text !== "") node.textContent = text; if (cls) node.className = cls; return node; }
const sar = (halalas) => `${(halalas / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${t("SAR", "ريال")}`;
const num = (n) => Number(n).toLocaleString("en-GB", { maximumFractionDigits: 6 });
const pct = (x) => (x === 1 ? "100%" : `${(Math.floor(x * 10000) / 100).toFixed(2)}%`);
const percentOf = (ok, all) => (all ? pct(ok / all) : "0%");
async function ask(path, body) {
  const send = () => fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let reply;
  try { reply = await send(); for (let n = 0; n < 3 && reply.status >= 502; n++) { await new Promise((go) => setTimeout(go, 4000)); reply = await send(); } } catch { throw new Error(t("No connection. Check the internet and try again.", "لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.")); }
  if (reply.status === 429) throw new Error(t("That was a lot at once. Wait a minute.", "طلبات كثيرة دفعة واحدة. انتظر دقيقة."));
  if (reply.status === 422) throw new Error(t("One of the numbers does not fit. Check the form.", "أحد الأرقام غير مناسب. راجع الخانات."));
  if (!reply.ok) throw new Error(t("Something went wrong on our side. Try again.", "حدث خطأ لدينا. حاول مرة أخرى."));
  return reply.json();
}
function busy(button, yes, label) { button.disabled = yes; if (yes) { button.dataset.label = button.textContent; if (label) button.textContent = label; } else if (button.dataset.label) button.textContent = button.dataset.label; }
function toast(text) { document.querySelector(".toast")?.remove(); const box = make("div", text, "toast appear"); box.setAttribute("role", "status"); document.body.append(box); setTimeout(() => box.remove(), 2600); }
function save(name, type, text) { const link = make("a"); link.href = URL.createObjectURL(new Blob([type.includes("csv") ? "\ufeff" : "", text], { type })); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 4000); }
async function copy(text) { try { await navigator.clipboard.writeText(text); toast(t("Copied", "تم النسخ")); } catch { toast(t("Select the text and copy it", "حدد النص وانسخه")); } }
const today = () => new Date().toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
function grid(head, rows) { const box = make("div", "", "scroll"), table = make("table"), top = make("thead"), line = make("tr"), body = make("tbody"); box.tabIndex = 0; line.append(...head.map((h) => { const th = make("th", h); th.scope = "col"; return th; })); top.append(line); body.append(...rows.map((r) => { const tr = make("tr"); tr.append(...r.map((c) => { const td = make("td"); td.append(c instanceof Node ? c : String(c)); td.dir = "auto"; return td; })); return tr; })); table.append(top, body); box.append(table); return box; }
function reveal(node) { node.hidden = false; node.classList.add("appear"); node.focus({ preventScroll: true }); node.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
const parcelText = (p) => t(`${num(p.weight_g)} g, zone ${p.zone}, worth ${num(p.value / 100)} SAR, day ${p.day}${p.fragile ? ", fragile" : ""}${p.member ? ", member" : ""}`, `${num(p.weight_g)} غ، منطقة ${p.zone}، بقيمة ${num(p.value / 100)} ريال، يوم ${p.day}${p.fragile ? "، قابل للكسر" : ""}${p.member ? "، عضو" : ""}`);
const answerText = ([status, price]) => (status === "OK" ? sar(price) : { REJECT: t("Rejected", "مرفوض"), MANUAL: t("By hand", "يدوي") }[status] || status);
