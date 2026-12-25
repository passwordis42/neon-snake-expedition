import type { District } from "../gameplay/district";

/** 同一块铆接钢板采用不同区段的走线和压印。战场与飞行画面共享纹样。 */
export const DISTRICTS: Record<District, { code: string; base: string; neon: [number, number, number] }> = {
  elite_zone: { code: "EX", base: "#24131a", neon: [0xff713e,0xffaf49,0xed4587] },
  repair_zone: { code: "R+", base: "#082326", neon: [0x38f5b4,0x51afff,0xd5ff78] },
  black_market_zone: { code: "BM", base: "#191932", neon: [0xfaad46,0x6e72ff,0x5ee9ff] },
  treasure: { code: "AU", base: "#251c12", neon: [0xffce4b,0xf77b24,0xf0e8b1] },
  orchard: { code: "O2", base: "#0a221c", neon: [0x96ff62,0x2fe6c5,0x59ab55] },
  trial: { code: "TR", base: "#250f23", neon: [0xff4186,0x9366fe,0x2dddea] },
  cursed: { code: "Ø", base: "#110e25", neon: [0xae74ff,0x5c68ff,0xde42ff] },
};

export function districtTile(id: District, surface?: CanvasImageSource | null): HTMLCanvasElement {
  const { base, neon } = DISTRICTS[id];
  const tile = document.createElement("canvas");
  tile.width = tile.height = 512;
  const g = tile.getContext("2d")!;
  const color = (i: number) => "#" + neon[i].toString(16).padStart(6, "0");
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  // 沿用章节原画的金属材质。压低亮度，避免与敌方弹道抢视觉层级。
  if (surface) {
    g.save();
    g.globalCompositeOperation = "screen";
    g.globalAlpha = .55;
    g.drawImage(surface, 0, 0, 512, 512);
    g.restore();
  }
  for (let x = 0; x < 512; x += 128) for (let y = 0; y < 512; y += 128) {
    g.fillStyle = "#0004";
    g.fillRect(x, y, 128, 2);
    g.fillRect(x, y, 2, 128);
    g.fillStyle = "#ffffff0d";
    g.fillRect(x+2, y+2, 126, 1);
    for (const dx of [9,119]) g.fillRect(x+dx, y+8, 3, 3);
  }
  g.translate(256, 256);
  g.globalAlpha = .19;
  g.strokeStyle = g.fillStyle = color(0);
  g.lineWidth = 4;
  const turn = 2*Math.PI;
  function ring(radius: number, sides: number, rotation = 0) {
    g.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rotation + turn*i/sides;
      g.lineTo(radius*Math.cos(a), radius*Math.sin(a));
    }
    g.closePath();
    g.stroke();
  }
  switch (id) {
    case "elite_zone":
      ring(97, 8, Math.PI/8);
      for (let i = 0; i < 4; i++) {
        g.fillRect(59,-5,65,10);
        for (let j = 0; j < 8; j++) {
          g.save();
          g.translate(-200+j*40,206);
          g.transform(1,0,-.7,1,0,0);
          g.fillRect(0,0,19,26);
          g.restore();
        }
        g.rotate(Math.PI/2);
      }
      break;
    case "repair_zone":
      ring(104, 8, Math.PI/8);
      g.fillRect(-18,-64,36,128);
      for (const sign of [-1,1]) g.fillRect(sign*18,-18,sign*46,36);
      g.strokeStyle = color(1);
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(96,8); g.lineTo(152,8); g.lineTo(184,-24); g.lineTo(256,-24);
        g.stroke();
        g.rotate(Math.PI/2);
      }
      break;
    case "black_market_zone":
      for (const y of [-202,54]) {
        g.strokeStyle = color(y < 0 ? 0 : 2);
        g.strokeRect(-181,y,362,148);
        for (let x = -164; x < 140; x += 18) g.fillRect(x,y+20, 3+Math.abs(x%11),62);
        g.strokeRect(84,y+100,73,28);
        g.fillRect(-164,y+104,131,12);
      }
      break;
    case "treasure":
      for (const r of [78,154,186]) ring(r,12,Math.PI/12);
      for (let i = 0; i < 24; i++) {
        g.fillRect(156,-5,18,10);
        if (i%4 === 0) g.fillRect(82,-8,56,16);
        g.rotate(turn/24);
      }
      ring(52,6);
      break;
    case "orchard":
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        g.save();
        g.translate(x*128+(y%2)*64,y*128);
        g.strokeStyle = color((x+y)%2 ? 1 : 0);
        ring(65,6,Math.PI/6);
        if ((x-y)%2 === 0) ring(42,6,Math.PI/6);
        g.restore();
      }
      break;
    case "trial":
      g.lineWidth = 10;
      for (let y = -154; y <= 154; y += 77) {
        g.beginPath();
        g.moveTo(-92,y+29); g.lineTo(0,y-24); g.lineTo(92,y+29); g.stroke();
      }
      for (const sign of [-1,1]) {
        g.fillRect(sign*164,-256,7,512);
        for (let y = -241; y < 256; y += 64) g.fillRect(sign*180,y,4,28);
      }
      break;
    case "cursed":
      for (let i = 0; i < 11; i++) {
        g.strokeStyle = color(i%3);
        ring(40+16*i, 5, i*.17);
      }
      g.globalAlpha = .64;
      g.fillStyle = "#06031a";
      g.beginPath(); g.arc(0,0,32,0,turn); g.fill();
      break;
  }
  return tile;
}
