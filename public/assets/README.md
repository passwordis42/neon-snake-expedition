# 分层素材热替换

把透明底 PNG 或 WebP 按 `manifest.json` 的路径放入本目录即可替换程序化贴图，无需改代码。

战斗主素材采用透明底 WebP。v9.4.0 已同名替换 21 张炮台贴图和武器箱，蛇头与蛇节保持原画。

- 蛇头 256×256，朝右 0°
- 蛇节 / 基础炮台 192×192
- 究极炮台 256×256
- 武器箱 `pickups/crate.webp` 128×128，箱盖朝上，正向显示
- Boss 512×512
- Cut-in 960×540（16:9，无字）

规范：
- 正俯视，炮口朝右 0 度
- 旋转中心 `(0.5, 0.5)`
- 战场显示尺寸：蛇头约 58px，普通节约 36px，武器节约 42px，重甲节约 46px，究极节约 54px，炮台 33–57px（挂载位置和炮口见 `src/engine/weaponView.ts`），武器箱 46px，Boss 130–160px

未放入文件时，游戏会用离屏 Canvas 生成赛博机甲赛璐璐分层纹理。

V2 分层热替换槽（文件尚未放入时继续走程序化贴图，放入即自动热替换，零 404）：

- `enemies/`：grunt, runner, shooter, splitter, mini, tank, bomber, ghost, charger, summoner, sniperE, worm, goldbug, shielder, medicDrone
- `pickups/`：apple, xp, coin, crate, relic, portal
- `tiles/`：ch1_neon, ch2_lava, ch3_void, ch4_waste
- `hazards/`：barricade, boost_pad, lava_vent, warp_gate, emp_tower, supply_station
- `segments/`：tail_thruster, seg_joint

旧路径 `floors/`、`hazards/cover` 等仍可用；若同时放入 V2 路径，优先使用 V2。
