# 聚一局 · DesktopGame

简约风的朋友聚会桌游与酒局平台，兼顾 **线上联机派对房** 与 **线下单机放桌面** 两种场景。免登录、4 位房间号 / 二维码扫码秒进。

## 已上线 9 款游戏

### 酒局聚会专区（支持单机放桌面 + 线上联机）
1. **小姐牌（Miss Card）**：国内酒桌/KTV 经典 52 张扑克酒令，支持 KTV 经典版/温和版、实时追踪当前「小姐」与「神经病」、一键喊小姐陪喝、4/5/8 随身道具发动及 13 张酒令自由编辑。
2. **大话骰（Liar's Dice）**：线上暗骰叫点/开盅（支持 1–8 颗数量调节、1 点万能破斋 & 人机补位），线下提供真实 3D 摇骰桌与盖盅暗摇模式。
3. **炸弹轮盘（Bomb Grid & Wheel）**：雷区排雷 + 自定义惩罚命运转盘双模式，踩雷自动触发无剧透惩罚转盘与实时中雷率进度条。
4. **我有你没有 / 谁最可能**：朋友/日常/情感/打工多题库，支持自认记杯、匿名投票开票与现场即兴出题。
5. **斗牛（Niu Niu）**：酒桌极简拼牛（通比垫底喝 / 轮流坐庄），线下提供随身五张牌搓牌亮牌模式。

### 朋友桌游专区（支持人机补位 + 一键联动「🍺 喝酒惩罚模式」）
6. **色彩快打（Color Clash）**：UNO 风格卡牌，支持叠 +2/+4、7 换手/0 传手房规与快打宣言抓包。
7. **酒馆吹牛牌（Liar's Tavern）**：A/K/Q + 万能 Joker 暗出质疑，落败扣动 6 发左轮并触发罚酒。
8. **文字麻将（Word Mahjong）**：精选日常/恋爱/打工/酒桌汉字牌池，支持 8 字快局与 14 字标准局、拖拽/点选排句、摸牌/捡牌与全桌投票裁定胡牌。
9. **德州扑克（Texas Hold'em）**：标准无限注朋友局，完整 10 级牌型与主边池结算、实时当前成牌提示、一键补码、人机陪练，支持「弃牌 1 口 / 摊牌输 2 口 / 爆仓半杯」或「线下自定惩罚」。

## 技术架构

- **Monorepo**：`packages/shared`（前后端共享的纯 TypeScript 权威状态机与喝酒惩罚中间件）+ `apps/server`（Node.js + Express + Socket.IO）+ `apps/web`（React 19 + Vite + Tailwind CSS v4，按游戏懒加载分包）

## 本地开发

```bash
npm install
npm run dev
```

前端运行在 `http://localhost:5173`，后端运行在 `http://localhost:3000`。

## 生产构建与运行

```bash
npm run build
PORT=3000 npm start
```

## 服务器一键部署（Docker / Node）

```bash
curl -fsSL https://raw.githubusercontent.com/yurenwym/desktopgame/main/deploy/deploy.sh | bash
```
