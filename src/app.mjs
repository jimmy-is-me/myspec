import { templates } from "./templates.mjs";
import { guideFields } from "./guide-fields.mjs";
import { workbook, readWorkbook } from "./workbook.mjs";

const $ = (id) => document.getElementById(id);
const key = "wumetax.myspec.v1";
const chooseCategory = (value) =>
  Object.hasOwn(templates, value) ? value : "";
const params = new URLSearchParams(location.search);
const preset = chooseCategory(params.get("template"));
const uid = () =>
  crypto.randomUUID?.() ??
  "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const now = () => new Date().toISOString();
const str = (value, max = 4000) => String(value ?? "").slice(0, max);
const esc = (value) =>
  str(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const other = "其他／自訂";
let items = [];
let snapshot;
let editing;
let pending;
let importRequest = 0;
let toastTimer;

function safeURL(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function normalize(record) {
  if (!record || typeof record !== "object" || !str(record.name).trim()) {
    throw Error("物品名稱不可空白");
  }
  if (Array.isArray(record.fields) && record.fields.length > 100) {
    throw Error("單筆物品最多可記錄 100 個規格欄位");
  }
  return {
    id: str(record.id, 120) || uid(),
    name: str(record.name, 160).trim(),
    category: str(record.category, 100) || other,
    owner: str(record.owner, 100).trim(),
    brand: str(record.brand, 120),
    model: str(record.model, 160),
    date: /^\d{4}-\d{2}-\d{2}$/.test(record.date) ? record.date : "",
    link: safeURL(record.link),
    note: str(record.note),
    favorite: [true, "是", 1].includes(record.favorite),
    updated: str(record.updated, 60) || now(),
    fields: Array.isArray(record.fields)
      ? record.fields
          .map((field) => ({
            label: str(field?.label, 100).trim(),
            value: str(field?.value, 1000).trim(),
          }))
          .filter((field) => field.label && field.value)
      : [],
  };
}

function validateList(records) {
  if (!Array.isArray(records) || records.length > 10000) {
    throw Error("備份格式錯誤，或超過 10,000 筆限制");
  }
  const clean = records.map(normalize);
  if (new Set(clean.map((record) => record.id)).size !== clean.length) {
    throw Error("備份含有重複紀錄 ID");
  }
  return clean;
}

function load() {
  try {
    const stored = localStorage.getItem(key);
    items = validateList(JSON.parse(stored ?? "[]"));
    snapshot = stored;
    $("storageStatus").textContent =
      "資料保存在這個瀏覽器。換手機或清除網站資料前，請先備份。";
  } catch {
    snapshot = undefined;
    $("storageStatus").textContent =
      "無法讀取瀏覽器中的資料。請先保留原始資料，並確認瀏覽器的儲存設定。";
  }
}

function save(next, allowRestore = false) {
  try {
    const current = localStorage.getItem(key);
    if (snapshot !== undefined && current !== snapshot) {
      load();
      render();
      throw Error("另一個分頁已更新資料。請確認最新內容後再操作。");
    }
    if (snapshot === undefined && current !== null && !allowRestore) {
      throw Error("既有資料無法讀取。可透過備份工具明確選擇取代並還原。");
    }
    const clean = validateList(next);
    const serialized = JSON.stringify(clean);
    localStorage.setItem(key, serialized);
    snapshot = serialized;
    items = clean;
    $("storageStatus").textContent =
      "資料保存在這個瀏覽器。換手機或清除網站資料前，請先備份。";
    render();
  } catch (error) {
    if (["QuotaExceededError", "SecurityError"].includes(error.name)) {
      throw Error(
        "無法儲存。請確認瀏覽器允許本機儲存，或先匯出備份以保留資料。",
      );
    }
    throw error;
  }
}

function notify(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    $("toast").hidden = true;
  }, 6500);
}

function distinct(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "zh-Hant"),
  );
}

function setOptions(select, values, first = "") {
  const previous = select.value;
  select.replaceChildren(
    ...(first ? [new Option(first, "")] : []),
    ...values.map((value) => new Option(value, value)),
  );
  if ([...select.options].some((option) => option.value === previous))
    select.value = previous;
}

