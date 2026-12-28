import { CHIPS, type ChipId } from "../config/chips";

// 轮廓与武器共用 48 格。用实色切面保留 HUD 小尺寸下的识别度，不叠加统一的芯片底框。
const ink = "#101529";
const steel = "#7188ad";
const silver = "#c2d6eb";
const light = "#f5ffff";

function path(fill: string, d: string): string {
  return `<path fill="${fill}" d="${d}"/>`;
}

function disc(x: number, y: number, r: number): string {
  return `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
}

function glyph(inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24" height="24" fill="none">${inner}</svg>`;
}

// 编组栏的蛇头核心：护颊与双眼包住中央反应堆。
export const CORE_HEAD = glyph(
  path(steel, "M2 8L13 12L24 2L35 12L46 8L43 30L31 44H17L5 30Z") +
  path(silver, "M2 8L19 17L11 21L5 30ZM46 8L29 17L37 21L43 30ZM24 2L34 11H14Z") +
  path(ink, "M8 16L16 18L24 8L32 18L40 16L36 32L28 42H20L12 32Z") +
  path("#52eeff", "M8 20L19 24L15 29L10 27ZM40 20L29 24L33 29L38 27Z") +
  path("#ffca32", "M24 8L32 20L24 34L16 20Z") +
  path("#fcff90", "M24 8V34L16 20Z") +
  path(light, "M24 14L28 20L24 27L20 20ZM16 31L21 36V42L17 38ZM32 31L27 36V42L31 38Z")
);

function chip(id: ChipId, paint: (color: string) => string): string {
  return glyph(paint(CHIPS[id].color));
}

