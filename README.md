# 圍棋遊戲 GoGoGo

一個 9x9 圍棋網頁遊戲，整合 OpenAI API 提供 AI 對手與著法建議。

## 功能

- **雙人對戰** - 本地兩人輪流下棋
- **電腦對戰** - 玩家執黑，AI 執白自動回應
- **提示功能** - 隨時請求 AI 建議下一步及理由（附繁體中文說明）
- **悔棋** - 撤銷上一步著法
- **通過** - 跳過回合（雙方連續通過則遊戲結束）
- **計分** - 遊戲結束自動計算領地與棋子分數（含 6.5 貼目）
- **AI 思考指示** - AI 下棋時顯示藍色脈動提示，棋盤暫時鎖定
- **通過通知** - 任一方通過時顯示綠色提示框
- **AI 重試機制** - AI 著法無效時自動重試，仍無效才通過

## 技術架構

```
瀏覽器 (index.html + script.js)
    ↓ POST /api/ai-move  /  POST /api/hint
Node.js + Express (server.js)
    ↓ openai.chat.completions.create()
OpenAI API
```

## 安裝

```bash
npm install
```

## 設定

### 1. 取得 OpenAI API Key

1. 前往 [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. 登入或註冊帳號
3. 點擊「Create new secret key」
4. 複製產生的金鑰（格式為 `sk-proj-...`，只會顯示一次）

### 2. 建立 .env 檔案

```bash
cp .env.example .env
```

### 3. 填入金鑰

編輯 `.env`：

```
OPENAI_API_KEY=sk-proj-your-api-key-here
OPENAI_MODEL=gpt-4o-mini
```

> ⚠️ `.env` 已列入 `.gitignore`，不會被提交到版本控制。

### 可用模型

| 模型 | 速度 | 智能 | 費用 |
|------|------|------|------|
| `gpt-4o-mini` | 快 | 普通 | 低（建議） |
| `gpt-4o` | 慢 | 強 | 高 |

## 啟動

```bash
npm start
```

開啟瀏覽器訪問 `http://localhost:3000`

## 遊玩方式

1. 點擊棋盤交叉點落子（黑方先手）
2. 點「**電腦對戰**」按鈕切換 AI 模式，AI 自動執白
3. 點「**提示**」取得 AI 建議，棋盤上會顯示半透明綠圈
4. 點「**通過**」跳過回合
5. 點「**悔棋**」撤銷上一步
6. 點「**重新開始**」重置棋盤

## 測試

```bash
# 單元測試（38 個測試）
npm test

# AI vs AI 自動化測試（需先啟動服務器）
npm start
# 另開終端：
node ai-vs-ai-test.js
```

自動化測試會運行 10 局 AI 對戰，驗證：
- 玩家切換邏輯正確
- Pass 計數正確
- 著法驗證與重試機制
- 遊戲結束條件

## 專案結構

```
├── index.html          # 網頁主體
├── style.css           # 樣式
├── script.js           # 前端遊戲邏輯與 AI 互動
├── game.js             # 純圍棋邏輯（供測試用）
├── server.js           # Express 後端，OpenAI API 代理
├── game.test.js        # 圍棋邏輯單元測試
├── ai.test.js          # AI 整合測試
├── ai-vs-ai-test.js    # AI 自動對戰測試腳本
├── .env                # 環境變數（不進版本控制）
├── .env.example        # 環境變數範本
└── package.json
```
