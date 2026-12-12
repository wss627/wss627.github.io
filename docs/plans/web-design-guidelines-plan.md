# `app/` Web Design Guidelines 全面修復計畫

> **歷史文件**：這份計畫是針對舊的 Next.js 版本寫的。文中的 `app/*.js` 頁面與元件（含 `app/admin/`、`app/projects/`）已從 repo 移除，對應的實作現在在 `src/`。`app/` 只剩 `data.js` 和四個 CSS 檔，下面的檔名與行號僅供對照。

> **審查基準**：`web-design-guidelines`（Vercel Web Interface Guidelines）＋ `AGENTS.md` 專案規範  
> **涵蓋範圍**：`app/` 下全部 19 個頁面、元件與樣式檔（同時兼顧 Dark Mode、Light Mode、桌面與行動端）  
> **問題總計**：36 項（Critical 5 ／ High 10 ／ Medium 12 ／ Low 9）

---

## 核心原則與限制

1. **雙主題色系紀律（AGENTS.md §1）**
   - **Dark Mode**（`html[data-theme="dark"]`）：深藍主色 `--accent: #263D68`、亮藍系強調色。
   - **Light Mode**（`html[data-theme="light"]`）：酒紅主色 `--accent: #81243A`、亮酒紅 `--accent-bright: #A34A5E`，連結平時維持黑色 `var(--ink)`，`:hover`／`:focus-visible` 才轉為酒紅 `var(--accent)`；實心深色／酒紅底按鈕一律使用 `#FFFFFF` 白字。
2. **縮圖輕遮罩與清晰還原（AGENTS.md §2）**
   - Dark Mode 縮圖採用淡淡深藍半透明遮罩（14%–26%）；Light Mode 採用淡淡灰白色半透明遮罩（禁止在圖片上疊濃酒紅）。
   - `:hover`／`:focus-visible` 一律淡出遮罩並移除濾鏡（`filter: none`）；`@media (hover: none)` 觸控裝置不得永久鎖定模糊。
3. **連結與符號紀律（AGENTS.md §3）**
   - 無外部網址的專案持續使用頁內 Modal；僅在明確外部連結（`target="_blank"`）使用 `↗`，站內導覽改用 `<Link>` 與 `→`（或純文字）。
4. **個資與版本控管（AGENTS.md §4–§5）**
   - 動工前確認 Git 狀態並建立 checkpoint（必要時）；不更動 `public/` 既有去個資作品圖檔，文字資料持續保持無個資。

---

## Phase 0：前置檢查與基準建立

- [ ] 執行 `git status` 確認工作區乾淨（依 AGENTS.md §4，若有未提交變更先建 checkpoint commit）。
- [ ] 執行 `npm run build` 確認現行建置可通過，作為回歸對照基準。

---

## Phase 1：Critical（嚴重問題修復，C1–C5）

> 優先解決資料安全、鍵盤無障礙阻塞、文字不可讀與行動端縮圖永久模糊。

### C1. 後台刪除專案加入二次確認彈窗
- **目標檔案**：`app/admin/page.js:45`、`app/admin/actions.js:89-98`、新增 `app/admin/delete-project-button.js`
- **作法**：
  - 將原本直接提交 `deleteProject` 的 `<form>` 抽換為 Client Component 確認流程。
  - 點擊 `Delete` 開啟具焦點管理與 `Esc` 關閉的確認對話框（標示專案名稱與會同步刪除資料庫與 Storage 媒體檔），使用者明確確認後才執行刪除，並在執行中顯示 `"Deleting…"` 與停用防連點。

### C2. 專案詳情彈窗（Modal）補齊焦點管理與 Focus Trap
- **目標檔案**：`app/portfolio-grid.js:108-127, 278-469`
- **作法**：
  - 開啟彈窗時記下觸發元素（`triggerRef.current = document.activeElement`），並將焦點移至關閉按鈕（或 dialog 容器）。
  - 實作 `Tab` / `Shift+Tab` 焦點循環（Focus Trap），並對彈窗以外頁面套用 `inert`（或 `aria-hidden` 防穿透）。
  - 關閉彈窗（`Esc`、點遮罩、點 `Close`）後將焦點還原回原觸發卡片按鈕。

