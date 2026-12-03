# 部署到 GitHub Pages

網站由 `.github/workflows/deploy.yml` 自動 build，然後部署到 GitHub Pages。

## 什麼時候會部署

- push 到 `main`：用這個 commit 重新 build 並部署。
- 每天 05:17 UTC 排程跑一次：重新抓 YouTube 觀看數，再 build 並部署。
- 也可以在 GitHub 的 Actions 頁籤手動執行（`workflow_dispatch`）。

每次部署都會先跑 `scripts/refresh-youtube.mjs`，所以網站上的觀看數是當天的數字。抓到的數字只用在那一次 build，不會 commit 回 repo。repo 裡的 `src/data/youtube.json` 要在本機跑 `./scripts/site refresh-youtube` 才會更新。

YouTube 全部抓不到時，build 會用 repo 裡現有的數字照常部署，並在 Actions 的紀錄裡留一個 warning。

## 第一次設定（只要做一次）

1. 在 GitHub repo 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
2. 選擇性：在 **Settings → Secrets and variables → Actions** 新增 secret `PRIVATE_PATTERNS`，內容跟本機的 `.private-patterns` 一樣，每行一個不能出現在網站上的字串。沒設的話，部署照常進行，只是 CI 不會做個資字串檢查。

## workflow 的權限

- build job 只有 `contents: read`，checkout 時不保留 token（`persist-credentials: false`）。
- 只有 deploy job 有 `pages: write` 和 `id-token: write`。
- 每個 action 都鎖在 commit SHA，後面註解寫的是對應的版本。

## 要知道的限制

- private repo 要付費方案才能用 GitHub Pages。
- public repo 如果 60 天沒有任何活動，GitHub 會自動停用排程。這時到 Actions 頁籤重新啟用就好。
- 網址是 `https://wss627.github.io/`。repo 名稱就是 `wss627.github.io`，所以不需要設定 `base`。
