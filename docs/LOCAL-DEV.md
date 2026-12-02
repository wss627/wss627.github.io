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
| `./scripts/site shots` | 幫 Astro 網站的每一頁截桌機寬（1440）和手機寬（390）的圖，淺色和深色各一張 |
| `./scripts/site shots legacy` | 在同一個 container 裡 build 並啟動舊的 Next.js 網站，截一樣的圖，截完自動關掉 |
| `./scripts/site legacy` | 跑舊的 Next.js 網站，網址 http://127.0.0.1:3000，按 Ctrl+C 停止。只在搬遷期間使用 |
| `./scripts/site clean-deps` | 刪掉放 `node_modules` 的 container volume，下次執行任何指令時會重新 `npm ci` |
| `./scripts/site shell` | 進入 container 的 shell |
| `./scripts/site help` | 列出所有指令 |

回傳值：`0` 代表成功，`1` 代表有檢查沒過，`2` 代表指令用錯或環境有問題（例如找不到 container engine）。

`legacy` 和 `shots legacy` 跑舊網站時，不會帶 Supabase 的設定，所以只會顯示 `app/data.js` 裡的內容。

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
