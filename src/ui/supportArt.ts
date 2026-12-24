import { SUPPORT, type SupportId } from "../gameplay/support";

// 与武器图鉴相同的 48 格轮廓。矢量图标和战场贴图共享切面、负形与信号色。
type Layer = [string, string];
const black = "#090d20", steel = "#9bb8db", edge = "#effbff", shade = "#374765";
function circle(x:number, y:number, r:number) {
  return `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
}

function layers(id: SupportId): Layer[] {
  const glow = SUPPORT[id].color;
  if (id === "medic") {
    const motors = (r:number) => [[9,11],[39,11],[9,37],[39,37]].map(([x,y]) => circle(x,y,r)).join("");
    return [
      [black,"M5 14L11 7L24 17L37 7L43 14L32 24L43 34L37 41L24 31L11 41L5 34L16 24Z"+motors(8.5)],
      [steel,"M5 14L9 10L20 19L17 22ZM28 19L39 10L43 14L31 22ZM7 35L16 27L18 29L9 39ZM30 29L32 27L41 35L39 39Z"],
      ["#119c86",motors(7.5)], [glow,motors(6.4)], [black,motors(4.3)], [edge,motors(1.9)],
      [black,"M13 14L19 5H29L35 14V32L28 43H20L13 32Z"],
      [shade,"M14 17L20 7H28L34 17V31L28 40H20L14 31Z"],
      [edge,"M14 17L20 7H28L34 17L28 14H20ZM15 29L20 35L16 34Z"],
      [steel,"M24 7H28L34 17L28 14H24ZM34 17L33 30L28 36L30 19Z"],
      [black,"M15 19L20 14H28L33 19V29L28 34H20L15 29Z"],
      [glow,"M21.5 16H26.5V21.5H32V26.5H26.5V32H21.5V26.5H16V21.5H21.5ZM20 36H28L26 39H22Z"],
      [edge,"M17 22H24V17H26V24H17Z"]
    ];
  }
  if (id === "relay") return [
    [black,"M0 24L12 8H19L24 4L31 8H36L48 24L36 40H30L24 44L18 40H12Z"],
    ["#db5924","M1 25L12 10H17L8 24L17 38H12ZM47 25L36 10H31L40 24L31 38H36Z"],
    [glow,"M1 23L12 9H17L8 23L16 36ZM47 23L36 9H31L40 23L32 36Z"],
    [steel,"M9 23L19 8L25 5L32 9L39 23L31 37L24 42L16 37Z"],
    [shade,"M9 23H39L31 37L24 42L16 37Z"],
    [edge,"M9 23L19 8L25 5L29 8L18 13L12 23ZM30 33L37 22L38 24L31 36L25 39Z"],
    [black,"M13 23L19 13L28 9L35 24L30 33L21 38Z"],
    ["#ef701e","M23 10L14 27H22L19 40L34 20H27L33 8Z"],
    [glow,"M22 9L14 25H23L20 36L33 19H25L31 8Z"],
    [edge,"M22 9L16 22L24 13L30 8ZM2 22L12 9H15Z"]
  ];
  return [
    [black,circle(24,24,18)], [shade,circle(24,24,16)],
    ["#1f6dab","M1 19L7 7L20 1V10L11 15L7 22ZM47 19L41 7L28 1V10L37 15L41 22ZM1 29L7 41L20 47V38L11 33L7 26ZM47 29L41 41L28 47V38L37 33L41 26Z"],
    [glow,"M1 19L7 7L20 1V6L10 11L5 21ZM47 19L41 7L28 1V6L38 11L43 21ZM2 28L10 37L20 42V46L7 40ZM46 28L38 37L28 42V46L41 40Z"],
    [edge,"M3 15L7 7L20 1L9 10ZM45 15L41 7L28 1L39 10Z"],
    [steel,circle(24,24,14.5)], [black,circle(24,24,12.5)],
    ["#1589d7","M16 14H32L30 20L26 24L31 30V34H17V30L22 24L17 19Z"],
    [glow,"M16 14H32L31 18L25 24L31 30L32 34H16L17 30L23 24L17 18Z"],
    [black,"M19 17H29L24 22ZM19 31H29L24 26Z"],
    [edge,"M16 14H32V16H16ZM19 31L24 28L29 31ZM22 24L24 21L26 24L24 26Z"]
  ];
}
const data = {medic:layers("medic"),relay:layers("relay"),field:layers("field")};
export function unitIcon(id: SupportId, size = 20) {
  const paths = data[id].map(([fill,d])=>`<path fill="${fill}" d="${d}"/>`).join("");
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${paths}</svg>`;
}

const cache = new Map<SupportId, HTMLCanvasElement>();
export function supportArt(id: SupportId) {
  const cached = cache.get(id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 144;
  const p = canvas.getContext("2d")!;
  p.scale(3,3);
  for (const [fill,d] of data[id]) {
    p.fillStyle = fill;
    p.fill(new Path2D(d));
  }
  cache.set(id, canvas);
  return canvas;
}