### C3. 修復 Light Mode 實心酒紅底配黑字（對比 1.9:1）
- **目標檔案**：`app/portfolio-theme.css:114, 120-121, 354`、`app/theme-colors.css`
- **作法**：
  - 將 `.youtube-project-cover span`、`.detail-video-link:hover`（與 `:focus-visible`）、`.collab-open` 在實心 `var(--accent)` 底色下的文字顏色明確設為 `#FFFFFF`。

### C4. 修復 Dark Mode 觸控裝置作品縮圖永久模糊
- **目標檔案**：`app/theme-colors.css:151, 173-176`、`app/portfolio-theme.css:292-298`
- **作法**：
  - 移除 `.editorial-project-cover` 上互相打架的 `!important`，改用清楚的層級規則。
  - 於 `@media (hover: none)` 中同時為 **Dark Mode** 與 **Light Mode** 設定 `.editorial-project-cover { filter: none; }` 並降低遮罩透明度，確保手機／平板雙主題皆可看清作品縮圖。

### C5. 補齊 `/brand-collaborations` 作品牆的 Light Mode 樣式與輕遮罩規範
- **目標檔案**：`app/portfolio-theme.css:594, 617, 631-641, 654-658`、`app/theme-colors.css`
- **作法**：
  - Dark Mode：將 `.collab-wall-media > img` 移除重度模糊／壓暗，改用 14%–26% 淡深藍遮罩（底部保留輕微文字保護漸層）。
  - Light Mode：於 `app/theme-colors.css` 新增完整 `.collab-wall*` 覆寫（淡灰白遮罩、酒紅邊框與標籤、清楚的佔位卡文字對比）。
  - `:hover`／`:focus-visible`：圖片還原 `filter: none`，遮罩淡出呈現原始清晰畫面。
  - `@media (hover: none)`：移除鎖死 `blur(3px) brightness(.62)` 的規則，行動端直接顯示清晰縮圖。

---

## Phase 2：High（規範合規、對比度、效能與行動端體驗，H1–H10）

### H1. 修復 Light Mode 連結與按鈕 Hover／Focus 轉酒紅
- **目標檔案**：`app/dark-theme.css:197-206`、`app/theme-colors.css`
- **作法**：
  - 於 `app/theme-colors.css` 為 `html[data-theme="light"]` 覆寫 `.text-link`、`.topbar nav a`、`.footer-social a`、`.social-links a`、`.resume-link`、`.contact-email`、`.cms-text-button`、`.cms-back` 的 `:hover` 與 `:focus-visible`，使其平時維持 `var(--ink)` 黑色、互動時轉為 `var(--accent)` 酒紅。

### H2. 統一 Hero 作品牆與首頁作品網格的輕遮罩與 Hover 還原
- **目標檔案**：`app/portfolio-theme.css:230, 421-424, 441-443`、`app/theme-colors.css:151-155`
- **作法**：
  - 移除 `html[data-theme="light"] .hero-wall-tile.has-blue-corner-mask::after` 的 80% 濃酒紅遮罩，改為輕透灰白處理。
  - Dark Mode `.hero-wall-tile::before` 於 `:hover`／`:focus-visible` 淡出至 `opacity: 0`。
  - Dark Mode `.editorial-project-media::after` 改為 14%–26% 淡深藍半透明遮罩（取代灰霧 `#A5AAB425` 與過度壓暗）。

