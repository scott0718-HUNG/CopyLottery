# 社團抽獎系統（非官方重製）

以 Next.js 重現 [台灣 EduAI 教師方舟社團抽獎系統](https://qianyi-draw-system.vercel.app/) 的本機網站，方便研究與自行修改。本專案為非官方重製，與原網站及其營運者無隸屬關係。

## 功能

- 從 Google 試算表 CSV 匯入名單，或手動貼上參加者
- 設定排除名單、獎項與數量
- 執行抽獎、重抽、確認得獎者並檢視結果
- 在瀏覽器本機儲存及管理名單範本
- 支援桌面和手機版面

## 本機執行

需求：Node.js 24 或更新版本。

```powershell
npm.cmd install
npm.cmd run dev
```

接著在瀏覽器開啟 http://localhost:3000 。停止伺服器請在 PowerShell 按 `Ctrl+C`。

PowerShell 若封鎖 `npm` 指令，使用 `npm.cmd` 可避免修改執行原則。

## 專案檢查

```powershell
npm.cmd run check
```

## 技術

Next.js 16、React 19、TypeScript、Tailwind CSS 4。

## 來源與權利

原網站的名稱、商標、文字及圖像資產屬於其各自權利人。本專案沿用的網站複製器範本程式碼附有 MIT 授權，詳見 [LICENSE](./LICENSE)；該授權不代表第三方品牌或圖像資產也採用 MIT 授權。若要公開部署或商業使用，請先確認所用素材的權利。