function recordCard(record) {
  const {
    id,
    category,
    name,
    brand,
    model,
    owner,
    fields,
    date,
    note,
    favorite,
    link,
  } = record;
  const button = (action, label, attrs = "") =>
    `<button type="button" class="btn small" data-act="${action}" data-id="${esc(id)}" ${attrs}>${label}</button>`;
  return `<article class="card">
    <div class="cardhead"><div><span class="tag">${esc(category)}</span><h3>${esc(name)}</h3>
      <p class="meta">${esc([brand, model, owner].filter(Boolean).join(" · "))}</p></div>
      ${button("fav", favorite ? "★ 已收藏" : "☆ 收藏", `aria-pressed="${favorite}"`)}
    </div>
    ${
      fields.length
        ? `<dl class="specs">${fields
            .map(
              ({ label, value }) =>
                `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`,
            )
            .join("")}</dl>`
        : ""
    }
    ${date ? `<p class="notice">購買日期 ${esc(date)}</p>` : ""}
    ${note ? `<p class="note">${esc(note)}</p>` : ""}
    <div class="cardfooter">${button("edit", "編輯")}${button("copy", "複製規格")}${button("duplicate", "建立副本")}
      ${link ? `<a class="btn small" href="${esc(link)}" target="_blank" rel="noopener noreferrer">商品連結</a>` : ""}
      ${button("delete", "刪除")}</div></article>`;
}

function render() {
  const categories = distinct([
    ...Object.keys(templates),
    ...items.map((item) => item.category),
  ]);
  const owners = distinct(items.map((item) => item.owner));
  setOptions($("categoryFilter"), categories, "所有分類");
  setOptions($("ownerFilter"), owners, "所有成員");
  $("ownerList").replaceChildren(
    ...owners.map((owner) => new Option(owner, owner)),
  );
  const terms = $("search")
    .value.normalize("NFKC")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const category = $("categoryFilter").value;
  const owner = $("ownerFilter").value;
  const sort = $("sort").value;
  const starred = $("starFilter").checked;
  const shown = items.filter((item) => {
    if (
      (starred && !item.favorite) ||
      (category && category !== item.category) ||
      (owner && owner !== item.owner)
    )
      return false;
    const words = [
      item.name,
      item.brand,
      item.model,
      item.category,
      item.owner,
      item.note,
      ...item.fields.flatMap((field) => [field.label, field.value]),
    ]
      .join(" ")
      .normalize("NFKC")
      .toLowerCase();
    return terms.every((term) => words.includes(term));
  });
  shown.sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name, "zh-Hant");
    if (sort === "favorite" && a.favorite !== b.favorite)
      return Number(b.favorite) - Number(a.favorite);
    return b.updated.localeCompare(a.updated);
  });
  $("count").textContent = `顯示 ${shown.length} / ${items.length} 筆`;
  $("removeDemo").hidden = !items.some((item) => demoIds.has(item.id));
  $("demo").hidden = !$("removeDemo").hidden;
  $("cards").innerHTML = shown.length
    ? shown.map(recordCard).join("")
    : `<div class="empty">
    <h3>${items.length ? "找不到符合條件的物品" : "你的清單準備好了"}</h3>
    <p>${items.length ? "試著調整關鍵字、分類或家庭成員。" : "先記下最常忘記的型號或尺寸。"}</p>
    <button type="button" class="btn primary" data-act="${items.length ? "reset" : "new"}">
      ${items.length ? "清除篩選" : "新增第一筆物品"}</button></div>`;
}

const editorInputs = {
  name: "itemName",
  owner: "itemOwner",
  brand: "itemBrand",
  model: "itemModel",
  date: "itemDate",
  link: "itemLink",
  note: "itemNote",
};