export const CHIP_ICONS: Record<ChipId, string> = {
  blast_core: chip("blast_core", c =>
    path(c, "M24 1L29 15L44 7L36 21L47 25L36 30L41 43L27 37L20 47L16 34L1 38L9 25L1 16L16 17Z") +
    path("#ffdc49", "M23 12L27 22L36 17L31 26L35 33L26 31L21 37L18 29L10 31L15 23L12 20L21 21Z") +
    path(light, disc(24,25,5))),
  cryo_core: chip("cryo_core", c =>
    [0,60,120,180,240,300].map(a => `<g transform="rotate(${a} 24 24)">` +
      path(c, "M21 23V15L14 10L15 6L21 10L24 0L27 10L33 6L34 10L27 15V23Z") + path(light,"M24 4L25 19H23Z") + "</g>").join("") +
    path(ink, "M24 15L32 20V28L24 33L16 28V20Z") + path(light, "M24 18L29 24L24 30L19 24Z")),
  heat_core: chip("heat_core", c =>
    path(c, "M23 1Q39 12 33 24Q39 22 40 15Q55 44 24 47Q2 45 5 25L12 30Q10 18 23 9Z") +
    path("#ffab33", "M25 16Q32 24 29 31L38 26Q39 41 24 44Q13 44 12 34L17 36Q16 29 25 16Z") +
    path(light, "M24 28Q36 42 22 42Q17 40 24 28Z")),
  arc_core: chip("arc_core", c =>
    path(steel, disc(9,34,8) + disc(39,14,8) + disc(24,8,6) + disc(24,40,6)) +
    path(light, disc(9,34,4) + disc(39,14,4) + disc(24,8,3) + disc(24,40,3)) +
    path(c, "M3 31L22 10L24 19L45 12L26 38L24 28Z") + path(light, "M11 27L21 17L22 23L36 19L27 31L26 25Z")),
  kinetic_core: chip("kinetic_core", c =>
    path(steel, "M6 20L13 20A12 12 0 0 1 22 13V2H26V13L20 18L16 26H2V22H6ZM42 28H35A12 12 0 0 1 26 35V46H22V35L28 30L32 22H46V26H42Z") +
    path(c, "M12 27L29 10L44 4L38 19L21 36Z M3 34L9 28L20 39L14 45Z") +
    path(light, "M16 27L30 13L39 9L20 30Z")),
  edge_core: chip("edge_core", c =>
    [0,120,240].map(a => `<g transform="rotate(${a} 24 24)">` +
      path(c, "M19 22L14 7Q26 -1 44 12Q31 9 29 23Z") + path(light,"M15 7Q26 1 42 11Q26 6 20 11Z") + "</g>").join("") +
    path(steel, disc(24,24,10)) + path(ink, disc(24,24,7)) + path(c, disc(24,24,4))),
  // 三个相连的紫钻，对应同一把终极武器的三个特性位。
  trait_core: chip("trait_core", c =>
    path(steel, "M22 13H26V25L40 32L38 37L24 30L10 37L8 32L22 25Z") +
    path("#8341d8", "M24 1L36 13L24 25L12 13ZM10 24L20 35L10 46L0 35ZM38 24L48 35L38 46L28 35Z") +
    path(c, "M24 1L36 13H12ZM10 24L20 35H0ZM38 24L48 35H28Z") +
    path(light, "M24 6L30 13L24 20L18 13ZM10 29L15 35L10 41L5 35ZM38 29L43 35L38 41L33 35Z")),
  // 三根炮管向扇面齐射。
  ram_volley: chip("ram_volley", c =>
    path(c, "M19 23V8L24 1L29 8V23ZM12 28L2 13L3 5L11 9L18 24ZM36 28L46 13L45 5L37 9L30 24Z") +
    path(light, "M22 18V8L24 5L26 8V18ZM5 10L9 12L14 22ZM43 10L39 12L34 22Z") +
    path(steel, "M2 27L12 21L20 32H28L36 21L46 27L36 45H12Z") +
    path(silver, "M2 27L12 21L14 25L5 31ZM46 27L36 21L34 25L43 31Z") +
    path(ink, "M14 20H34V33L30 43H18L14 33Z") +
    path(silver, "M17 22H31V28H17Z") +
    path(c, "M19 31H29V38H19Z")),
  // 楔形撞锤撞开断墙。
  ram_breaker: chip("ram_breaker", c =>
    path(steel, "M30 3H43L46 15L39 20L33 12L27 13ZM37 28L46 33L42 45H30L27 36L34 36Z") +
    path(silver, "M30 3H43L33 9L27 13ZM37 28L46 33L36 32L34 36Z") +
    path(c, "M2 12H17L34 24L17 36H2L15 24Z") +
    path("#009bae", "M15 24H34L17 36H2Z") +
    path(light, "M2 12H17L28 20L15 16H7ZM28 14L38 21L46 18L42 25L45 30L36 27L28 33L33 24Z") +
    path(ink, "M1 18H5L11 24L5 30H1L6 24Z")),
  ram_siphon: chip("ram_siphon", c =>
    path(steel, "M3 8H15L9 16L11 21L3 17ZM45 8H33L39 16L37 21L45 17Z") +
    path("#058886", "M24 2C21 10 7 20 7 30A17 17 0 0 0 41 30C41 20 27 10 24 2Z") +
    path(c, "M24 2C21 10 7 20 7 30Q7 41 21 43Q34 42 36 29Q36 21 24 2Z") +
    path(ink, "M20 19H28V25H34V33H28V39H20V33H14V25H20Z") +
    path(light, "M22 21H26V27H32V31H26V37H22V31H16V27H22ZM12 22L22 9L17 18Z")),
  ram_shock: chip("ram_shock", c =>
    path(steel, "M4 9L20 4L14 14L11 15L12 26L18 34L15 39L5 29ZM44 11L42 30L27 44L32 33L36 27L37 18Z") +
    path(silver, "M4 9L20 4L17 9L5 14ZM44 11L41 26L37 30L37 18Z") +
    path("#2c85ff", "M27 3H39L28 20H38L14 47L19 30H10Z") +
    path(c, "M24 2H37L24 18H35L12 46L19 27H9Z") +
    path(light, "M26 4H31L19 21H29L17 36L22 24H15Z")),
  last_stand: chip("last_stand", c =>
    path("#b12d48", "M24 11L32 4H40L46 11V23L24 46L2 23V11L8 4H16Z") +
    path(c, "M24 11L32 4H40L46 11V19L24 40L2 19V11L8 4H16Z") +
    path("#ffbd50", "M24 11V40L2 19V11L8 4H16Z") +
    path(ink, "M1 18H13L18 8L25 26L29 17H47V25H34L25 38L18 22L17 25H1Z") +
    path(light, "M1 20H14L18 13L25 30L30 19H47V23H33L25 35L18 18L16 23H1ZM6 13L10 7H15L10 13Z")),
  heavy_shield: chip("heavy_shield", c =>
    path(steel, "M2 9L24 1L46 9L43 30L24 47L5 30Z") +
    path(light, "M2 9L24 1L46 9L42 12L24 6L6 12Z") +
    path(ink, "M6 12L24 6L42 12L39 28L24 42L9 28Z") +
    path("#0061c8", "M10 14L24 9L38 14L36 26L24 38L12 26Z") +
    path(c, "M10 14L24 9V38L12 26Z") +
    path(light, "M14 17L24 14L34 17V23L24 20L14 23ZM18 25L24 23L30 25L24 31Z")),
  auto_nanobot: chip("auto_nanobot", c =>
    path(steel, "M2 14L10 7L17 14L12 30L4 34ZM46 14L38 7L31 14L36 30L44 34ZM12 31H36L39 43H32L27 36H21L16 43H9Z") +
    path(silver, "M2 14L10 7L14 11L3 21ZM46 14L38 7L34 11L45 21ZM14 7L19 2H29L34 7V15H14Z") +
    path(ink, "M10 17L16 10H32L38 17V31L31 37H17L10 31Z") +
    path(c, "M19 13H29V19H35V29H29V35H19V29H13V19H19Z") +
    path(light, "M21 15H27V21H33V24H15V21H21Z") +
    path(c, "M3 24H8V29H3ZM40 24H45V29H40Z")),
  explode_normal: chip("explode_normal", c =>
    path(c, "M2 7L18 14L24 1L29 12L44 5L37 20L47 24L37 30L43 45L28 37L23 47L17 37L2 43L10 28L1 23L11 19Z") +
    path("#ffb141", "M12 14L22 20L24 9L28 20L36 14L31 24L41 25L29 29L35 36L24 32L16 36L18 27L7 24L17 22Z") +
    path(ink, "M15 18L24 14L33 18V28L24 35L15 28Z") +
    path(silver, "M17 20L24 17L31 20L24 24Z") +
    path(light, "M17 21L23 25V31L17 27Z") +
    path(steel, "M31 21L25 25V31L31 27Z")),
  quick_reboot: chip("quick_reboot", c =>
    path(c, "M34 9A19 19 0 1 0 43 27L36 26A12 12 0 1 1 30 15L24 20H44L42 2Z") +
    path("#f18b23", "M5 24A19 19 0 0 0 43 27L36 26A12 12 0 0 1 12 24Z") +
    path(light, "M6 17Q13 0 33 8Q17 5 6 21ZM29 18L40 8L41 18Z") +
    path(silver, "M16 20H25L21 25H29L18 37L20 29H14Z")),
  subgun_pierce: chip("subgun_pierce", c =>
    path(steel, "M12 5H20L17 17H9ZM28 5H36L33 17H25ZM6 31H14L11 43H3ZM22 31H30L27 43H19Z") +
    path(silver, "M12 5H16L13 17H9ZM28 5H32L29 17H25ZM6 31H10L7 43H3ZM22 31H26L23 43H19Z") +
    path("#933cff", "M1 20H26V15H36L47 24L36 33H26V28H1L7 24Z") +
    path(c, "M1 20H26V15H36L47 24H7Z") +
    path(light, "M3 22H33V18L44 24L33 28V25H3Z")),
  early_fuse: chip("early_fuse", c =>
    path(silver, "M18 2H30V13H18ZM2 33H14V45H2ZM34 33H46V45H34Z") +
    path(steel, "M18 13L30 2V13ZM2 45L14 33V45ZM34 45L46 33V45Z") +
    path(c, "M2 17H9L15 24L9 31H2L8 24ZM46 17H39L33 24L39 31H46L40 24ZM17 46V40L24 34L31 40V46L24 41Z") +
    path("#008385", "M24 13L34 20V30L24 36L14 30V20Z") +
    path(c, "M14 20L24 13L34 20L24 26Z") +
    path(light, "M14 20L24 26V36L14 30Z")),
  overclock_amp: chip("overclock_amp", c =>
    path(steel, "M2 38A23 23 0 0 1 29 6L24 12A16 16 0 0 0 9 35ZM39 21L44 15Q51 27 45 38L38 35Z") +
    path(silver, "M3 21L9 12L13 18L10 23ZM13 9L20 6L22 13L17 15Z") +
    path(c, "M21 26L46 1L32 34L22 39L14 36L13 29Z") +
    path("#ff681c", "M46 1L32 34L22 39L19 37Z") +
    path(light, "M18 31L39 10L24 31Z") +
    path(ink, disc(21,33,6)) + path(c, disc(21,33,3.5) + "M4 40H14V45H4ZM29 40H43V45H29Z")),
  tail_blade: chip("tail_blade", c =>
    path("#8335e5", "M3 41Q30 34 34 3L44 12Q40 41 3 45Z") +
    path(c, "M2 40Q24 32 33 1L40 12Q35 35 2 43Z") +
    path(light, "M2 40Q24 32 33 1Q31 28 2 40Z") +
    path(silver, "M18 5L24 2L45 23L41 29Z") +
    path(steel, "M26 11L32 5L42 15L36 21Z") +
    path(ink, "M30 12L35 7L42 14L37 19Z") +
    path(light, "M33 12L36 9L40 13L37 16Z") +
    path(c, "M4 32Q14 26 21 14Q18 26 4 32Z")),
  bounty_magnet: chip("bounty_magnet", c =>
    path("#d64247", "M3 6H15V26A9 9 0 0 0 33 26V6H45V26A21 21 0 0 1 3 26Z") +
    path("#ff6951", "M3 6H10V25Q10 40 25 44Q3 43 3 26ZM33 6H39V26Q39 35 31 36L33 26Z") +
    path(silver, "M3 6H15V16H3ZM33 6H45V16H33Z") +
    path(light, "M3 6H15V10H3ZM33 6H45V10H33Z") +
    path("#d58315", disc(24,17,9)) + path(c, disc(24,15,8)) +
    path(ink, "M24 9L28 15L24 21L20 15Z")),
  dash_emp: chip("dash_emp", c =>
    path("#345ce5", "M14 6Q0 24 14 42L9 45Q-8 24 9 3ZM34 6Q48 24 34 42L39 45Q56 24 39 3Z") +
    path(c, "M16 12L20 15Q12 24 20 33L16 36Q3 24 16 12ZM32 12L28 15Q36 24 28 33L32 36Q45 24 32 12Z") +
    path(light, "M24 10L27 21L32 24L27 27L24 38L21 27L16 24L21 21Z") +
    path("#ff7956", disc(24,5,3.5) + disc(24,43,3.5))),
  apple_surge: chip("apple_surge", c =>
    path("#058987", "M24 14Q8 5 3 20Q1 32 13 45H35Q47 32 45 20Q40 5 24 14Z") +
    path(c, "M24 14Q8 5 3 20Q2 29 14 40H30Q39 35 41 20L34 11ZM24 12Q24 1 38 1Q34 12 24 12Z") +
    path(silver, "M16 3L21 2L24 12H20Z") +
    path(ink, "M25 12H33L25 24H33L17 43L21 30H13Z") +
    path(light, "M25 16H29L21 26H29L21 36L24 28H17ZM6 23Q7 15 16 15L13 20Z")),
  synergy_boost: chip("synergy_boost", c =>
    path(steel, "M2 12L8 7H16L23 14L17 19L12 14H9V33H13L18 28L23 34L16 41H8L2 36Z") +
    path(silver, "M2 12L8 7H16L23 14L17 19L12 14H9L2 20Z") +
    path("#6a47d2", "M46 12L40 7H32L25 14L31 19L36 14H39V33H35L30 28L25 34L32 41H40L46 36Z") +
    path(c, "M46 12L40 7H32L25 14L31 19L36 14H39L46 20ZM24 5L29 19L38 24L29 29L24 43L19 29L10 24L19 19Z") +
    path(light, "M24 14L27 22L32 24L27 26L24 34L21 26L16 24L21 22Z")),
  auto_attack: chip("auto_attack", c =>
    path("#f87f26", disc(24,24,19)) + path(ink, disc(24,24,15)) +
    path(c, "M21 1H27V13H21ZM21 35H27V47H21ZM1 21H13V27H1ZM35 21H47V27H35Z") +
    path("#ff443f", "M24 13L35 24L24 35L13 24Z") +
    path(light, disc(24,24,5)) + path(c, "M32 3L39 1L47 9L45 16L40 11L36 12L37 8Z")),
  ult_refund: chip("ult_refund", c =>
    path(steel, "M24 2L39 10V28L24 37L9 28V10Z") +
    path(silver, "M24 2L39 10L24 18L9 10Z") +
    path(ink, "M24 6L35 12V26L24 32L13 26V12Z") +
    path("#ffea6e", "M24 7L27 15L35 16L29 21L31 29L24 24L17 29L19 21L13 16L21 15Z") +
    path(c, "M41 21L47 24Q43 48 16 43L15 47L1 35L18 30L17 36Q39 41 41 21Z") +
    path(light, "M2 35L17 31L16 35L8 36ZM24 8L26 17L18 20L14 16L21 16Z")),
};