### H3. 修正頁面地標結構（`<header>` / `<main>` / `<footer>`）並新增 Skip Link
- **目標檔案**：`app/layout.js:14`、`app/page.js:353`、`app/youtube/page.js:45-82`、`app/brand-collaborations/page.js:65-95`、`app/projects/[slug]/page.js:41-53`、`app/admin/page.js:17-52`、`app/globals.css`
- **作法**：
  - 將各頁外層 `<main>` 拆分為外框容器 `<div className="page-shell">`，讓 `<header>`、`<main id="main-content">`、`<footer>` 成為平級頂層無障礙地標。
  - 於全站頁首最前方加入 `.skip-link`（平時視覺隱藏、`:focus-visible` 顯現於左上角高對比位置，點擊跳至 `#main-content`）。

### H4. Hero 持續自動播放動畫新增「暫停／播放」控制鈕
- **目標檔案**：`app/page.js:164-184`（抽離小型 Client Component 如 `app/hero-motion-stage.js`）、`app/portfolio-theme.css`
- **作法**：
  - 於 `.hero-wall-topline` 提供 `<button type="button" aria-pressed={paused}>Pause motion</button>`（或圖示＋文字），切換時同步暫停／恢復三欄作品牆（`.hero-wall-track`）與專長跑馬燈（`.hero-role-track > span`）。

### H5. 調校雙主題輔助色與後台錯誤色達 WCAG AA（≥ 4.5:1）
- **目標檔案**：`app/theme-colors.css:7`、`app/dark-theme.css:9, 255-262`
- **作法**：
  - Light Mode `--muted` 從 `#77716B`（4.25:1）調深至 `#635E58`（對 `#F5F0E8` 約 5.5:1）。
  - Dark Mode 增設或微調文字用亮藍（如 `--accent-text: #6B90D6` 或調整 `--accent-bright`，確保對 `#11151D` ≥ 5.0:1，維持藍色系）。
  - 移除 `app/dark-theme.css:260` 將 `.cms-error` 覆寫成 `--muted` 的錯誤規則，並為 `.cms-error` 設清楚高對比提示色。

### H6. 全站 `<img>` 補齊 `width` / `height` 與正確載入優先級
- **目標檔案**：`app/page.js:171, 196`、`app/portfolio-grid.js:239, 293, 337, 354, 373`、`app/youtube/page.js:31, 71`、`app/brand-collaborations/page.js:81`、`app/projects/[slug]/page.js:44, 52`
- **作法**：
  - 所有 `<img>` 補上明確的 `width` 與 `height`（配合 CSS `width: 100%; height: auto` 或 `aspect-ratio` 防止 CLS）。
  - 首屏可視圖片（Hero 牆首欄首批圖、`/projects/[slug]` 主圖）移除 `loading="lazy"` 並加上 `fetchPriority="high"`；折疊以下圖片（含 About 肖像）統一加上 `loading="lazy"`。

### H7. 字型載入改用 `next/font/google` 消除阻塞 `@import`
- **目標檔案**：`app/layout.js`、`app/globals.css:1, 5`
- **作法**：
  - 於 `app/layout.js` 引入 `Space_Grotesk`（400/500/600/700）與 `DM_Mono`（400/500），設定 `display: "swap"` 與 CSS 變數 `--font-sans` / `--font-mono` 掛載於 `<html>`。
  - 移除 `app/globals.css:1` 的外部 `@import url(...)`，並更新 `--sans` / `--mono` 參照新字型變數。

### H8. 補齊 `<meta name="theme-color">` 並隨主題動態同步
- **目標檔案**：`app/layout.js:6-14`、`app/theme-switcher.js:18-22`
- **作法**：
  - 在 `app/layout.js` 匯出 `viewport`（設定 dark/light `themeColor`），並於 `themeBootstrap` 與 `ThemeSwitcher.chooseTheme()` 同步更新 `<meta name="theme-color">` 為 `#090B10`（Dark）或 `#F5F0E8`（Light）。

### H9. 提升過小字級（5–9px）與行動端觸控熱區
- **目標檔案**：`app/globals.css:6, 12-14`、`app/portfolio-theme.css:281-287, 470-471, 513, 1141`、`app/theme-colors.css:23, 188-192`
- **作法**：
  - 將全站過小的 5px–9px 次要文字、標籤與行動端導覽列提升至可讀底線（至少 `11px–12px`）。
  - 行動端 `.topbar nav > a`、`.theme-switcher button`、`.project-modal-nav` 補齊點擊熱區（高度 ≥ `40px–44px`），行動端導覽列以合理間距換行或水平捲動避免擠壓字級。

