import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { guides, faqs } from "./src/guides.mjs";
import { templates } from "./src/templates.mjs";
import { workbook } from "./src/workbook.mjs";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const origin = "https://myspec.wumetax.com";
const output = "dist";
const editor = await readFile("src/editor.html", "utf8");
const esc = (text) =>
  String(text).replace(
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
const logo =
  '<span class="logo" aria-hidden="true" style="background:transparent!important;padding:0;box-shadow:none"><img src="/wu-lab.svg" alt="" width="38" height="38" style="display:block;width:100%;height:100%;object-fit:contain"></span><span>MySpec<span class="brand-studio"> Studio</span></span>';
const icons = {
  shoe: "M3 14v-4l5-2 3 5 9 3 1 2v2H3v-6Zm1 3h16m-9-4 2-2m1 4 2-2",
  watch:
    "M8 5l1-3h6l1 3m0 14-1 3H9l-1-3m-3-9a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5Zm7-1v3l2 2",
  phone:
    "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 17h2",
  shirt: "M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z",
  filter: "M3 5h18l-7 8v5l-4 2v-7Z",
  printer: "M6 8V3h12v5M6 17H3V8h18v9h-3m-12-3h12v7H6zm11-3h1",
  computer: "M4 4h16v12H4zm-2 15h20",
  car: "m4 10 2-5h12l2 5m-18 0h20v8H2zm3 8v2m14-2v2M5 14h2m10 0h2",
  bolt: "m14 2-9 12h6l-1 8 9-12h-6z",
  box: "m3 7 9-4 9 4-9 4Zm0 0v10l9 4 9-4V7m-9 4v10M7 5l9 4",
  camera: "M3 6h5l2-3h4l2 3h5v14H3Zm13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  file: "M6 2h8l4 4v16H6zm8 0v5h4M9 11h6m-6 4h6m-6 4h4",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0Zm-2 4 6 6",
  lock: "M5 10h14v11H5zm3 0V6a4 4 0 0 1 8 0v4m-4 5v2",
};
const icon = (name) =>
  `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;

function header() {
  return `<a class="skip" href="#main">跳到主要內容</a><header class="site-header">
    <nav class="wrap nav" aria-label="主要導覽">
      <a class="brand" href="/" aria-label="MySpec Studio 首頁">${logo}</a>
      <div class="nav-links"><a href="/#guides">用途指南</a><a href="/excel-template/">Excel 範本</a></div>
      <a class="btn primary nav-cta" href="/#workspace">開啟工具</a>
    </nav>
  </header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="wrap footer-grid">
    <div><a class="brand" href="/">${logo}</a><p>把常用物品的規格整理好，<br>買配件前隨時可以查。</p></div>
    <div><h2>開始使用</h2><a href="/#workspace">我的物品</a><a href="/excel-template/">Excel 備份與範本</a></div>
    <div><h2>熱門用途</h2><a href="/shoe-size/">鞋子尺寸</a><a href="/apple-watch/">Apple Watch 規格</a><a href="/appliance-filters/">家電耗材</a></div>
    <div><h2>WUMETAX</h2><a href="https://wumetax.com/lab/">WUMETAX LAB</a><a href="/#faq">常見問題</a></div>
  </div></footer>`;
}

function layout({
  title,
  description,
  path,
  schema,
  body,
  image = "/assets/og.png",
  app = false,
}) {
  const canonical = origin + path;
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#ffe17c">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" type="image/svg+xml" sizes="any" href="/wu-lab.svg">
  <link rel="stylesheet" href="/assets/style.css">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="zh_TW">
  <meta property="og:site_name" content="MySpec Studio">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${origin + image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="MySpec Studio 個人物品規格管理工具">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": schema }).replaceAll("<", "\\u003c")}</script>
  ${app ? '<script type="module" src="/assets/app.mjs"></script>' : ""}
</head>
<body>
  ${header()}
  ${body}
  ${footer()}
</body>
</html>`;
}

function faq(entries) {
  return `<section id="faq" class="section faq"><div class="wrap narrow">
    <h2 class="section-title">常見問題</h2>
    ${entries.map(([question, answer]) => `<details><summary>${esc(question)}</summary><p>${esc(answer)}</p></details>`).join("")}
  </div></section>`;
}

function guideCards(entries) {
  return `<div class="guide-grid">${entries
    .map(
      (guide) => `<a class="guide-card" href="/${guide.slug}/">
    <span class="icon-box">${icon(guide.icon)}</span><span>${esc(guide.link)}</span><span aria-hidden="true" class="guide-plus">+</span>
  </a>`,
    )
    .join("")}</div>`;
}

