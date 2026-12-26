// 四道弧刃之间保留透空，缩到底栏也能分清刃口、紫晶和轴承。
// 48 × 48 坐标与 UI 图标一致，战场在同一轮廓下保留原画的磨损纹理。
type Layer = readonly [string, string];

function rotor(path: string): string {
  let result = "";
  for (let i = 0; i < 4; i++) {
    result += path;
    path = path.replace(/([\d.]+) ([\d.]+)/g, (_, x, y) => (48 - Number(y)) + " " + x);
  }
  return result;
}

const housing: Layer[] = [
  ["#090c20", rotor("M6 15C10 3 24 0 35 4Q24 6 26 17L20 20Q18 9 6 15Z")],
  ["#8744e9", rotor("M9 13Q15 4 30 4L25 9L23 17L20 17Q18 10 9 13Z")],
  ["#222039", rotor("M16 12L21 13L26 9L26 16L19 17Z")],
  ["#090c20", "M20 12H28L36 20V28L28 36H20L12 28V20Z"],
  ["#566685", "M20 14H28L34 20V28L28 34H20L14 28V20Z"],
  ["#161832", "M21 16H27L32 21V27L27 32H21L16 27V21Z"],
];

const edges: Layer[] = [
  ["#ffffff", rotor("M7 14C11 3 24 0 34 4Q17 4 7 14Z")],
  ["#b8c9ed", rotor("M7 14Q16 3 34 4L27 6Q15 7 7 14Z")],
  ["#532da3", rotor("M10 13Q15 7 28 6Q22 8 23 15L21 16Q19 11 10 13Z")],
  ["#bc56ff", rotor("M10 13Q17 7 27 6Q21 9 22 14Q18 10 10 13Z")],
  ["#f8ceff", rotor("M13 11Q19 7 25 7L19 10Z")],
  ["#ebeaff", rotor("M19 18L19 14L21 13L25 13L22 14Z")],
  ["#ce65ff", rotor("M17 20L20 17L20 19L17 22Z")],
  ["#7c20db", "M24 17L31 24L24 31L17 24Z"],
  ["#e994ff", "M24 19L29 24L24 29L19 24Z"],
  ["#ffffff", "M24 21L27 24L24 27L21 24Z"],
];

export const ORBIT_BLADE_ART = [...housing, ...edges];

export function drawOrbitBlade(image?: CanvasImageSource): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(4, 4);
  if (image) ctx.drawImage(image, 0, 0, 48, 48);
  for (const [fill, path] of image ? edges : ORBIT_BLADE_ART) {
    ctx.fillStyle = fill;
    ctx.globalAlpha = image ? 0.81 : 1;
    ctx.fill(new Path2D(path), "evenodd");
  }
  return canvas;
}