function field(label = "", value = "") {
  const row = document.createElement("div");
  row.className = "fieldrow";
  row.innerHTML = `<input aria-label="規格名稱" maxlength="100" placeholder="欄位名稱" value="${esc(label)}">
    <input aria-label="${esc(label || "規格內容")}" maxlength="1000" placeholder="規格內容" value="${esc(value)}">
    <button type="button" class="btn small" aria-label="移除${esc(label || "欄位")}">移除</button>`;
  row.querySelector("button").onclick = () => {
    row.remove();
    $("addField").focus();
  };
  $("fields").append(row);
  return row;
}

function readFields() {
  return [...$("fields").children].map((row) => ({
    label: row.children[0].value,
    value: row.children[1].value,
  }));
}

function addSuggestions(category, extra = []) {
  const labels = new Set(readFields().map((entry) => entry.label));
  for (const label of [
    ...(Object.hasOwn(templates, category) ? templates[category] : []),
    ...extra,
  ]) {
    if (!labels.has(label) && $("fields").childElementCount < 100) field(label);
  }
}

function openEditor(record, category = "", extra = []) {
  editing = record?.id ? record : null;
  $("editTitle").textContent = editing ? "編輯物品" : "新增物品";
  $("editForm").reset();
  const selected =
    record?.category || category || $("categoryFilter").value || other;
  setOptions(
    $("itemCat"),
    distinct([
      ...Object.keys(templates),
      ...items.map((item) => item.category),
      selected,
    ]),
  );
  $("itemCat").value = selected;
  for (const [property, id] of Object.entries(editorInputs))
    $(id).value = record?.[property] || "";
  $("itemFavorite").checked = !!record?.favorite;
  $("fields").replaceChildren();
  for (const entry of record?.fields ?? []) field(entry.label, entry.value);
  addSuggestions(selected, extra);
  $("editorError").textContent = "";
  $("editor").showModal();
  $("itemName").focus({ preventScroll: true });
}

$("itemCat").onchange = () => {
  for (const row of [...$("fields").children])
    if (!row.children[1].value.trim()) row.remove();
  addSuggestions($("itemCat").value);
};
$("addField").onclick = () => {
  if ($("fields").childElementCount >= 100) {
    $("editorError").textContent = "單筆物品最多可記錄 100 個規格欄位。";
    return;
  }
  field().querySelector("input").focus();
};
$("add").onclick = () => openEditor(undefined, preset);
$("editForm").onsubmit = (event) => {
  event.preventDefault();
  try {
    if (
      editing &&
      JSON.stringify(items.find((item) => item.id === editing.id)) !==
        JSON.stringify(editing)
    ) {
      throw Error(
        "這筆紀錄已在其他分頁變更。請複製尚未儲存的內容，再重新開啟表單。",
      );
    }
    const values = Object.fromEntries(
      Object.entries(editorInputs).map(([property, id]) => [
        property,
        $(id).value,
      ]),
    );
    if (values.link && !safeURL(values.link))
      throw Error("商品連結須以 https:// 或 http:// 開頭。");
    const fields = readFields();
    if (fields.some((entry) => entry.value.trim() && !entry.label.trim()))
      throw Error("請為已填寫的規格內容加上欄位名稱。");
    const record = normalize({
      ...values,
      fields,
      id: editing?.id || uid(),
      category: $("itemCat").value,
      favorite: $("itemFavorite").checked,
      updated: now(),
    });
    save(
      editing
        ? items.map((item) => (item.id === editing.id ? record : item))
        : [...items, record],
    );
    $("editor").close();
    notify("已儲存物品");
  } catch (error) {
    $("editorError").textContent = error.message;
    $("editorError").scrollIntoView({ block: "nearest" });
  }
};

function resetFilters() {
  for (const id of ["search", "categoryFilter", "ownerFilter"])
    $(id).value = "";
  $("starFilter").checked = false;
  render();
  $("search").focus();
}

