# 本機開發與測試

這個網站正在從 Next.js（`app/`）搬到 Astro（`src/`）。搬遷期間兩個版本放在同一個 repo 裡，所有指令都透過 `./scripts/site` 在 container 裡執行。電腦上不用另外裝 Node.js。

## 要安裝的東西

- Git
- Docker Desktop 或 Podman，裝一個就好

`./scripts/site` 會自動找可用的 container engine，先找 Docker，再找 Podman。想指定的話，可以設 `SITE_ENGINE=docker` 或 `SITE_ENGINE=podman`。

macOS 內建的 bash 3.2 就能跑這個 script，不用另外升級。

## 第一次使用

```sh
git clone <repo 網址>
cd <repo 資料夾>
./scripts/site setup
./scripts/site dev
```

`setup` 會做三件事：

1. 把 Git hooks 指到 `.githooks/`（`git config core.hooksPath .githooks`）。
2. 用 `container/Dockerfile` build container image。第一次比較久，之後只要 Dockerfile 沒改就不會重 build。
3. 在 container 裡跑 `npm ci`。

接著打開 http://127.0.0.1:4321 就能看到網站。

## 所有指令

| 指令 | 做什麼 |
| --- | --- |
| `./scripts/site setup` | 第一次設定：Git hooks、container image、`npm ci` |
| `./scripts/site dev` | Astro 即時預覽，網址 http://127.0.0.1:4321，按 Ctrl+C 停止 |
| `./scripts/site build` | 把 Astro 網站 build 到 `dist/` |
| `./scripts/site preview` | 先 build，再用正式上線的 `site` 和 `base` 設定，在 http://127.0.0.1:4322 提供 `dist/` |
| `./scripts/site verify` | 上線前的檢查：build 後檢查壞掉的內部連結、圖片、對外請求和個資字串。有問題就回傳 1 |
| `./scripts/site test` | 跑 `npm test`：unit、function、data 和 integration 測試，包括頁面快照。integration 測試會把網站 build 到 `.test-build/` 底下，跑完就刪掉，不會動到 `dist/`，也不需要網路。見下方「測試與頁面快照」 |
| `./scripts/site refresh-youtube` | 抓 YouTube 觀看數寫進 `src/data/youtube.json`，並下載缺少的縮圖。需要網路，見下方「YouTube 觀看數」 |
| `./scripts/site shots` | 幫 Astro 網站的每一頁截桌機寬（1440）和手機寬（390）的圖，淺色和深色各一張 |
| `./scripts/site shots legacy` | 在同一個 container 裡 build 並啟動舊的 Next.js 網站，截一樣的圖，截完自動關掉 |
| `./scripts/site clean-deps` | 刪掉放 `node_modules` 的 container volume，下次執行任何指令時會重新 `npm ci` |
| `./scripts/site shell` | 進入 container 的 shell |
| `./scripts/site help` | 列出所有指令 |

回傳值：`0` 代表成功，`1` 代表有檢查沒過，`2` 代表指令用錯或環境有問題（例如找不到 container engine）。

`shots legacy` 跑舊網站時，不會帶 Supabase 的設定，所以只會顯示 `app/data.js` 裡的內容。

## YouTube 觀看數

build 本身從不連網，只讀 repo 裡已經 commit 的檔案。要更新觀看數，另外跑：

```sh
./scripts/site refresh-youtube
git diff src/data/youtube.json src/assets/youtube/
```

這個指令在 container 裡跑 `npm run youtube:refresh`（`scripts/refresh-youtube.mjs`），需要網路。它會：

1. 從 `app/data.js` 找出所有 YouTube 影片 id，並列出來。
2. 對網站有顯示觀看數的影片（`featuredBrandCollaborations` 裡的 YouTube 連結），一支一支抓 YouTube 的影片頁，每支最多等 10 秒，解析方式跟舊網站的 `lib/youtube.js` 一樣。
3. `src/assets/youtube/` 裡沒有縮圖的 id，下載 `hqdefault.jpg`，確認是 JPEG 後存檔，並加進 `manifest.json`。

`src/data/youtube.json` 的內容：

```json
{
  "counts": {
    "<影片 id>": { "fetched": "<第一次抓到這個數字的時間，ISO 格式；沒抓過是 null>", "views": 16481 }
  },
  "updated": "<最後一次有數字變動的日期，YYYY-MM-DD，/youtube 頁的 UPDATED 顯示這個>"
}
```

- 某支影片抓失敗時，保留它上一次的數字，不會變成 0 或 null。
- 數字都沒變時，檔案一個 byte 都不會動，所以每日排程沒有新數字就不會產生 commit。
- 檔案裡沒有的影片，網站顯示 `app/data.js` 裡的 `view_count`。`updated` 沒有時，顯示 `youtubeLastUpdatedIso`。
- 回傳值：`0` 至少抓到一個數字，或沒有要抓的影片；`3` 全部都抓失敗，檔案維持原樣；`2` 參數用錯。
- 最後一行會印出摘要，例如 `refresh-youtube: 5 ok, 0 failed (kept previous), 0 new thumbnails, file unchanged`。