const hero = `<section class="hero dots"><div class="wrap hero-grid">
  <div class="hero-copy">
    <p class="pill"><span aria-hidden="true">ϟ</span> 免費使用 · 免登入</p>
    <h1>物品規格<span class="outline">，</span><br><span class="outline">隨手查</span></h1>
    <p class="lede">鞋碼、Apple Watch、家電耗材。把尺寸、型號和配件整理成你的物品規格清單，下次買東西不用重查。</p>
    <div class="actions"><a class="btn primary large" href="#workspace">開始記錄</a><a class="btn large" href="#guides">找記錄範本</a></div>
  </div>
  <div class="browser" aria-label="物品規格卡範例">
    <div class="browser-bar"><span class="window-lights" aria-hidden="true"><i></i><i></i><i></i></span><span>我的物品清單</span></div>
    <div class="browser-content">
      <div class="preview-heading"><strong>常用規格</strong><span class="tag">示範紀錄</span></div>
      <div class="preview-list">
        <div class="preview-item sage"><span class="icon-box">${icon("watch")}</span><div><b>Apple Watch Series 9</b><span>錶殼尺寸 · 保護貼</span></div><strong>41 mm</strong></div>
        <div class="preview-item yellow"><span class="icon-box">${icon("shoe")}</span><div><b>日常運動鞋</b><span>腳長 · 寬楦</span></div><strong>25.5 cm</strong></div>
        <div class="preview-item charcoal"><span class="icon-box">${icon("filter")}</span><div><b>客廳空氣清淨機</b><span>濾網料號 · 更換日期</span></div><strong>F-01</strong></div>
      </div>
    </div>
  </div>
</div></section>`;

const highlights = `<div class="marquee" aria-label="常用記錄類型">
  <div class="marquee-track">${[false, true]
    .map(
      (
        hidden,
      ) => `<div class="marquee-set" ${hidden ? 'aria-hidden="true"' : ""}>
    ${["鞋碼與楦型", "手錶配件", "手機保護貼", "濾網與濾芯", "墨水與碳粉", "家庭尺寸"].map((label) => `<span>${label}</span>`).join("")}
  </div>`,
    )
    .join("")}</div>
  <button id="toggleMarquee" class="marquee-toggle" type="button" aria-pressed="false" hidden>暫停輪播</button>
</div>`;

const workspace = `<section id="workspace" class="section workspace"><div class="wrap">
  <div class="section-head">
    <div><h2 class="section-title">我的物品</h2><p id="storageStatus">資料保存在這個瀏覽器。</p></div>
    <div class="actions"><button id="backup" class="btn">匯入／匯出</button><button id="add" class="btn primary">＋ 新增物品</button></div>
  </div>
  <div class="app-panel">
    <div class="toolbar">
      <label class="search-control">${icon("search")}<input type="search" id="search" placeholder="搜尋名稱、型號、尺寸或料號" aria-label="搜尋物品"></label>
      <select id="categoryFilter" aria-label="篩選物品分類"></select>
      <select id="ownerFilter" aria-label="篩選家庭成員"></select>
      <select id="sort" aria-label="排序"><option value="recent">最近更新</option><option value="name">名稱排序</option><option value="favorite">收藏優先</option></select>
    </div>
    <div class="list-meta">
      <span id="count" role="status" aria-live="polite"></span>
      <div class="actions"><label class="star-filter"><input id="starFilter" type="checkbox">只看收藏</label>
        <button id="demo" class="btn small">載入示範</button><button id="removeDemo" class="btn small" hidden>移除示範</button>
      </div>
    </div>
    <div id="cards" class="record-grid"></div>
    <noscript><p>啟用 JavaScript 後即可新增、搜尋及備份物品。</p></noscript>
  </div>
</div></section>`;

const comparison = `<section class="section comparison"><div class="wrap">
  <h2 class="section-title">買配件時，把規格找回來</h2>
  <div class="comparison-grid">
    <article class="problem"><h3>每次都要重新找</h3><ul><li>網購時忘記鞋碼，還要找鞋盒</li><li>手機殼和手錶保護貼怕買錯版本</li><li>濾網、墨水、電池各有不同料號</li></ul></article>
    <article class="solution"><h3>存成一張規格卡</h3><ul><li>同時保留品牌尺寸和實際穿著感</li><li>把完整型號與適用配件存一起</li><li>加上家庭成員、備註與回購連結</li></ul></article>
  </div>
</div></section>`;