### H10. 解除 `.editorial-project-info` 固定高度裁切
- **目標檔案**：`app/portfolio-theme.css:302-328`
- **作法**：
  - 將 `.editorial-project` 改為 `grid-template-rows: auto 1fr;`、`.editorial-project-info` 改為 `min-height: 122px; height: auto; overflow: visible;`（手機 `min-height: 100px`），避免雙語標題、客戶資訊或瀏覽器字體放大時內容被裁切。

---

## Phase 3：Medium（互動品質、URL 狀態、動畫效能與表單強化，M1–M12）

- **M1（`aria-live` 精準化）**：將 `aria-live="polite" aria-atomic="true"` 從 `app/portfolio-grid.js:231` 的整塊 Grid 移至第 227 行 `.portfolio-count`；為 `app/admin/page.js:22-23` 錯誤訊息加 `role="alert"`；讓 `app/admin/project-form.js:91` 的狀態 `<p aria-live="polite">` 常駐 DOM。
- **M2（URL 同步狀態）**：於 `app/portfolio-grid.js` 透過 `useSearchParams` / `history.replaceState` 同步 `?category=<slug>` 與 `?project=<slug>`，支援重整保留、直接分享與瀏覽器上一頁關閉彈窗。
- **M3（消除低效動畫與 `transition: all`）**：清理 `app/globals.css:6, 39`（`.project-view` 改明確屬性、底線動畫改 `transform: scaleX()`、移除 `gap`/`padding` 動畫與常駐 `will-change`）、`app/portfolio-theme.css:179-180`（移除 `letter-spacing` 動畫）與 `583`（移除 `aspect-ratio` 動畫改以 `transform` 呈現）。
- **M4（焦點可見性與防裁切）**：`app/globals.css:73`、`app/dark-theme.css:296-301` 表單改 `:focus-visible` 並保留高對比相容 `outline`；`app/portfolio-theme.css:415-416` `.hero-wall-tile:focus-visible` 改 `outline-offset: -2px` 避免被 `overflow: hidden` 裁切。
- **M5（觸控與捲動邊界）**：`.project-modal-body` 與 `.cms-edit[open] > .cms-project-form` 補 `overscroll-behavior: contain`；按鈕／連結補 `touch-action: manipulation` 與品牌色 `-webkit-tap-highlight-color`；彈窗 backdrop 補 `env(safe-area-inset-*)`；檢視並修正 `100vw` 全寬區塊在捲軸環境的邊緣裁切。
- **M6（`<Link>` 與 `↗` 符號紀律）**：站內連結（`app/page.js:45, 170, 325`、`app/portfolio-grid.js:254`、`app/youtube/page.js:70`、`app/brand-collaborations/page.js:79`）改用 Next.js `<Link>`；站內連結與表單按鈕移除 `↗`（改 `→` 或純文字），僅外部 `target="_blank"` 連結保留 `↗`。
- **M7（ARIA 與裝飾符號清理）**：全站裝飾箭頭／星號補 `aria-hidden="true"`；修正泛型 `<div>` 上的 `aria-label`（改 `<section>` 或補 `role`）；`/youtube` 與 `/brand-collaborations` 的 `<nav>` 補 `aria-label`；相簿縮圖列改用 `role="group"`＋`aria-current="true"`。
- **M8（後台表單強化）**：補齊 `spellCheck={false}`（`email`、`slug`、`video_urls`）、`autoComplete="off"`（非驗證欄位）、`inputMode="numeric"`（`view_count`）、未存檔 `beforeunload` 提醒、具體 loading 文案（`"Uploading…"` / `"Saving…"`＋spinner）與 `<option>` 主題配色。
- **M9（影片無障礙）**：卡片預覽用靜音 `<video>` 補 `aria-hidden="true" tabIndex={-1}`；`app/projects/[slug]/page.js:47` 影片區預留字幕 `<track>` 或文字說明支持。
- **M10（`ViewCounter` SSR 友善化）**：`app/brand-collaborations/view-counter.js:14` 初始值改為 `target`，進入視口後再執行滾動動畫，避免 SSR／無 JS 顯示 `0+`。
- **M11（觸控提示與缺失 Hover 補齊）**：`@media (hover: none)` 顯示 `.editorial-view`；補齊 `.cms-edit summary`、`.hero-bottom a`、`.back-top` 的 `:hover`／`:focus-visible` 樣式；修正 `.youtube-card-media` hover 縮放差異。
- **M12（Flex 斷行保護）**：為 `.collab-wall-caption h3`、`.project-modal-kicker`、`.cms-project-row > div` 補 `min-width: 0; overflow-wrap: break-word;`，`.project-modal-close` 補 `flex-shrink: 0`。

