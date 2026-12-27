# 赛博蛇 · 场景音乐表

v9.36.0 起，点首页右上角「OST」可进入原声带。收录机库 4 首、战区 7 首、首领 10 首、异界 4 首，合计约 47 分钟。四段 ST 提示音只在相应事件发生时播放。曲目清单见 [ostCatalog.ts](../src/ui/ostCatalog.ts)。

试听沿用当前音乐音量。拖动试听音量只对这次收听生效。若已关闭游戏声音或背景音乐，点播放才会出声。若音乐音量为零，先调高试听音量，再点播放。退出后保留原来的静音和音量设置。

v9.19.0 起，正式 MP3 位于 `public/audio/ost/`。波数使用玩家看到的编号。战斗曲按异界、首领、特殊战区、普通地图的优先顺序选择。无尽从总第 21 波开始，每 20 波重复地图，每 25 波重复首领序列。首领本体进入第二阶段后，从同组的 -1 切到 -2。

| 文件 | 曲名 | 时长（秒） | 触发位置 |
| --- | --- | ---: | --- |
| T00.mp3 | Hangar Wake | 110.52 | 远征启动 · 主菜单与返回首页 |
| M01.mp3 | Neon Overpass | 94.80 | 霓虹高架城 · 第 1–4 波 |
| M02.mp3 | Molten Foundry March | 124.80 | 熔岩锻造厂 · 第 6–9 波 |
| M03.mp3 | Frost-Portal Loop | 179.92 | 虚空观测站 · 第 11–14 波 |
| M04.mp3 | Gravity Well Protocol | 88.00 | 机械废土核 · 第 16–19 波 |
| B01-1.mp3 | Armored Beetle | 94.96 | 巨像甲虫 · 第 5 波 · 登场 |
| B01-2.mp3 | E Minor Overdrive | 173.20 | 巨像甲虫 · 第 5 波 · 进入二阶段 |
| B02-1.mp3 | Furnace Core | 88.52 | 熔炉之心 · 第 10 波 · 登场 |
| B02-2.mp3 | Overheating Machine | 118.80 | 熔炉之心 · 第 10 波 · 进入二阶段 |
| B03-1.mp3 | Gravitational Lock | 192.40 | 虚空吞噬者 · 第 15 波 · 登场 |
| B03-2.mp3 | Gravity Well Spiral | 119.12 | 虚空吞噬者 · 第 15 波 · 进入二阶段 |
| B04-1.mp3 | Final Protocol | 216.12 | 机械巨蟒 · 第 20 波 · 登场 |
| B04-2.mp3 | Ember-Steel Ascension | 120.00 | 机械巨蟒 · 第 20 波 · 进入二阶段 |
| B05-1.mp3 | Phrygian Dominant Protocol | 108.64 | 深渊之眼 · 第 25 波（无尽第 5 波） · 登场 |
| B05-2.mp3 | Doppelganger Spiral | 114.44 | 深渊之眼 · 第 25 波（无尽第 5 波） · 进入二阶段 |
| S01.mp3 | Calibration Tick | 80.00 | 机库 · 切换角色、装配、图鉴及出击准备 |
| S02.mp3 | Resupply Point | 148.84 | 中央补给站 · 战间休整、返航整备 |
| S03.mp3 | sterile grid | 48.00 | 武器测试场 · 进入调试场 |
| R01.mp3 | Vault Breach Protocol | 58.00 | 黄金宝库 · treasure |
| R02.mp3 | Neon Orchard Dash | 59.60 | 生命果园 · orchard |
| R03.mp3 | Enemy Horde | 61.96 | 试炼之间 · trial |
| R04.mp3 | Forbidden Chamber | 160.56 | 诅咒深渊 · cursed，首领在场也保留房间曲 |
| Z01.mp3 | Elite Wave Combat | 109.96 | 高危精英区 · elite_zone |
| Z02.mp3 | Mid-Battle Repair | 59.96 | 维修空投区 · repair_zone |
| Z03.mp3 | Black Market Scramble | 105.48 | 武装黑市区 · black_market_zone |
| ST01.mp3 | System Override | 6.76 | 首领预警 · 首领波开始 |
| ST02.mp3 | Level Cleared | 3.20 | 波次胜利 · 普通波清场、异界提前清场 |
| ST03.mp3 | Dimensional Rift | 4.76 | 裂隙传送 · 成功进入异界时 |
| ST04.mp3 | System Completion | 6.00 | 首领击破与远征完成 · 击破最后一个首领时，结算不重播 |

ST 曲目只播一次。异界超时撤退不触发清场曲。诅咒深渊内击破首领播放 ST04，避免叠加 ST02。机库使用公共配乐，角色短动机不在本批录音里。

选曲逻辑在 [music.ts](../src/engine/music.ts) 的 `battleTrack` 和 [Game.ts](../src/engine/Game.ts) 的 `syncBgm`。测试见 [soundtrack.test.ts](../tests/soundtrack.test.ts)。