const how = `<section class="section how"><div class="wrap">
  <h2 class="section-title">怎麼開始？</h2>
  <ol class="steps">
    <li><span aria-hidden="true">1</span><h3>選一個分類</h3><p>依鞋子、手錶、家電等類型帶入建議欄位。</p></li>
    <li><span aria-hidden="true">2</span><h3>記下型號和尺寸</h3><p>抄下標籤、尺寸和已確認可用的配件，日後直接搜尋。</p></li>
    <li><span aria-hidden="true">3</span><h3>匯出備份</h3><p>下載 Excel 或 JSON，換裝置時從備份還原。</p></li>
  </ol>
</div></section>`;

const useCases = `<section class="section"><div class="wrap"><h2 class="section-title">按你買東西的方式整理</h2>
  <div class="personas">
    <a class="persona sage" href="/shoe-size/"><span class="pill">常網購</span><h3>衣鞋尺寸本</h3><p>把好穿的鞋碼、楦型和成衣平量記起來，回購時直接對照。</p></a>
    <a class="persona yellow" href="/appliance-filters/"><span class="pill">打理家務</span><h3>家庭耗材清單</h3><p>依房間或使用者分開記機型、濾網料號和更換日期。</p></a>
    <a class="persona charcoal" href="/screen-protector/"><span class="pill">多裝置</span><h3>手機配件庫</h3><p>把各台手機的完整型號、保護貼和手機殼版本放在同一處。</p></a>
  </div></div></section>`;

const features = `<section id="guides" class="section feature-section dots"><div class="wrap">
  <h2 class="section-title">物品規格記錄指南</h2><p class="section-intro">選一個用途，看看該記哪些欄位，再套用到你的清單。</p>
  ${guideCards(guides)}
</div></section>`;

const benefits = `<section class="section benefits"><div class="wrap"><h2 class="section-title">規格好找，資料帶得走</h2>
  <div class="benefit-grid">
    <article class="benefit"><span class="icon-box">${icon("search")}</span><h3>關鍵字與成員篩選</h3><p>輸入品牌、型號、家庭成員或配件料號，常用物品還可以收藏。</p></article>
    <article class="benefit"><span class="icon-box">${icon("file")}</span><h3>用 Excel 編輯與備份</h3><p>匯出物品和明細兩張表，也能從 Excel 或 JSON 預覽匯入。</p></article>
    <article class="benefit"><span class="icon-box">${icon("lock")}</span><h3>資料留在瀏覽器</h3><p>免建立帳號。需要換裝置時，可以先匯出備份檔。</p></article>
  </div></div></section>`;

const title =
  "個人物品規格管理工具｜鞋碼、型號、配件與 Excel 備份 - MySpec Studio";
const description =
  "MySpec Studio 是免費物品規格管理工具。記錄 US／EU 鞋碼、Apple Watch 尺寸、手機殼、家電濾網、墨水與其他耗材，支援家庭成員分類、Excel 與 JSON 匯入匯出。";
await mkdir(output, { recursive: true });
await cp("static", output, { recursive: true });
for (const file of [
  "app.mjs",
  "templates.mjs",
  "workbook.mjs",
  "guide-fields.mjs",
])
  await cp("src/" + file, output + "/assets/" + file);
await writeFile(
  output + "/index.html",
  layout({
    title,
    description,
    path: "/",
    app: true,
    schema: [
      {
        "@type": "WebApplication",
        "@id": origin + "/#workspace",
        url: origin + "/",
        name: "MySpec Studio 個人物品規格管理工具",
        description,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        inLanguage: "zh-Hant-TW",
        offers: { "@type": "Offer", price: 0, priceCurrency: "TWD" },
      },
    ],
    body: `<main id="main">${hero}${highlights}${workspace}${comparison}${features}${how}${useCases}${benefits}${faq(faqs)}
    <section class="section final-cta dots"><div class="wrap"><h2 class="section-title">從最常忘記的那件開始</h2>
    <a class="btn primary large" href="#workspace">打開我的清單</a></div></section></main>${editor}`,
  }),
);