---

## Phase 4：Low（微排版、在地化格式、文案與 CSS 整潔，L1–L9）

- **L1–L2**：為 `.collab-reel-count`、`.portfolio-count`、`.project-modal-counter`、`.content-stat strong`、`.cms-counts strong`、日期欄補 `font-variant-numeric: tabular-nums`；為標題 `h1, h2, h3` 補 `text-wrap: balance`。
- **L3–L5**：統一彎撇號 `’`、`50\u00A0MB`／`15\u00A0MB` 不斷行空白、Placeholder `…` 格式；以重用的 `Intl.NumberFormat` 取代動畫幀 `.toLocaleString("en-US")`；將 `app/data.js:15-22` 影片時間改為 ISO 日期並用 `Intl.DateTimeFormat` 格式化；於 `LUCY PORTFOLIO®` 及社群 handle 加上 `translate="no"`。
- **L6–L8**：移除不可點擊的 `.experience-row`／`.skill` 假互動箭頭與 hover 位移；空資料時不渲染空的 `.detail-meta`／`.detail-gallery`／`.project-modal-meta` 容器；統一專案與技能標題為 Title Case，移除 `app/data.js:1` 未使用的 `portfolioUrl`。
- **L9**：清理重複與過時的 CSS 規則、消除不必要 `!important`；精簡 Hero 動態牆過多 Tab 停靠點；以 `html[data-theme]` CSS 狀態消除 `ThemeSwitcher` 首幀閃爍。

---

## 驗證與驗收計畫

1. **建置驗證**：執行 `npm run build` 確認編譯與靜態檢查零錯誤。
2. **雙主題視覺檢查（桌面 1440px ＋ 手機 390px）**：
   - 依序檢視 `/`、`/youtube`、`/brand-collaborations`、`/projects/[slug]`、`/admin` 的 **Dark Mode** 與 **Light Mode**。
   - 確認 Light Mode 所有連結平時為黑字、hover／focus 轉酒紅，實心酒紅底一律白字，縮圖無濃酒紅遮罩。
   - 確認 Dark Mode 與 Light Mode 縮圖 hover 皆還原 `filter: none`，且模擬 `(hover: none)` 觸控裝置無永久模糊。
3. **鍵盤與無障礙實測**：
   - `Tab` 測試 Skip Link、分類篩選、Hero 暫停動畫按鈕。
   - 開啟作品詳情彈窗 → 驗證焦點入內 → `Tab`／`Shift+Tab` 循環不穿透 → `ArrowLeft`/`ArrowRight` 切換相簿 → `Esc` 關閉後焦點回到原按鈕。
   - 後台測試刪除專案彈出確認視窗，取消不刪除、確認後正常刪除。
4. **偏好設定與效能驗證**：
   - 開啟 `prefers-reduced-motion: reduce` 驗證所有動畫停止、數值直接呈現。
   - 確認 Network 無阻塞 Google Fonts `@import`，且主要圖片無 CLS 位移。
