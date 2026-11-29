# MySpec Studio

WUMETAX LAB 的免費個人物品規格管理工具。適合記錄鞋碼、衣服尺寸、Apple Watch 與手機配件、家電耗材及回購資訊。

## Cloudflare Pages 部署

連結 `jimmy-is-me/myspec`，使用以下設定。

| 項目 | 設定 |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | 儲存庫根目錄 |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node.js | 22 或以上 |
| Custom domain | `myspec.wumetax.com` |

網站是靜態 HTML、CSS 和 JavaScript。每一個用途入口產出自己的 `index.html`，直接載入或重新整理都能使用。網站地圖位於 `/sitemap.xml`。若調整正式網域，也請修改 `build.mjs` 的 `origin`。

## 本機開發

```sh
npm run build
python3 -m http.server 8080 --directory dist
```

用瀏覽器開啟 http://localhost:8080。用途指南與 FAQ 在 `src/guides.mjs`，記錄欄位在 `src/templates.mjs`，介面樣式在 `static/assets/style.css`。

## 備份格式

- 紀錄儲存在目前網站與瀏覽器的本機儲存空間。原型的 `wumetax.myspec.v1` 儲存格式和 JSON 備份格式仍可讀取。若原型在其他網址使用，請先匯出，再到正式站匯入。
- Excel 提供「物品清單」、「規格明細」與「使用說明」。前兩個工作表以紀錄 ID 關聯，請保留原表頭。購買日期可用 `YYYY-MM-DD` 文字或 Excel 日期。
- 合併以紀錄 ID 更新或新增。取代會在確認後用備份覆蓋現有資料。換裝置可用 Excel 或 JSON 轉移。
- 匯入支援 MySpec 格式的 `.xlsx` 和 `.json`。重新儲存過的壓縮 XLSX 需要瀏覽器支援 `DecompressionStream('deflate-raw')`。使用公式的資料請先貼上為值。
