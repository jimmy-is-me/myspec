// Native OOXML: ZIP store output, supports stored/deflated ZIP input; no network dependencies.
const enc = new TextEncoder(),
  dec = new TextDecoder("utf-8", { fatal: true });
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc(a) {
  let c = 0xffffffff;
  for (let b of a) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bytes(n) {
  return new Uint8Array(n);
}
function put(a, o, v, n = 4) {
  let d = new DataView(a.buffer);
  n === 2 ? d.setUint16(o, v, true) : d.setUint32(o, v, true);
}
function concat(a) {
  let out = bytes(a.reduce((n, x) => n + x.length, 0)),
    o = 0;
  for (let x of a) {
    out.set(x, o);
    o += x.length;
  }
  return out;
}
function zip(files) {
  let parts = [],
    central = [],
    offset = 0;
  for (let [name, text] of Object.entries(files)) {
    let fn = enc.encode(name),
      data = enc.encode(text),
      h = bytes(30),
      c = bytes(46),
      check = crc(data);
    put(h, 0, 0x04034b50);
    put(h, 4, 20, 2);
    put(h, 14, check);
    put(h, 18, data.length);
    put(h, 22, data.length);
    put(h, 26, fn.length, 2);
    put(c, 0, 0x02014b50);
    put(c, 4, 20, 2);
    put(c, 6, 20, 2);
    put(c, 16, check);
    put(c, 20, data.length);
    put(c, 24, data.length);
    put(c, 28, fn.length, 2);
    put(c, 42, offset);
    parts.push(h, fn, data);
    central.push(c, fn);
    offset += h.length + fn.length + data.length;
  }
  let cd = concat(central),
    end = bytes(22);
  put(end, 0, 0x06054b50);
  put(end, 8, Object.keys(files).length, 2);
  put(end, 10, Object.keys(files).length, 2);
  put(end, 12, cd.length);
  put(end, 16, offset);
  return concat([...parts, cd, end]);
}
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
  REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  PKG = "http://schemas.openxmlformats.org/package/2006/relationships";
const xmlhead = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xe = (v) =>
  String(v ?? "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const col = (n) => {
  let r = "";
  for (n++; n; n = Math.floor((n - 1) / 26))
    r = String.fromCharCode(65 + ((n - 1) % 26)) + r;
  return r;
};
const heads = [
    "紀錄ID",
    "物品名稱",
    "分類",
    "家庭成員",
    "品牌",
    "完整型號",
    "購買日期",
    "商品連結",
    "備註",
    "常用",
    "更新時間",
  ],
  detailHeads = ["紀錄ID", "規格名稱", "規格內容"];
function sheet(rows, widths) {
  return (
    xmlhead +
    `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => `<c r="${col(j)}${i + 1}" t="inlineStr" s="${i === 0 ? 1 : 0}"><is><t xml:space="preserve">${xe(v)}</t></is></c>`).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${col(rows[0].length - 1)}${rows.length}"/></worksheet>`
  );
}
function workbook(data) {
  const sheets = ["物品清單", "規格明細", "使用說明"];
  let rows = [
      heads,
      ...data.map((x) => [
        x.id,
        x.name,
        x.category,
        x.owner,
        x.brand,
        x.model,
        x.date,
        x.link,
        x.note,
        x.favorite ? "是" : "否",
        x.updated,
      ]),
    ],
    details = [
      detailHeads,
      ...data.flatMap((x) => x.fields.map((f) => [x.id, f.label, f.value])),
    ];
  return zip({
    "[Content_Types].xml":
      xmlhead +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels":
      xmlhead +
      `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml":
      xmlhead +
      `<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((v, i) => `<sheet name="${v}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":
      xmlhead +
      `<Relationships xmlns="${PKG}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId4" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml":
      xmlhead +
      `<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF000000"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE17C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    "xl/worksheets/sheet1.xml": sheet(
      rows,
      [38, 28, 23, 18, 20, 30, 16, 44, 48, 12, 28],
    ),
    "xl/worksheets/sheet2.xml": sheet(details, [38, 29, 60]),
    "xl/worksheets/sheet3.xml": sheet(
      [
        ["MySpec Studio", "使用說明"],
        ["物品清單", "一筆物品一列。紀錄 ID 必須唯一，可自訂新 ID。"],
        ["規格明細", "每項規格一列，以紀錄 ID 連接物品；新增物品後填相同 ID。"],
        ["日期", "請以 YYYY-MM-DD 或 Excel 日期欄位填寫。"],
        ["資料安全", "不使用公式；請以文字填寫規格與型號。"],
        ["匯入", "回到 MySpec Studio，選擇匯入並預覽。"],
      ],
      [25, 85],
    ),
  });
}
async function unzip(buffer) {
  const a = new Uint8Array(buffer),
    d = new DataView(buffer);
  let end = -1;
  for (let i = a.length - 22; i >= Math.max(0, a.length - 65557); i--)
    if (
      d.getUint32(i, true) === 0x06054b50 &&
      i + 22 + d.getUint16(i + 20, true) === a.length
    ) {
      end = i;
      break;
    }
  if (end < 0) throw Error("無法讀取 Excel ZIP 結構");
  const count = d.getUint16(end + 10, true);
  if (count > 1500 || d.getUint16(end + 4, true) || d.getUint16(end + 6, true))
    throw Error("不支援此 Excel 封裝");
  let off = d.getUint32(end + 16, true),
    total = 0,
    out = new Map();
  for (let i = 0; i < count; i++) {
    if (off + 46 > a.length || d.getUint32(off, true) !== 0x02014b50)
      throw Error("Excel 目錄損毀");
    let flag = d.getUint16(off + 8, true),
      method = d.getUint16(off + 10, true),
      check = d.getUint32(off + 16, true),
      size = d.getUint32(off + 20, true),
      plain = d.getUint32(off + 24, true),
      nl = d.getUint16(off + 28, true),
      extra = d.getUint16(off + 30, true),
      comment = d.getUint16(off + 32, true),
      local = d.getUint32(off + 42, true);
    if (off + 46 + nl + extra + comment > a.length)
      throw Error("Excel 目錄損毀");
    let name = dec.decode(a.subarray(off + 46, off + 46 + nl));
    off += 46 + nl + extra + comment;
    if (flag & 1) throw Error("不支援加密 Excel");
    total += plain;
    if (total > 40 * 1024 * 1024) throw Error("Excel 解壓縮後超過 40 MB 限制");
    if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
    if (local + 30 > a.length || d.getUint32(local, true) !== 0x04034b50)
      throw Error("Excel 檔案損毀");
    let start =
      local +
      30 +
      d.getUint16(local + 26, true) +
      d.getUint16(local + 28, true);
    if (start + size > a.length) throw Error("Excel 檔案損毀");
    let data = a.subarray(start, start + size);
    if (method === 8) {
      if (typeof DecompressionStream === "undefined")
        throw Error("此瀏覽器不支援解壓 Excel，請改用新版 Chrome 或 Edge");
      const reader = new Blob([data])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"))
        .getReader();
      let parts = [],
        length = 0;
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        length += r.value.length;
        if (length > plain || length > 40 * 1024 * 1024) {
          await reader.cancel();
          throw Error("Excel 解壓縮大小異常");
        }
        parts.push(r.value);
      }
      data = concat(parts);
    } else if (method !== 0) throw Error("不支援此 Excel 壓縮格式");
    if (data.length !== plain || crc(data) !== check)
      throw Error("Excel 檔案校驗失敗");
    if (out.has(name)) throw Error("Excel 內含重複檔案");
    out.set(name, dec.decode(data));
  }
  return out;
}
function parseXML(text) {
  if (!text || /<!DOCTYPE|<!ENTITY/i.test(text))
    throw Error("Excel XML 缺失或格式不安全");
  let doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length)
    throw Error("Excel XML 格式錯誤");
  return doc;
}
const tags = (root, name) => Array.from(root.getElementsByTagNameNS("*", name));
function getText(root) {
  return tags(root, "t")
    .map((n) => n.textContent)
    .join("");
}
function readRows(doc, shared) {
  const rows = [];
  for (const row of tags(doc, "row")) {
    let arr = [];
    for (const cell of tags(row, "c")) {
      const ref = cell.getAttribute("r") || "",
        match = /^([A-Z]{1,3})\d+$/.exec(ref);
      if (!match) continue;
      let pos = 0;
      for (let c of match[1]) pos = pos * 26 + c.charCodeAt(0) - 64;
      pos--;
      if (pos > 100) continue;
      if (tags(cell, "f").length)
        throw Error("Excel 含公式，請將公式轉成純文字或值後重新匯入");
      const typ = cell.getAttribute("t"),
        val = tags(cell, "v")[0]?.textContent ?? "";
      arr[pos] =
        typ === "inlineStr"
          ? getText(cell)
          : typ === "s"
            ? (shared[Number(val)] ?? "")
            : val;
    }
    if (arr.some((v) => String(v ?? "").trim())) rows.push(arr);
    if (rows.length > 1000001) throw Error("Excel 明細過多");
  }
  return rows;
}
function indexed(rows, required) {
  if (!rows.length) throw Error("Excel 工作表沒有欄位標題");
  let map = new Map(rows[0].map((x, i) => [String(x ?? "").trim(), i]));
  for (let h of required) if (!map.has(h)) throw Error("Excel 缺少欄位：" + h);
  return rows
    .slice(1)
    .map((r) =>
      Object.fromEntries([...map].map(([h, i]) => [h, String(r[i] ?? "")])),
    );
}
function dateValue(value, uses1904) {
  const input = value.trim();
  const parts =
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:T00:00:00(?:\.0+)?Z?)?$/.exec(input);
  if (parts) {
    const iso =
      parts[1] +
      "-" +
      parts[2].padStart(2, "0") +
      "-" +
      parts[3].padStart(2, "0");
    const date = new Date(iso + "T00:00:00Z");
    return Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === iso
      ? iso
      : "";
  }
  if (!/^\d+(?:\.\d+)?$/.test(input)) return "";
  const serial = Math.floor(Number(input));
  if (serial > 2958465 || (!uses1904 && (serial < 1 || serial === 60)))
    return "";
  // Excel's 1900 date system includes a fictitious leap day at serial 60.
  const epoch = uses1904
    ? Date.UTC(1904, 0, 1)
    : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
  const date = new Date(epoch + serial * 86400000);
  if (date.getUTCFullYear() > 9999) return "";
  return date.toISOString().slice(0, 10);
}
async function readWorkbook(buffer) {
  const z = await unzip(buffer),
    book = parseXML(z.get("xl/workbook.xml")),
    rels = parseXML(z.get("xl/_rels/workbook.xml.rels")),
    paths = new Map(
      tags(rels, "Relationship").map((r) => [
        r.getAttribute("Id"),
        r.getAttribute("Target"),
      ]),
    ),
    shared = z.has("xl/sharedStrings.xml")
      ? tags(parseXML(z.get("xl/sharedStrings.xml")), "si").map(getText)
      : [];
  function rows(name) {
    const sh = tags(book, "sheet").find((x) => x.getAttribute("name") === name);
    if (!sh) throw Error("Excel 缺少工作表：" + name);
    let t = paths.get(sh.getAttributeNS(REL, "id") || sh.getAttribute("r:id"));
    if (!t || t.includes("..") || t.includes(":"))
      throw Error("Excel 工作表路徑不支援");
    return readRows(
      parseXML(z.get(t.startsWith("/") ? t.slice(1) : "xl/" + t)),
      shared,
    );
  }
  const uses1904 = ["1", "true"].includes(
    tags(book, "workbookPr")[0]?.getAttribute("date1904"),
  );
  let map = new Map(),
    data = indexed(rows("物品清單"), heads).map((r) => {
      if (!r["紀錄ID"].trim()) throw Error("每筆物品需要唯一紀錄 ID");
      const date = dateValue(r["購買日期"], uses1904);
      if (r["購買日期"] && !date)
        throw Error("購買日期請以文字 YYYY-MM-DD 填寫，或使用 Excel 日期欄位");
      let x = {
        id: r["紀錄ID"].trim(),
        name: r["物品名稱"],
        category: r["分類"],
        owner: r["家庭成員"],
        brand: r["品牌"],
        model: r["完整型號"],
        date,
        link: r["商品連結"],
        note: r["備註"],
        favorite: r["常用"] === "是",
        updated: r["更新時間"],
        fields: [],
      };
      if (map.has(x.id)) throw Error("Excel 含重複紀錄 ID：" + x.id);
      map.set(x.id, x);
      return x;
    });
  for (let r of indexed(rows("規格明細"), detailHeads)) {
    let id = r["紀錄ID"].trim(),
      x = map.get(id);
    if (!x) throw Error("規格明細找不到對應物品 ID：" + id);
    if (!r["規格名稱"].trim() || !r["規格內容"].trim())
      throw Error("規格明細的名稱與內容不可空白");
    if (x.fields.length >= 100) throw Error("單筆物品規格超過 100 個");
    x.fields.push({ label: r["規格名稱"], value: r["規格內容"] });
  }
  return data;
}

export { workbook, readWorkbook };
