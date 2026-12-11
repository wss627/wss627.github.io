# LUCY PORTFOLIO® — 3D Interactive Intro Playbook & One-Shot Spec

這份文件完整記錄了本專案 3D 開場動畫的**最終核定視覺規格、關鍵技術參數、避坑指南與一步到位開發流程**。未來若要重製、微調或在新專案中一次做到位，直接參考這份檔案即可，不需要重走試錯過程。

---

## 1. 最終核定的視覺與體驗規格

### 1.1 整體調性與主題預設
- **首次進站預設 Dark Mode**：[Base.astro](../src/layouts/Base.astro) 於無 `localStorage` 紀錄時預設 `data-theme="dark"`，讓深色開場無縫銜接深色首頁；若訪客手動切換淺色模式，則記住偏好。
- **背景與光影**：深海軍黑 `#080B12` 暗棚，只用柔和偏心冷灰藍背光霧氣襯托立體感，**不要加裝飾性 SVG 線條、不要加霓虹外框、不要加平淡的 `HemisphereLight`**。
- **播放與跳過規則**：
  - 使用 `sessionStorage`（key: `lucy-intro-seen`）：**同一分頁工作階段只播一次**（重整或從子頁返回首頁不重複打擾），**關閉分頁／視窗重開會再次播放**。
  - 網址帶有 `?project=` 或 `#hash`（除 `#home`）、或系統開啟 `prefers-reduced-motion` 時自動略過。
  - 測試／展示強制重播：`/?intro=1`；單幀檢視：`/?p=0`、`/?p=0.28`、`/?p=0.69`、`/?p=0.88`。
  - 隨時可點右上角 `Skip Intro →`，且往下滾動前進、往上滾動完整倒帶（GSAP `ScrollTrigger`，`scrub: 0.55`）。

### 1.2 主角方塊：Approved Variation A — Smoked Quartz Frost
- **檔案**：[blooming-cube.js](../src/components/intro/blooming-cube.js)
- **有機圓角幾何**：
  - `RoundedBoxGeometry(2.04, 2.04, 2.04, 14, 0.24)`
  - 多頻率確定性表面微波動（`irregularity: 0.032`）＋輕微手工吹製感肩部不對稱（`asymmetry: 0.048`）＋中心微收斂（`pinch`）。
  - 精緻珠寶盒比例：桌機 `scale = 0.53`、手機 `scale = 0.42`。
  - 正面微蝕刻字標：`LUCY WANG.` / `MULTIDISCIPLINARY CREATIVE`＋極細水平短線（滾動至 `12–22%` 時輕柔淡出）。
- **雙層光學煙燻磨砂玻璃材質（解決「塑膠盒感」的核心配方）**：
  - **Pass 1（`BackSide` 內壁）**：`#6C798C`、`roughness: 0.55`、`opacity: 0.22`、`depthWrite: false` ＋ 微弱背側 Fresnel 散射（`#9AB8DC`、`strength: 0.24`）。
  - **Pass 2（`FrontSide` 外壁）**：低飽和煙燻灰藍 `#AEB8C4`、`roughness: 0.34`、`opacity: 0.34`、`clearcoat: 0.65`、`ior: 1.45`＋程序式極細磨砂 `normalMap` / `roughnessMap`。
  - **Pass 2b（定向 `FrontSide` Fresnel）**：`#CBE0FA`、`strength: 0.62`、`power: 2.35`，隨主光方向明暗分明，創造自然冰霧邊緣高光。
- **高反差暗棚打光（[cube-scene.js](../src/components/intro/cube-scene.js)）**：
  - `PMREMGenerator` 暗棚環境貼圖（背景 `#020408`，只放 5 條窄版冷白／灰藍棚燈條）。
  - 主光 `DirectionalLight('#EEF5FF', 2.3)`、輪廓光 `DirectionalLight('#A8CCF5', 2.1)`、底部柔光 `PointLight('#6B9AE0', 1.4)`。
- **動態手感**：
  - 無重力上下漂浮：`Math.sin(t * 1.25) * 0.22 + Math.sin(t * 0.62) * 0.05`＋輕微呼吸傾角。
  - 靈敏游標視差：阻尼 `0.12`，方塊旋轉 `0.42 / 0.28`、XY 漂移 `0.22 / 0.14`、鏡頭視差 `0.48 / 0.28`。

### 1.3 四階段連續滾動劇本（0% → 100%）
| 進度 | 階段 | 視覺與技術行為 |
|---|---|---|
| `0–18%` | **Smoked Quartz Cube** | 珠寶比例煙燻磨砂玻璃方塊於暗棚中無重力上下漂浮，隨游標靈敏 3D 視差傾斜；底部顯示 `SCROLL TO UNFOLD`＋細線向下箭頭。 |
| `16–42%` | **Direct Cube Dissolution** | **不做紙盒翻蓋、不拆成硬板倒下**。方塊直接從整個表面均勻點亮 4,200 顆極細沙粒藍白星塵，向四周飄散溶解。 |
| `36–72%` | **Cosmic Constellation Icons** | 12 組柔和圓潤的迷你半透明煙燻石英 3D icons（`scale: 0.28` 桌機 / `0.22` 手機）從核心浮出至不同景深軌道，以柔和星點與細緻星光連線串成宇宙星座（[glass-icons.js](../src/components/intro/glass-icons.js)）；桌機支援 3D Raycaster 懸停放大、星線點亮、標籤提示與點擊跳轉對應區塊。 |
| `68–100%` | **Fine Sand Field → Real Homepage** | 所有 3D icons 由表面均勻溶解成極細沙粒藍白星塵流場（[particle-dissolution.js](../src/components/intro/particle-dissolution.js)），同時 `#080B12` 背景遮罩淡出（`84–96%`），無縫顯露真實首頁 [index.astro](../src/pages/index.astro)。 |