## 測試與頁面快照

每次部署都會先跑 `npm test`。有測試沒過，部署就停下來，網站維持上一版。所以 push 之前，先在本機跑一次 `./scripts/site test`。

`tests/snapshots/` 裡每一頁有一個文字檔（`index`、`brand-collaborations`、`youtube`、`404`），記錄那一頁 build 出來後顯示的內容：

- `<title>`、meta description、canonical 和 robots；
- 頁面上看得到的文字，一個區塊一行；
- 每個連結（`[a]`）和每張圖片的 `src` 與 `alt`（`[img]`）。

為了讓同一份內容每次 build 都得到一樣的檔案，有些值會先換掉：

- `/_astro/` 檔名裡的 hash 拿掉；
- 觀看數換成 `<count>`；
- `/youtube/` 的「UPDATED」日期換成 `UPDATED <date>`。

所以跑 `./scripts/site refresh-youtube` 更新觀看數，不會讓快照測試失敗。

你刻意改了頁面內容之後，快照測試會失敗，並列出前 20 行不同的地方。這時更新快照：

```sh
UPDATE_SNAPSHOTS=1 ./scripts/site test
git diff tests/snapshots/
```

commit 之前一定要把 diff 看過一遍，確定只有你預期的改變。不是你預期的改變，代表頁面被改壞了，要修程式，不是更新快照。

沒有安裝 `git` 的環境（例如部署用的 node image），`tests/function/pre-commit.test.mjs` 的測試會跳過，原因寫 `git not installed`，摘要的 `skipped` 會顯示跳過幾個。

## 截圖放在哪裡

- 新網站：`shots/<desktop|phone>-<light|dark>-<頁面>.png`，例如 `shots/desktop-dark-home.png`
- 舊網站：`shots/legacy/<desktop|phone>-<light|dark>-<頁面>.png`

每一頁、每種寬度都會截淺色和深色兩張。`shots/` 已經寫在 `.gitignore`，不會被 commit。

- 新網站目前只有 `home` 和 `404` 兩頁。
- 舊網站截 `/`、`/brand-collaborations`、`/youtube`，再加兩個首頁的 deep link：
  - `/?project=<slug>`：`app/data.js` 第一個作品的彈窗，檔名是 `project-<slug>`。
  - `/?category=<slug>`：`portfolioCategories` 第一個分類的篩選結果，檔名是 `category-<slug>`。
- 不截 `/projects/<slug>`：這個路由只在有 Supabase 時才有內容，沒有 Supabase 時只會顯示 404。
- 要截哪些頁面由 `scripts/pages.mjs` 決定。

截圖的條件是固定的，同一份程式每次截出來都一樣：

- 主題：每次截圖都用全新的 Chromium profile，localStorage 裡沒有存 `lucy-studio-theme`，網站就照 `prefers-color-scheme` 選主題。深色那張加 `--force-dark-mode`，淺色那張不加。新舊網站用同一段主題 script，所以兩邊都適用。
- 動畫：Chromium 加 `--force-prefers-reduced-motion`，共用的 CSS 在這個設定下會關掉動畫。
- 同一頁、同一寬度的淺色和深色截圖如果完全一樣，代表主題沒有套用，`shots` 會回傳 1。

## node_modules 放在 container volume

`node_modules` 不在專案資料夾裡，而是放在名叫 `portfolio-nm-<12 碼 hash>` 的 container volume，掛在 container 裡的 `/site/node_modules`。hash 是用專案資料夾的路徑算出來的，所以同一台電腦上的兩份 clone 不會共用同一個 volume。

這樣做的原因：container 裡裝的是 Linux 版的套件，如果寫進 Mac 上的專案資料夾，會跟 Mac 本機的 `node_modules` 互相衝突。

- `package-lock.json` 有改的話，下一次執行指令時會自動重新 `npm ci`。
- 套件看起來壞掉時，先跑 `./scripts/site clean-deps`，再跑一次原本的指令。
- 專案資料夾裡如果本來就有 `node_modules`，container 會用 volume 蓋過它，不會去動它。

## 個資檢查

把 `.private-patterns.example` 複製成 `.private-patterns`，每行寫一個不能公開的字串（regular expression，不分大小寫），例如電話、地址或客戶名稱。這個檔案已經寫在 `.gitignore`，不會被 commit。

- `pre-commit` hook：要 commit 的內容有符合的字串時，擋下這次 commit。
- `pre-push` hook：push 前跑一次完整的 `./scripts/site verify`。
- `./scripts/site verify`：檢查所有 tracked 檔案和 build 出來的頁面。

## 測試 script 本身

設 `SITE_DRYRUN=1` 時，`./scripts/site` 只會印出要執行的 container 指令，不會真的執行。沒有 container engine 也能檢查參數對不對：

```sh
SITE_DRYRUN=1 SITE_ENGINE=podman ./scripts/site dev
SITE_DRYRUN=1 SITE_ENGINE=docker ./scripts/site dev
```
