<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Design & Interaction Conventions

### 1. Theme Colors & Text Contrast
- **Dark mode (`html[data-theme="dark"]`)**: 藍色系（深藍主色 `--accent: #263D68`、亮藍 `--accent-bright: #5476B8`）。UI 強調色、按鈕、邊框與 hover 狀態一律沿用藍色系。
- **Light mode (`html[data-theme="light"]`)**: 酒紅色系（酒紅主色 `--accent: #81243A`、亮酒紅 `--accent-bright: #A34A5E`，主要文字 `--ink: #171717`）。UI 強調色、按鈕、邊框與 hover 狀態一律沿用酒紅色系。
- **Light mode 文字規則**：連結與次要文字平時維持黑色（`var(--ink)`），hover／focus 時再轉為酒紅色（`var(--accent)`）；避免寫死暗色模式用的 `#FFFFFF` 導致淺色背景看不見文字（實心深色／酒紅底按鈕除外）。

### 2. Thumbnail Overlays & Hover Behavior
- **輕透遮罩原則**：圖片／縮圖未互動時偏好輕薄、高透度遮罩，不要用濃重黑影或高不透明度遮蓋畫面細節。
  - **Dark mode 縮圖遮罩**：使用淡淡的深藍半透明遮罩（約 14%–26% 透明度）。
  - **Light mode 縮圖遮罩**：圖片上不要疊濃酒紅遮罩，改用淡淡的灰白色半透明遮罩維持畫面乾淨明亮（酒紅保留給文字、標籤、邊框與按鈕等 UI 元素）。
- **Hover 還原清晰**：滑鼠移上或鍵盤聚焦（`:hover` / `:focus-visible`）時，一律淡出遮罩並移除濾鏡（`filter: none`），呈現原始清晰的圖片。

### 3. Project Cards & Link Discipline
- **不塞預設外連**：專案若沒有實際要導向的外部網址，不要補上預設／佔位超連結或開新視窗（`target="_blank"`）。
- **頁內詳情彈窗**：點擊 `View project` 時，無外部連結或獨立頁的專案改用頁內彈窗（Modal）展示詳細資訊，並支援點外部、`Esc` 與關閉按鈕關閉，不跳離原頁。
- 僅在有明確外部目標（如 YouTube、Instagram Reel、LinkedIn）時使用外部連結與 `↗` 符號。

### 4. Git Checkpoint & Auto-Commit Workflow
- **改動前留存點**：當工作區已有未提交變更、且準備進行新一輪較大樣式或功能改動前，先確認或建立一個 Git checkpoint commit 保存當前狀態，方便隨時比對與還原。
- **完成後依功能自動 Commit**：每完成一項明確的功能、樣式調整或錯誤修正並確認驗證正常後，主動依功能建立清楚的本機 Git commit（採簡明 Conventional Commit 格式，如 `feat(...): ...`、`fix(...): ...`、`style(...): ...`）。
- **多 Session 隔離與推送紀律**：只 `git add` 屬於本次任務異動的檔案（避免誤包其他分頁正在編輯的檔案，且絕不強制加入 `.git/info/exclude` 排除的本機檔如 `TODO.local.md`）；除非使用者明確要求，**不主動執行 `git push`**。

### 5. Business Card & Personal Info Privacy
- **名片類作品個資一律霧化**：凡新增或整理名片（Business Card）等含個人聯絡資訊的作品圖檔時，必須在複製到 `public/` 的展示圖上，將個人姓名、手機／電話、Line／個人帳號、Email、地址、統編等個資區域以自然羽化柔焦霧化處理，僅保留品牌名稱、Logo、服務項目與設計排版細節（原始來源檔案維持不更動）。
- **文字資料同步去個資**：`app/data.js` 等專案文字欄位（如 `client`、`summary`）亦不顯示當事人個人姓名或聯絡資訊，並於霧化後以目視或 OCR 確認已無法辨讀。

### 6. Navigation, Back & Scroll Position
- **上一頁回到原位**：子頁（`youtube.astro`、`brand-collaborations.astro`）的 `←` / `Back to previous page` 一律走 `window.history.back()` 回到使用者當前的上一頁（`document.referrer` 被清空時也一樣）；只有全新分頁直接開啟或外站進入時才退回 `href`（`/#work`）。
- **首頁記住捲動位置**：離開首頁前往子頁時記下 `scrollY`（`sessionStorage` 的 `lucy-home-scroll-y`）；按上一頁（`back_forward`）回首頁時在首次繪製前直接定位，不可先閃出頂部 Hero 再跳。
- **指定區塊連結優先**：帶 `#section` 的前進連結（例如 Collab 頁「Let's collaborate」→ `/#contact` 的 Let's make it matter）一律前往該區塊，**不可被記住的捲動位置覆蓋**；記住的位置只用於上一頁。
- **返回不重播 intro**：從子頁返回或用瀏覽器上一頁回首頁時一律跳過 intro（即使網址帶 `?intro=1`）；造訪任何子頁即視為已看過 intro。
- **驗證方式**：改動導覽／捲動邏輯後，電腦版（如 1440×900）與手機版（如 390×844）都要實測「首頁 → 子頁 → 上一頁」與「子頁 → `#section` 連結」兩條路徑。