$("cards").onclick = async (event) => {
  const button = event.target.closest("[data-act]");
  if (!button) return;
  const action = button.dataset.act;
  if (action === "new") return openEditor(undefined, preset);
  if (action === "reset") return resetFilters();
  const record = items.find((item) => item.id === button.dataset.id);
  if (!record) return;
  try {
    switch (action) {
      case "edit":
        openEditor(record);
        break;
      case "fav":
        save(
          items.map((item) =>
            item.id === record.id
              ? { ...item, favorite: !item.favorite }
              : item,
          ),
        );
        if ($("starFilter").checked && record.favorite) $("starFilter").focus();
        else
          [...$("cards").querySelectorAll('[data-act="fav"]')]
            .find((el) => el.dataset.id === record.id)
            ?.focus();
        break;
      case "duplicate":
        openEditor({
          ...record,
          id: null,
          name: record.name.slice(0, 155) + "（副本）",
        });
        break;
      case "delete":
        if (confirm(`確定刪除「${record.name}」？`)) {
          save(items.filter((item) => item.id !== record.id));
          $("search").focus();
          notify("已刪除物品");
        }
        break;
      case "copy": {
        const text = [
          record.name,
          [record.brand, record.model].filter(Boolean).join(" "),
          ...record.fields.map((entry) => `${entry.label}：${entry.value}`),
          record.note,
        ]
          .filter(Boolean)
          .join("\n");
        try {
          await navigator.clipboard.writeText(text);
          notify("已複製規格");
        } catch {
          window.prompt("複製以下規格文字", text);
        }
        break;
      }
    }
  } catch (error) {
    notify(error.message);
  }
};

const samples = [
  {
    id: "myspec-demo-watch",
    name: "日常手錶",
    category: "智慧手錶／穿戴",
    brand: "Apple",
    model: "Apple Watch Series 9",
    owner: "自己",
    favorite: true,
    fields: [
      { label: "錶殼尺寸 mm", value: "41 mm" },
      { label: "保護貼相容型號", value: "Series 9 · 41 mm" },
    ],
  },
  {
    id: "myspec-demo-shoes",
    name: "日常運動鞋",
    category: "鞋子",
    owner: "自己",
    fields: [
      { label: "腳長 cm", value: "25.5 cm" },
      { label: "穿著感", value: "前掌偏寬，試穿時留意楦型" },
    ],
  },
  {
    id: "myspec-demo-filter",
    name: "家用淨水器",
    category: "家電／清潔耗材",
    owner: "家庭共用",
    fields: [
      { label: "濾芯型號", value: "示範料號 F-01" },
      { label: "耗材更換日期", value: "2026-11-01" },
    ],
  },
];
const demoIds = new Set(samples.map((item) => item.id));
$("demo").onclick = () => {
  try {
    const ids = new Set(items.map((item) => item.id));
    save([
      ...items,
      ...samples
        .filter((item) => !ids.has(item.id))
        .map((item) => ({ ...item, name: "示範｜" + item.name })),
    ]);
    resetFilters();
    notify("已載入 3 筆示範");
  } catch (error) {
    notify(error.message);
  }
};
$("removeDemo").onclick = () => {
  if (!confirm("移除示範紀錄？你新增的物品會保留。")) return;
  try {
    save(items.filter((item) => !demoIds.has(item.id)));
    $("demo").focus();
    notify("已移除示範紀錄");
  } catch (error) {
    notify(error.message);
  }
};

