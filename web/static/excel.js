// Reads the first sheet of an .xlsx file into a table, in the browser. Nothing is uploaded.
const Excel = (() => {
  const MOST = 60e6;
  // The files inside the zip, each unpacked only when it is asked for.
  function unzip(data) {
    const v = new DataView(data), text = new TextDecoder();
    let end = data.byteLength - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("not a zip");
    const files = new Map();
    let at = v.getUint32(end + 16, true);
    for (let n = v.getUint16(end + 10, true); n > 0; n--) {
      const method = v.getUint16(at + 10, true), packed = v.getUint32(at + 20, true), size = v.getUint32(at + 24, true), name = v.getUint16(at + 28, true), head = v.getUint32(at + 42, true);
      const start = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true);
      files.set(text.decode(new Uint8Array(data, at + 46, name)), async () => {
        if (size > MOST) throw new Error("too big");
        const body = new Blob([new Uint8Array(data, start, packed)]);
        return method === 0 ? body.text() : new Response(body.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
      });
      at += 46 + name + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return files;
  }
  const column = (ref) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const date = (serial) => new Date(Math.round((serial - 25569) * 864e5)).toISOString().slice(0, 10);

  async function read(file) {
    const files = unzip(await file.arrayBuffer()), parser = new DOMParser();
    const xml = async (name) => (files.has(name) ? parser.parseFromString(await files.get(name)(), "application/xml") : null);
    const all = (node, tag) => (node ? [...node.getElementsByTagName(tag)] : []);
    const shared = all(await xml("xl/sharedStrings.xml"), "si").map((si) => all(si, "t").map((t) => t.textContent).join(""));
    // Which cell styles show a number as a date.
    const styles = await xml("xl/styles.xml");
    const custom = new Set(all(styles, "numFmt").filter((f) => /[dy]/i.test(f.getAttribute("formatCode").replace(/"[^"]*"|\[[^\]]*\]/g, ""))).map((f) => +f.getAttribute("numFmtId")));
    const xfs = all(styles, "cellXfs")[0], dated = all(xfs, "xf").map((x) => { const id = +x.getAttribute("numFmtId"); return (id >= 14 && id <= 17) || id === 22 || custom.has(id); });
    // The first sheet in the order the workbook shows them.
    const book = await xml("xl/workbook.xml"), links = await xml("xl/_rels/workbook.xml.rels");
    const first = all(book, "sheet")[0]?.getAttribute("r:id"), target = all(links, "Relationship").find((r) => r.getAttribute("Id") === first)?.getAttribute("Target");
    const sheet = await xml(target ? (target.startsWith("/") ? target.slice(1) : `xl/${target}`) : "xl/worksheets/sheet1.xml");
    const rows = all(sheet, "row").slice(0, 20002).map((row) => {
      const out = [];
      for (const c of all(row, "c")) {
        const type = c.getAttribute("t"), v = all(c, "v")[0]?.textContent ?? "", ref = c.getAttribute("r");
        let cell = type === "s" ? shared[+v] ?? "" : type === "inlineStr" ? all(c, "t").map((t) => t.textContent).join("") : type === "b" ? (v === "1" ? "yes" : "no") : v;
        if ((!type || type === "n") && v !== "") cell = dated[+c.getAttribute("s")] ? date(+v) : String(Number(Number(v).toPrecision(15)));
        out[ref ? column(ref) : out.length] = cell;
      }
      return Array.from(out, (x) => x ?? "");
    }).filter((r) => r.some((x) => x !== ""));
    const width = Math.max(0, ...rows.map((r) => r.length));
    return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
  }
  return { read };
})();