### 1.4 12 組柔和圓潤 3D Icons 清單（零硬線框）
- **Photography**：圓角相機、定焦鏡頭、膠囊底片捲、圓角拍立得（`#work`）
- **Video Production**：圓角攝影機（含微閃紅點 REC）、圓角場記板（`#creator`）
- **Graphic Design**：水滴曲面鋼筆筆尖（`LatheGeometry`）、圓角筆電、膠囊滑鼠（`#work`）
- **Travel**：弧線紙飛機（Bezier `ExtrudeGeometry`）、圓角護照、地球儀（`#about`）

---

## 2. 以後「一步到位」的標準開發流程

按以下 6 步順序執行，可以避免 90% 的返工：

1. **開獨立分支、先不動首頁架構**
   - `git checkout -b feat/<name>`，先在獨立預覽頁做視覺確認，通過後再接進 `src/pages/index.astro`。
2. **先定 `DESIGN.md` 與預設主題**
   - 記錄色彩、字體、材質與動態曲線原則，確認首次進站預設 `data-theme="dark"`。
3. **Lookdev 優先（最關鍵！）**
   - **在寫任何動畫前，先做材質與造型檢視頁（如 `/cube-study/`）渲染 2–3 個變體（A/B/C）**，在真實瀏覽器拖曳確認玻璃通透度、灰藍飽和度與打光反差，通過後再往下做動畫。
4. **統一材質語彙開發動畫模組**
   - 嚴格模組化：主體（`blooming-cube.js`）、星座 3D icons（`glass-icons.js`）、表面取樣細沙粒子（`particle-dissolution.js`）、場景與視差（`cube-scene.js`）、GSAP ScrollTrigger 覆蓋層（`PortfolioIntroOverlay.jsx`）。
5. **用真實瀏覽器逐幀截圖驗收（不只看 build 通過）**
   - 每個關鍵節點（`?p=0`、`0.28`、`0.69`、`0.88`）同時截圖桌機（`1440×900`）與手機（`390×844`），肉眼檢查比例、裁切、粒子均勻度與對比度。
6. **無縫整合與全站回歸驗證**
   - 確認預覽頁已從 [sitemap.xml.js](../src/pages/sitemap.xml.js) 排除，執行 `npm run build` 與 `npm test` 確認全站測試零回歸，再依功能建立清楚的 Git commit。

---

## 3. 這次踩過、以後必避的 5 個技術坑

1. **Three.js `MeshPhysicalMaterial.transmission` 容易變成「不透明藍塑膠盒」**
   - 原因：單純 `transmission` 在透明 canvas 或無背景折射物體時，不會畫出方塊自身的背側內壁，加上藍色 `attenuationColor` 與 `HemisphereLight` 會讓方塊看起來像實心藍塑膠。
   - 正解：改用 **Two-Pass 光學玻璃**（`BackSide` 煙燻內壁 ＋ `FrontSide` 低飽和 `#AEB8C4` 細磨砂外壁 ＋ 定向 `FrontSide` Fresnel 邊緣散射）搭配暗棚窄光條 `PMREMGenerator`。
2. **對 `RoundedBoxGeometry` 直接隨機取頂點，粒子會全擠在 8 個圓角**
   - 原因：圓角導角的頂點密度遠高於平面。
   - 正解：使用**三角面積加權重心取樣（area-weighted barycentric sampling）**，粒子就會均勻覆蓋所有平面與導角。
3. **3D Icons 加上 `EdgesGeometry` 會顯得生硬像 CAD 工程圖**
   - 正解：移除硬線框，改用高細分 `RoundedBoxGeometry`、`CapsuleGeometry`、`LatheGeometry` 與圓角 `ExtrudeGeometry`，線條立刻變得柔軟雕塑感。
4. **粒子過大像圓點而非星塵細沙**
   - 正解：大幅提高粒子密度（方塊 4,200 顆／每個 icon 320 顆）並把粒徑壓到 `0.36–1.27`、shader `distScale = 12.5`，就能呈現細碎沙粒感。
5. **首頁滾動軌道結束時與 `.page-shell` 之間出現空隙**
   - 正解：首頁滾動軌道設 `height: 420vh; margin-bottom: -100vh;`，`ScrollTrigger` 設 `start: 'top top', end: 'bottom bottom'`，當進度到 `100%` 時真實首頁剛好精準對齊視窗頂端。

---

## 4. 未來可直接貼給 AI 的「一步到位 Prompt 範本」

```text
請先閱讀 docs/INTRO_ANIMATION_PLAYBOOK.md 與 DESIGN.md，
在新的 git branch 上依文件中的「Approved Variation A — Smoked Quartz Frost」材質規格、
雙層光學玻璃配方、三角面積加權極細沙粒粒子溶解、12 組柔和圓潤宇宙星座 3D icons、
GSAP ScrollTrigger 單一滾動進度控制與首頁預設 Dark Mode 規範進行實作。

開發規則：
1. 若要調整方塊材質或造型，先在 /cube-study/ 出 3 款變體截圖確認，通過再套用至主動畫。
2. 全程不更動既有作品集內容與路由結構，預覽頁須排除於 sitemap.xml。
3. 每個關鍵進度（0%、28%、69%、88%）皆須在瀏覽器實測桌機 1440x900 與手機 390x844 截圖驗證，並通過 npm run build 與 npm test。
```
