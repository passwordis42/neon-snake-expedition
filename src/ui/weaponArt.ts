import { ORBIT_BLADE_ART } from "../assets/orbitBlade";
import { AIRCRAFT_ART } from "../assets/aircraft";
import { WEAPONS, type WeaponId } from "../config/weapons";

/**
 * 48 × 48 的剪影以弹道或命中效果为主。小槽位直接输出 SVG，大卡片用
 * 相同的路径同步绘制，避免异步加载图标时串到下一次抽卡。蛇身挂载另用 turrets/ 下的战场贴图。
 */
type Layer = readonly [fill: string, path: string];
const light = "#f8fcff";
const ink = "#111629";
const gold = "#ffdf77";

function disc(x: number, y: number, r: number): string {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

/** 绕中心复制同一块刀片或冰晶。 */
function radial(n: number, points: number[][]): string {
  return Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI * 2) / n;
    const c = Math.cos(a), s = Math.sin(a);
    return "M" + points.map(([x, y]) =>
      [Math.round(24 + x * c - y * s), Math.round(24 + x * s + y * c)].join(" "),
    ).join(" ") + "Z";
  }).join("");
}

const art: Record<WeaponId, Layer[]> = {
  blaster: [
    ["#039cad", "M1 40L22 11L30 19ZM9 47L30 20L38 28Z"],
    ["#3dffd0", "M10 29L24 10Q31 3 46 2Q45 17 38 24L19 38Z"],
    ["#008495", "M18 37L40 15L44 12L38 24L21 40Z"],
    [ink, "M15 22L26 33L23 36L12 25ZM21 15L33 27L31 29L19 17Z"],
    [light, "M4 44L15 29L19 33ZM24 14Q31 6 43 5L28 18Z"],
  ],
  shotgun: [
    ["#f39c24", "M10 24L39 4L40 9ZM10 24L40 39L39 44Z"],
    ["#ffdc55", "M10 24L29 4L36 4L34 10ZM10 24L36 20L43 24L36 28ZM10 24L34 38L36 44L29 44Z"],
    [light, disc(41, 5, 3) + disc(41, 43, 3) + disc(35, 15, 2.5) + disc(35, 33, 2.5)],
    ["#ffcd4c", "M2 15H12L17 19V29L12 33H2Z"],
    [ink, "M7 15H10V33H7Z"],
    [light, "M2 16H7V20H2ZM10 16H12L16 19H10Z"],
  ],
  laser: [
    ["#cf266b", "M1 38L5 26L29 10L19 23ZM10 47L22 43L38 19L25 29Z"],
    ["#ff508e", "M2 41L33 13L37 2L38 11L47 11L37 16L7 46Z"],
    [light, "M4 44L33 12L35 6L36 12L43 13L36 15L35 23L33 17Z"],
    ["#ff9bc3", "M5 26L24 14L10 25L2 35ZM22 43L34 24L24 39L12 46Z"],
  ],
  missile: [
    ["#ff5927", "M21 15L9 16L1 26L15 25ZM33 27L32 39L22 47L23 33ZM13 29L3 45L19 35Z"],
    ["#ffae43", "M10 23L26 7Q35 2 46 2Q46 13 41 22L25 38Z"],
    ["#df5621", "M19 32L44 7L41 22L25 38Z"],
    [light, "M12 22L26 8L37 5L17 26ZM14 29L6 42L19 34Z"],
    [ink, "M26 7L29 6L42 19L41 22ZM13 26L22 35L19 38L10 29Z" + disc(26, 22, 4.8)],
    ["#8ff5ff", disc(26, 22, 2.6)],
  ],
  tesla: [
    ["#318eed", "M5 17L19 1H30L18 14H26L6 38L14 19Z"],
    ["#70eaff", "M38 1L9 27H21L12 47L42 19H29Z"],
    [light, "M35 6L16 24H26L18 40L36 22H25Z"],
    ["#38bde3", "M29 35L37 29L42 34L47 30L43 40L36 36L31 44Z"],
    [light, disc(6, 18, 3.5) + disc(42, 39, 3)],
  ],
  flamer: [
    ["#ff502b", "M12 42Q1 34 7 14L13 21Q21 13 18 1Q31 7 33 20L39 12Q49 36 31 44Q21 48 12 42Z"],
    ["#ffb624", "M14 39Q10 34 13 26L17 30Q25 23 24 12Q31 20 30 28L36 23Q38 36 30 43Q20 48 14 39Z"],
    [light, "M17 41L25 27Q25 34 31 37Q29 46 23 46Q18 45 17 41Z"],
    ["#ff9744", "M6 12L5 5L10 10ZM35 8L40 2L38 9Z"],
  ],
  frost: [
    ["#80dafa", radial(6, [[-2,-22],[2,-22],[2,-16],[7,-19],[7,-14],[2,-10],[2,-3],[-2,-3],[-2,-10],[-7,-14],[-7,-19],[-2,-16]])],
    [light, "M24 13L34 18V30L24 35L14 30V18Z"],
    ["#3285e0", "M24 17L30 21V27L24 31L18 27V21Z"],
    ["#acfcff", "M24 17V31L18 27V21Z"],
  ],
  blade: ORBIT_BLADE_ART,
  mine: [
    ["#ff4164", "M22 1H26V12H22ZM4 7L8 4L15 14L12 16ZM33 14L40 4L44 7L36 16Z"],
    ["#f36180", "M3 32L11 21H37L45 32V39L38 43H10L3 39Z"],
    [ink, "M6 29H42L45 34H3ZM6 36H14L18 41H9ZM42 36H34L30 41H39Z"],
    ["#b2214b", "M12 23L16 16H32L36 23V28H12Z"],
    [light, "M16 23L18 18H30L32 23Z"],
    ["#ffc464", "M9 23H13V28H6ZM35 23H39L42 28H35ZM20 36H28V40H20Z"],
  ],
  sniper: [
    ["#92a8cf", disc(24, 24, 19) + disc(24, 24, 15)],
    [light, "M22 1H26V16H22ZM22 32H26V47H22ZM1 22H16V26H1ZM32 22H47V26H32Z"],
    ["#ff516b", disc(24, 24, 4.5)],
    [light, disc(24, 24, 1.7)],
  ],
  boomerang: [
    ["#c27540", "M2 19L9 11L35 4Q45 3 44 13L37 39L29 46L30 18Z"],
    ["#ffbf76", "M2 19L10 12L35 6L31 14L9 21ZM29 46L31 14L40 8L35 37Z"],
    [ink, "M15 10L19 9L16 20L12 21ZM28 29L39 26L38 30L28 33Z"],
    [light, "M3 18L10 12L15 11L13 16ZM30 45L30 35L37 33L35 38Z"],
    ["#ffbe64", "M13 25Q5 33 17 36L16 30L26 37L15 44L17 39Q-1 37 13 25Z"],
  ],
  poison: [
    ["#a5f953", "M15 3H33V9H30V17L43 36L39 44H9L5 36L18 17V9H15Z"],
    [ink, "M22 9H26V18L38 36L36 40H12L10 36L22 18Z"],
    ["#60db46", "M16 26Q19 23 25 26L32 27L38 36L36 40H12L10 36Z"],
    [light, "M15 3H27V6H15ZM15 26L20 25L14 37H11Z" + disc(27, 32, 2.6) + disc(37, 14, 3.4) + disc(42, 5, 1.8)],
    ["#d3ff58", disc(8, 18, 3.4) + disc(20, 36, 1.9)],
  ],
  plasma: [
    ["#ac5aff", "M4 28L15 9L14 15L22 13L4 41L14 35L11 43L1 46Z"],
    ["#a543e3", disc(27, 21, 16)],
    ["#e178ff", disc(27, 21, 12)],
    [light, disc(27, 21, 7)],
    ["#ffb8fb", "M9 25Q-1 42 29 24Q49 10 41 7Q57 9 30 28Q-6 49 9 25Z"],
    ["#8fdcff", "M3 24L14 6L4 15ZM20 44L41 32L33 41Z"],
  ],
  ...AIRCRAFT_ART,
  shockwave: [
    ["#ffc44e", "M12 19C-3 28 8 39 24 39C40 39 51 28 36 19C54 24 49 44 24 44C-1 44 -6 24 12 19Z"],
    ["#fff192", "M17 22C10 28 17 31 24 31C31 31 38 28 31 22C44 24 39 36 24 36C9 36 4 24 17 22Z"],
    ["#ffb52d", "M24 3L28 18L41 23L27 25L24 30L21 25L7 23L20 18Z"],
    [light, "M24 10L26 20L34 23L25 24L24 27L23 24L14 23L22 20Z"],
  ],
  stormgun: [
    ["#4297e2", "M2 21L7 14L30 10V38L7 34L2 28Z"],
    ["#93f2ff", "M7 15L33 10V17L7 20ZM7 22L33 20V28L7 26ZM7 28L33 31V38L7 33Z"],
    [ink, "M11 13H15V35H11ZM22 10H35L42 18V30L35 38H22L17 29V19Z"],
    ["#75dfff", "M24 12H35L41 19V29L35 36H24L19 29V19Z"],
    [ink, disc(30, 18, 4) + disc(24, 27, 4) + disc(35, 27, 4)],
    [light, disc(30, 18, 1.6) + disc(24, 27, 1.6) + disc(35, 27, 1.6)],
    [gold, "M5 12L18 1L17 7L34 1L13 13L14 8ZM43 18L40 7L46 15ZM44 24L47 21L46 29ZM4 44L19 35L17 40L39 36L12 47L13 41Z"],
  ],
  dragon: [
    ["#ea4c2c", "M2 3L18 11L15 2L29 11L37 12L39 17L46 19L43 28L31 26L33 31L23 27L35 36L45 32L40 39L28 39L15 31L13 45L4 34L9 23L1 15L10 16Z"],
    ["#ff9a2c", "M1 3L25 16L28 12L37 13L40 18L46 19L43 25L23 22L16 30L17 24L5 32L13 20L2 15L14 16ZM21 29L34 36L45 32L40 38L30 38Z"],
    [ink, "M15 12L34 18L28 22L22 20ZM39 20H43L42 22H40Z"],
    [gold, "M16 2L28 11L23 12ZM23 23L30 24L28 30ZM35 25L41 25L37 31ZM7 31L11 28L6 42L1 46Z"],
    [light, "M20 15L30 18L28 20L25 19Z"],
  ],
  zero: [
    ["#499aff", "M2 14L12 9L19 16L19 37L8 34ZM46 14L36 9L29 16L29 37L40 34Z"],
    ["#97ecff", "M2 14L11 10L15 28ZM46 14L37 10L33 28ZM24 1L32 14L28 38L24 46L20 38L16 14Z"],
    [light, "M2 14L12 19L13 25ZM46 14L36 19L35 25ZM24 1V41L17 14Z"],
    ["#3e8fe8", "M18 14L24 17L31 14L24 23Z"],
    [gold, "M1 38L17 36L22 46ZM47 38L31 36L26 46Z"],
  ],
  cluster: [
    ["#ff8824", "M4 19L10 12L16 19V32L10 38L4 32ZM32 19L38 12L44 19V32L38 38L32 32Z"],
    [gold, "M4 19L10 12L16 19ZM32 19L38 12L44 19ZM18 11L24 1L30 11V27L24 33L18 27Z"],
    [ink, "M4 20H16V23H4ZM32 20H44V23H32ZM18 12H30V15H18Z"],
    [light, "M18 11L24 1V11ZM19 16H23V27L19 25ZM5 24H8V32H5ZM33 24H36V32H33Z"],
    ["#ffd050", "M7 38H13L10 45ZM20 33H28L24 47ZM35 38H41L38 45Z"],
  ],
  thousand: [
    ["#a069ff", radial(6, [[-11,-17],[0,-21],[9,-14],[8,-6],[4,-4],[-1,-15]])],
    ["#ecd2ff", radial(6, [[-10,-17],[0,-21],[9,-14],[1,-17]])],
    [light, radial(6, [[-3,-3],[1,-14],[5,-6]])],
    [ink, disc(24, 24, 7.5)],
    [gold, "M24 16L31 24L24 32L17 24Z"],
    [light, "M24 19V29L20 24Z"],
  ],
  starbreaker: [
    ["#966eff", "M1 20L18 13L10 19L33 18L24 10L42 19L47 24L42 29L24 38L33 30L10 29L18 35L1 28Z"],
    [gold, "M16 1L20 16L31 10L25 21L39 24L25 27L31 38L20 32L16 47L12 32L2 38L9 26L2 24L9 22L2 10L12 16Z"],
    [light, "M16 4L18 19L26 15L22 21L47 22V26L22 27L26 33L18 29L16 44L14 29L7 33L11 26L1 24L11 22L7 15L14 19Z"],
  ],
  sunwheel: [
    ["#ee4325", radial(9, [[0,-14],[6,-23],[7,-11],[2,-7]])],
    ["#ff9d2c", disc(24,24,16)], [ink, disc(24,24,12)],
    [gold, "M16 30Q14 25 19 19L20 24Q25 18 23 12Q33 17 32 26Q35 23 35 21Q36 35 24 35Q18 35 16 30Z"],
    [light, "M21 32L25 22L29 32L24 35Z"],
  ],
  arcrail: [
    ["#337df4", "M1 29L29 1L38 3L9 33ZM15 39L45 10L47 19L19 47Z"],
    [light, "M4 29L32 1H37L7 31ZM17 41L47 11V16L20 44Z"],
    ["#55efff", "M3 46L17 24L14 21L46 2L30 22L35 25Z"],
    [ink, "M18 30L25 19L30 16L26 23L28 24Z"],
  ],
  acidrain: [
    ["#52c349", "M2 35L11 10L14 32ZM17 27L26 1L30 25ZM33 36L44 8L46 34Z"],
    ["#c6ff5d", disc(8,34,6)+disc(24,26,7)+disc(40,34,6)],
    [ink, disc(24,26,4)], [light, disc(24,26,2)+disc(7,33,2)+disc(39,33,2)],
    ["#77f49d", "M1 43L23 39L47 43L35 46H10Z"],
  ],
  plague: [
    ["#65be55", "M7 38Q-1 35 4 26Q-3 15 10 13Q12 1 24 8Q38 0 40 14Q51 18 43 28Q48 38 37 39Z"],
    ["#b7ff51", "M9 28Q5 12 23 9Q42 11 39 28L36 33L32 34L31 43H17L16 34L12 33Z"],
    [ink, "M12 20L22 25L20 30H15L12 26ZM36 20L26 25L28 30H33L36 26ZM24 28L27 34H21ZM19 37H22V44H19ZM26 37H29V44H26Z"],
    [light, "M11 19Q15 11 26 12L21 16Z"],
    [gold, disc(8, 7, 3) + disc(33, 4, 2.5) + disc(40, 42, 2.5)],
  ],
};

export function weaponGlyph(id: WeaponId): string {
  const paths = art[id].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24" height="24" data-weapon-icon="${id}" fill-rule="evenodd">${paths}</svg>`;
}

export function paintWeaponArt(ctx: CanvasRenderingContext2D, id: WeaponId): void {
  // 商店原图只有 48px，一份高分辨率底图可兼顾图鉴、升级卡和高分屏。
  const cv = ctx.canvas;
  cv.width = cv.height = 192;
  ctx.scale(cv.width / 48, cv.height / 48);
  const glow = ctx.createRadialGradient(24, 24, 2, 24, 24, 24);
  glow.addColorStop(0, WEAPONS[id].color + "58");
  glow.addColorStop(1, WEAPONS[id].color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 48, 48);
  for (const [fill, d] of art[id]) {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(d), "evenodd");
  }
}