function download(data, filename, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const dateStamp = () => new Intl.DateTimeFormat("sv-SE").format(new Date());
const excelMime =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
$("backup").onclick = () => $("backupDialog").showModal();
$("exportJson").onclick = () =>
  download(
    JSON.stringify({ format: "myspec", version: 1, items }, null, 2),
    `MySpec-${dateStamp()}.json`,
    "application/json",
  );
$("exportXlsx").onclick = () =>
  download(workbook(items), `MySpec-${dateStamp()}.xlsx`, excelMime);
$("template").onclick = () =>
  download(
    workbook(
      samples.map((record) =>
        normalize({ ...record, id: "sample-" + record.id }),
      ),
    ),
    "MySpec-Excel-範本.xlsx",
    excelMime,
  );

function clearPreview() {
  importRequest++;
  pending = undefined;
  $("importFile").value = "";
  $("importMode").value = "merge";
  $("importError").textContent = "";
  $("importPreview").hidden = true;
  $("importSummary").textContent = "";
  $("importList").replaceChildren();
}

function importSummary() {
  if (!pending) return;
  const ids = new Set(items.map((item) => item.id));
  const matches = pending.filter((item) => ids.has(item.id)).length;
  $("importSummary").textContent =
    `備份包含 ${pending.length} 筆物品，其中 ${matches} 筆紀錄 ID 與目前清單相同。`;
}

$("backupDialog").addEventListener("close", clearPreview);
$("importFile").onchange = async () => {
  const request = ++importRequest;
  pending = undefined;
  $("importPreview").hidden = true;
  $("importMode").value = "merge";
  $("importError").textContent = "";
  $("importSummary").textContent = "";
  const file = $("importFile").files[0];
  if (!file) return;
  $("importSummary").textContent = "正在讀取備份…";
  try {
    if (file.size > 40 * 1024 * 1024) throw Error("檔案超過 40 MB 限制");
    let records;
    if (/\.json$/i.test(file.name)) {
      const backup = JSON.parse(await file.text());
      if (backup?.format !== "myspec" || backup.version !== 1)
        throw Error("不支援的 JSON 備份格式");
      records = backup.items;
    } else if (/\.xlsx$/i.test(file.name)) {
      records = await readWorkbook(await file.arrayBuffer());
    } else {
      throw Error("請選擇 .xlsx 或 .json 檔案");
    }
    if (request !== importRequest) return;
    pending = validateList(records);
    importSummary();
    const entries = pending.slice(0, 20).map((record) => {
      const line = document.createElement("div");
      line.textContent = `${record.name} · ${record.category} · ${record.fields.length} 項規格`;
      return line;
    });
    if (pending.length > entries.length) {
      const line = document.createElement("div");
      line.textContent = `另有 ${pending.length - entries.length} 筆`;
      entries.push(line);
    }
    $("importList").replaceChildren(...entries);
    $("importPreview").hidden = false;
  } catch (error) {
    if (request !== importRequest) return;
    $("importSummary").textContent = "";
    $("importError").textContent = `匯入失敗：${error.message}`;
  }
};
$("confirmImport").onclick = () => {
  if (!pending) return;
  const replace = $("importMode").value === "replace";
  if (replace && !confirm(`確定以備份取代目前的 ${items.length} 筆資料？`))
    return;
  try {
    const merged = new Map(
      (replace ? [] : items).map((item) => [item.id, item]),
    );
    for (const item of pending) merged.set(item.id, item);
    save([...merged.values()], replace);
    $("backupDialog").close();
    notify(`匯入完成，目前共 ${items.length} 筆物品`);
  } catch (error) {
    $("importError").textContent = error.message;
    importSummary();
  }
};

for (const id of [
  "search",
  "categoryFilter",
  "ownerFilter",
  "sort",
  "starFilter",
]) {
  $(id).addEventListener(id === "search" ? "input" : "change", render);
}
document.querySelectorAll("[data-close]").forEach((button) => {
  button.onclick = () => $(button.dataset.close).close();
});
window.addEventListener("storage", (event) => {
  if (event.key !== key && event.key !== null) return;
  load();
  render();
  importSummary();
});
load();
render();

if (preset && params.get("new") === "1") {
  const slug = params.get("guide");
  const extra = Object.hasOwn(guideFields, slug) ? guideFields[slug] : [];
  openEditor(undefined, preset, extra);
  history.replaceState(null, "", location.pathname + location.hash);
} else if (params.get("backup") === "1") {
  $("backupDialog").showModal();
  history.replaceState(null, "", location.pathname + location.hash);
}
const marquee = $("toggleMarquee");
marquee.hidden = false;
marquee.onclick = () => {
  const paused = marquee.getAttribute("aria-pressed") === "true";
  marquee.setAttribute("aria-pressed", String(!paused));
  marquee.textContent = paused ? "暫停輪播" : "播放輪播";
  marquee.parentElement.classList.toggle("paused", !paused);
};