const relatedGroups = [
  [
    "shoe-size",
    "clothing-size",
    "glasses-ring-size",
    "pet-supplies",
    "makeup-shade",
    "outdoor-gear",
  ],
  [
    "apple-watch",
    "screen-protector",
    "computer-parts",
    "camera-accessories",
    "battery-lightbulb",
  ],
  [
    "appliance-filters",
    "vacuum-parts",
    "water-filter",
    "kitchen-bathroom",
    "printer-ink",
    "furniture-size",
    "bedding-curtain",
    "vehicle-parts",
  ],
];

for (const guide of guides) {
  const path = `/${guide.slug}/`;
  const group = relatedGroups.find((slugs) => slugs.includes(guide.slug)) ?? [
    "shoe-size",
    "apple-watch",
    "appliance-filters",
  ];
  const related = group
    .filter((slug) => slug !== guide.slug)
    .slice(0, 3)
    .map((slug) => guides.find((item) => item.slug === slug));
  const cta = guide.category
    ? `/?template=${encodeURIComponent(guide.category)}&amp;guide=${guide.slug}&amp;new=1#workspace`
    : "/?backup=1#workspace";
  const breadcrumb = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "MySpec Studio",
          item: origin + "/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: guide.link,
          item: origin + path,
        },
      ],
    },
  ];
  const content = `<main id="main">
    <section class="guide-hero dots"><div class="wrap guide-hero-grid">
      <div><p class="breadcrumb"><a href="/">首頁</a><span aria-hidden="true"> / </span>${esc(guide.link)}</p>
        <h1>${esc(guide.title)}</h1><p class="lede">${esc(guide.intro)}</p>
        <div class="actions"><a class="btn primary large" href="${cta}">${guide.category ? "套用欄位並新增" : "開啟備份工具"}</a>
        ${guide.category ? '<a class="btn large" href="#fields-guide">看欄位範例</a>' : '<a class="btn large" href="/assets/myspec-template.xlsx" download>下載 Excel 範本</a>'}</div>
      </div>
      <aside class="example-card"><span class="icon-box">${icon(guide.icon)}</span><h2>記錄範例</h2><p>${esc(guide.example)}</p></aside>
    </div></section>
    <section id="fields-guide" class="section"><div class="wrap">
      <h2 class="section-title">${guide.category ? "建議記錄的資訊" : "Excel 表格怎麼填？"}</h2>
      <div class="benefit-grid">${guide.fields.map(([name, help]) => `<article class="benefit"><h3>${esc(name)}</h3><p>${esc(help)}</p></article>`).join("")}</div>
      ${guide.source ? `<p class="source"><a href="${esc(guide.source[1])}">${esc(guide.source[0])}</a></p>` : ""}
    </div></section>
    ${faq(guide.questions)}
    <section class="section related"><div class="wrap"><h2 class="section-title">其他記錄指南</h2>
      ${guideCards([...related, ...(guide.slug === "excel-template" ? [] : [guides.at(-1)])])}
      <p><a href="/#guides">查看全部用途</a></p>
    </div></section></main>`;
  await mkdir(output + path, { recursive: true });
  await writeFile(
    output + path + "index.html",
    layout({
      title: guide.title + " - MySpec Studio",
      description: guide.intro,
      path,
      schema: breadcrumb,
      body: content,
    }),
  );
}

for (const guide of guides) {
  if (guide.category && !Object.hasOwn(templates, guide.category))
    throw Error("Unknown template: " + guide.category);
}
await writeFile(
  output + "/assets/myspec-template.xlsx",
  workbook([
    {
      id: "shoe-001",
      name: "示範｜我的運動鞋",
      category: "鞋子",
      owner: "自己",
      brand: "",
      model: "",
      date: "",
      link: "",
      note: "可換成你的物品。新增物品時請填入唯一紀錄 ID。",
      favorite: false,
      updated: "",
      fields: [{ label: "腳長 cm", value: "25.5" }],
    },
  ]),
);
await writeFile(
  output + "/robots.txt",
  `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`,
);
await writeFile(
  output + "/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["/", ...guides.map((guide) => `/${guide.slug}/`)].map((path) => `  <url><loc>${origin + path}</loc></url>`).join("\n")}
</urlset>\n`,
);
await writeFile(
  output + "/404.html",
  `<!doctype html><html lang="zh-Hant-TW"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>找不到頁面 - MySpec Studio</title><link rel="stylesheet" href="/assets/style.css"><body class="not-found dots">
<main class="wrap section"><h1>找不到這個頁面</h1><p>可以回到首頁開啟物品清單或查看全部指南。</p>
<a class="btn primary" href="/">回 MySpec Studio</a></main></body></html>`,
);
