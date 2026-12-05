# 部署到 GitHub Pages

網站由 `.github/workflows/deploy.yml` 自動 build，然後部署到 GitHub Pages。

## 什麼時候會部署

- push 到 `main`：用這個 commit 重新 build 並部署。
- 每天 05:17 UTC 排程跑一次：重新抓 YouTube 觀看數，再 build 並部署。
- 也可以在 GitHub 的 Actions 頁籤手動執行（`workflow_dispatch`）。

每次部署都會先跑 `npm test`。有任何一個測試沒過，這次部署就停下來，不會 build，也不會發布，網站維持上一版。所有用 `scripts/ci-build.sh` build 的部署都一樣。

測試過了以後才跑 `scripts/refresh-youtube.mjs`，所以網站上的觀看數是當天的數字。抓到的數字只用在那一次 build，不會 commit 回 repo。repo 裡的 `src/data/youtube.json` 要在本機跑 `./scripts/site refresh-youtube` 才會更新。

YouTube 全部抓不到時，build 會用 repo 裡現有的數字照常部署，並在 Actions 的紀錄裡留一個 warning。

## 第一次設定（只要做一次）

1. 在 GitHub repo 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
2. 選擇性：在 **Settings → Secrets and variables → Actions** 新增 secret `PRIVATE_PATTERNS`，內容跟本機的 `.private-patterns` 一樣，每行一個不能出現在網站上的字串。沒設的話，部署照常進行，只是 CI 不會做個資字串檢查。

## build job 的步驟

1. **Check out**：取出 repo。
2. **Refresh YouTube counts and build**：在固定版本的 node image 裡跑 `scripts/ci-build.sh`，依序執行 `npm ci`、`npm test`、更新觀看數、`npx astro build`。這一步拿不到 `PRIVATE_PATTERNS`，因為 `npm ci` 會執行依賴套件的 install script，而且這時有網路。
   - `npm test` 排在更新觀看數之前，所以測試檢查的是 repo 裡 commit 的 `src/data/youtube.json`，不是剛抓到的數字。
   - 這個 image 裡沒有 `git`。需要 `git` 的測試（`tests/function/pre-commit.test.mjs`）會自己跳過，在摘要的 `skipped` 裡顯示，原因寫 `git not installed`。
   - 測試沒過時，`npm test` 回傳 1，script 馬上結束，後面的步驟都不會跑。
3. **Private patterns**：把 secret 寫到 `$RUNNER_TEMP/private-patterns`，不寫進 checkout，log 只印行數。沒設 secret 時留一個 warning。
4. **Verify**：另開一個 container 跑 `node scripts/verify.mjs`。這個 container 沒有網路（`--network none`），checkout 以唯讀掛載，patterns 檔以唯讀掛在 `/secrets/private-patterns`，並用 `PRIVATE_PATTERNS_FILE` 指過去。`verify.mjs` 只用 Node 內建模組，不載入任何 npm 套件。
5. **Upload the site**：上傳 `dist/`，交給 deploy job 部署。

本機的 `npm run verify` 跟以前一樣，讀的是 repo 根目錄的 `.private-patterns`。

## pattern 的寫法

pre-commit hook 用 `grep -E` 比對，`verify.mjs` 用 JavaScript 的 `RegExp` 比對。兩邊的語法不完全一樣，所以 pattern 只能用兩邊讀起來意思相同的寫法：

- 一般字元。中文等非 ASCII 字元只能照字面寫，後面不能接 `?`、`*`、`+`、`{n}`。
- `.`、`^`、`$`、`|`、`( )`、`?`、`*`、`+`、`{n}`、`{n,m}`（n、m 最大 255）。
- 方括號，例如 `[- ]`、`[0-9]`、`[^a-z]`。裡面不能有反斜線，也不能用 `[:space:]` 這類寫法。只能放 ASCII 字元，範圍只能在 `0-9`、`a-z`、`A-Z` 之內。
- 反斜線只能放在一個標點符號前面，讓它變成一般字元，例如 `\.`、`\+`、`\(`。

不能用 `\s`、`\d`、`\w`、`\b` 這類寫法，也不能用 `\1` 這種 backreference、`(?` 開頭的 group、`*?` 這種 lazy 量詞，以及 `a|`、`()` 這種空的選項。分隔符號可能是空白或 `-` 時，寫成 `[- ]?`，例如 `0900[- ]?000[- ]?000`。完整規則寫在 `.private-patterns.example` 的開頭。

比對時不分大小寫，而且檔案是一行一行比對的，所以 `^`、`$` 代表一行的開頭和結尾。

有一行不符合規則時，`verify.mjs` 只印行號，例如 `private pattern #3: unsupported syntax`，然後以 exit 1 結束，不會印出 pattern 內容。pre-commit hook 讀不懂 pattern 檔時會擋下 commit，請你跑 `./scripts/site verify` 找出是哪一行。

## 部署因為測試沒過而停下來時

先在本機跑 `./scripts/site test`，看是哪個測試沒過。

- 頁面快照（`tests/integration/snapshots.test.mjs`）沒過，代表某一頁顯示的文字、連結或圖片跟 `tests/snapshots/` 裡記錄的不一樣。錯誤訊息會列出前 20 行不同的地方，`-` 是快照裡的，`+` 是現在頁面上的。
- 如果這個改變是你要的，跑 `UPDATE_SNAPSHOTS=1 ./scripts/site test` 更新快照，再用 `git diff tests/snapshots/` 一行一行看過，確定只有你預期的改變，才 commit。
- 如果不是你要的，就是頁面被改壞了，修程式，不要更新快照。

觀看數和 `/youtube/` 的「UPDATED」日期在快照裡會換成 `<count>` 和 `UPDATED <date>`，所以更新觀看數不會讓快照測試失敗。

## workflow 的權限

- build job 只有 `contents: read`，checkout 時不保留 token（`persist-credentials: false`）。
- 只有 deploy job 有 `pages: write` 和 `id-token: write`。
- 每個 action 都鎖在 commit SHA，後面註解寫的是對應的版本。

## 要知道的限制

- private repo 要付費方案才能用 GitHub Pages。
- public repo 如果 60 天沒有任何活動，GitHub 會自動停用排程。這時到 Actions 頁籤重新啟用就好。
- 網址是 `https://wss627.github.io/`。repo 名稱就是 `wss627.github.io`，所以不需要設定 `base`。
