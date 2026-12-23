# 霓虹蛇 · 武装远征

开放竞技场日漫机甲战蛇。玩家自由移动，蛇身按路径尾随，每节拥有独立装甲血量。普通节默认发射轻型副炮，武器节负责主力输出。按住冲刺可用蛇头撞穿敌群。R2 加入 18 枚机甲核心芯片与 14 种武器 Lv3/Lv5 特化分支。

本版本是 Vite + TypeScript + PixiJS 纯静态网页，可直接部署到 GitHub Pages 子路径 `/neon-snake-expedition/`。

## 玩法要点

- **冲刺撞击**：按住冲刺用蛇头撞敌人，会造成伤害和击退；把敌人撞到墙上有额外伤害，也能撞碎护墙。
- **盘踞护盾**：按住盘踞，身体收拢成一团，护盾罩住全身挡弹。护盾会自然消耗，挨打掉得更快；盘踞时武器停火，破盾后有 1.7 秒破绽。迫击炮、自爆虫和水蛭专门对付久盘不动的蛇。
- **蓄力出击**：盘好后松开就朝瞄准方向弹出，挡下的子弹越多越强，满蓄力落点有爆震。出击能撞碎护墙。冲刺靠能量持续撞人，出击靠挡弹换一次爆发。
- **可交互地形**：水面减速并让目标潮湿，潮湿目标会被电击武器连锁，也能被冰冻武器冻成冰面；草丛能隐蔽，也会被点燃蔓延；护墙挡双方子弹，可以撞碎；爆燃罐会连锁爆炸。
- **敌人节拍**：每波按“试探、施压、高潮、喘息”推进，敌人以小队入场，招式都有预警。水蛭会附在蛇节上让武器停火，要靠冲刺或出击甩掉；迫击炮手逼你换位；干扰者压制附近武器。
- **构筑取舍**：武器位从 7 个起，每击败一名首领加 1，最多 13 个。升级可以重掷，也可以跳过换金币；契约牌给强力增益，同时带永久代价。

数值集中在 `src/config/coil.ts`（盘踞与出击）、`src/config/threat.ts`（难度、小队、契约）、`src/config/terrain.ts`（地形）和 `src/config/juice.ts`（每种武器的手感）。

## 本地开发

```bash
npm ci
npm run dev
```

构建与测试：

```bash
npm test
npm run build
npm run preview
npx playwright install chromium
npm run test:e2e
```

## 操作

| 操作 | 键位 |
| --- | --- |
| 八向移动 | `W` `A` `S` `D` 或方向键 |
| 鼠标指向 | 移动鼠标后自动转向，右键可开关 |
| 冲刺 | 按住空格或 Shift |
| 盘踞 | 按住鼠标左键（朝鼠标瞄准）或 `F`（朝移动方向瞄准） |
| 蓄力出击 | 盘好后松开 |
| 超频齐射 | `Q` |
| 护盾脉冲 | `E` |
| 大招 | `R` 或鼠标右键 |
| 休整时开始下一波 | `N` |
| 暂停 | `P` 或 `Esc` |
| 静音 | `M` |

手机使用虚拟摇杆和右侧按钮；按住“盘踞”时用左摇杆瞄准，松开出击。补给站支持拖拽或点选交换蛇节。

## 存档

启动时读取 `neonSnakeArmed_v3`。若只有旧版 `neonSnakeArmed_v2`，会把蛇魂、已解锁角色、进化树、统计和究极进化记录迁移到 v3，并保留原来的 v2 数据。

## 分层素材热替换

把透明底 PNG 或 WebP 按 `public/assets/manifest.json` 的路径放入 `public/assets/`：

- `heads/` 五条蛇头
- `hulls/` 普通、重甲、武器、究极底胚
- `overlays/` 战损与瘫痪覆盖层
- `turrets/` 14 基础武器与 7 究极炮台，炮口朝右
- `bosses/` 五名首领
- `cutins/` 大招与合体演出

放入文件后运行 `node scripts/write-present.mjs`，或直接执行 `npm run build`，会自动更新 `present.json`。未放入文件时，游戏使用程序化赛博机甲分层纹理。

R3 已接入 V2+V3 手绘资源：`enemies/`、`pickups/`、`tiles/`、`hazards/`、`segments/`、`bosses_p2/`、`boss_parts/`、`vfx/`、`bg/`、`props/`。R4 继续接入 V4 精修包：`boss_cutins/`、`auras/`、`decals/`、`projectiles/`。R5 接入 V5 角色与高潮演出包：`bg/title_emblem.webp`、`portraits/`、`vfx_hi/`。R6 接入 V6 勋章包 `medals/`。R7 接入 V7 战区与结算横幅 `zones/`、`bg/victory_banner.webp`、`bg/defeat_banner.webp`，全库 144 枚手绘 WebP。全部 URL 走 `import.meta.env.BASE_URL`，兼容 GitHub Pages 子路径。无尽模式、成就勋章、荣耀评级、无障碍设置与首局引导标志写入 `neonSnakeArmed_v3`，旧档缺字段时自动补默认值。R8 锁定首页 3:4 立绘、升级三选一去重、Boss 部位耐久条、连击播报与章节首刷免费刷新。R9 修复微引导与右上 Combo HUD 遮挡，接入智能战区权重、Combo 金币档、电磁风暴存活补正、结算构筑速览与技能就绪脉冲。R10 接入每日挑战 Seed、四章可交互机关、武器/芯片详情速查，以及 V8 机关与每日徽章 `webp/props/`、`webp/medals/medal_daily.webp`。R11 接入精英突变、高危赏金、擦弹极限闪避、超限融合演出，以及 V9 突变光环、赏金徽章与融合横幅，全库 156 枚手绘 WebP。R12 接入机库核心协议、四章动态天气粒子、战后伤害战报、转向手感档位与低血量预警。R13 收口首屏预热、音频淡入淡出、触控反馈与 V10 协议勋章/弱点准星，当时全库 161 枚手绘 WebP（现为 159 枚）。R14 打磨黄金前 3 分钟选角反馈、首次捷报、Boss 进场/二阶段演出、切后台暂停、连点防双扣、损坏存档回退与结算战报复制。

## GitHub Pages

推送到 `main` 后，`.github/workflows/deploy-pages.yml` 会执行 `npm ci`、`npm test`、`npm run build`，并发布 `dist/`。仓库 Pages 源需设为 GitHub Actions。