// 背包卡片的第一行直接说明强化对象或触发条件。
export const CHIP_HINT: Record<ChipId, string> = {
  blast_core: "爆破 · 扩大范围",
  cryo_core: "冰霜 · 延长冻结",
  heat_core: "烈焰 · 连环殉爆",
  arc_core: "电弧 · 额外跳跃",
  kinetic_core: "动能 · 暴击增幅",
  edge_core: "刀刃 · 切割减速",
  trait_core: "终极武器 · 扩展特性",
  ram_volley: "冲撞 · 武器齐射",
  ram_breaker: "冲撞 · 增伤击退",
  ram_siphon: "冲撞 · 击破回血",
  ram_shock: "冲撞 · 标记易伤",
  last_stand: "防御 · 致命保护",
  heavy_shield: "防御 · 护盾扩容",
  auto_nanobot: "防御 · 持续回血",
  explode_normal: "防御 · 受伤反击",
  quick_reboot: "防御 · 缩短冷却",
  subgun_pierce: "副炮 · 子弹穿透",
  early_fuse: "融合 · 降低门槛",
  overclock_amp: "副炮 · 提升射速",
  tail_blade: "蛇尾 · 近身切割",
  bounty_magnet: "拾取 · 金币增收",
  dash_emp: "冲刺 · 范围清弹",
  apple_surge: "苹果 · 提升射速",
  synergy_boost: "邻接 · 强化共鸣",
  auto_attack: "火控 · 自动锁敌",
  ult_refund: "大招 · 返还能量",
};

export function chipIcon(id: ChipId, size = 22): string {
  return CHIP_ICONS[id]
    .replace("<svg ", `<svg class="ico chip-ico" aria-hidden="true" data-chip="${id}" `)
    .replace('width="24"', `width="${size}"`)
    .replace('height="24"', `height="${size}"`);
}
