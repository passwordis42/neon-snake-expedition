/** 歼星炮与瘟疫新星的白模贴图。只在创建战斗图集时描画，实战时按层着色。 */
export const STAR_PLAGUE_TEX = ["novaRail", "novaPull", "novaLock", "sporeCell", "sporeWeb"] as const;
export type StarPlagueTex = typeof STAR_PLAGUE_TEX[number];

export function isStarPlagueTex(tex: string): tex is StarPlagueTex {
  return (STAR_PLAGUE_TEX as readonly string[]).includes(tex);
}

export function paintStarPlagueArt(g: CanvasRenderingContext2D, tex: StarPlagueTex, size: number): void {
  g.save();
  g.scale(size / 122, size / 122);
  g.lineJoin = "round";
  g.lineCap = "round";
  const facet = (path: string, light = 1) => {
    g.fillStyle = "rgba(255,255,255," + light + ")";
    g.fill(new Path2D(path));
  };
  const line = (path: string, width: number, light = 1) => {
    g.lineWidth = width;
    g.strokeStyle = "rgba(255,255,255," + light + ")";
    g.stroke(new Path2D(path));
  };
  switch (tex) {
    case "novaRail":
      // 双层轨道加速翼，纵向压缩后仍能辨认前进方向。
      for (let i = 0; i < 2; i++) {
        facet("M57 0 L8 -37 -24 -37 15 0 Z");
        facet("M8 -7 L-26 -33 -55 -33 -29 -9 Z", 0.65);
        facet("M46 -15 L24 -34 43 -34 55 -18 Z", 0.48);
        g.scale(1, -1);
      }
      break;
    case "novaPull":
      // 从中心向外弯折的三条吸积臂，中间挖空供暗色星核透出。
      for (let i = 0; i < 3; i++) {
        facet("M-6 -15 C15 -30 46 -19 56 12 C38 -15 16 -18 2 -8 Z", 0.95);
        facet("M2 -24 C23 -39 49 -23 57 6 C42 -22 27 -24 15 -21 Z", 0.48);
        line("M6 -32 Q28 -45 48 -22", 1.7, 0.78);
        facet("M-4 -32 L3 -40 12 -42 6 -34 Z");
        g.rotate(Math.PI * 2 / 3);
      }
      break;
    case "novaLock":
      // 四爪锁定框与裂开的装甲，下方为破甲缺口。中心不遮挡敌人的弱点。
      for (let i = 0; i < 4; i++) {
        facet("M-50 -26 V-43 L-42 -51 H-25 L-34 -41 H-41 V-34 Z");
        facet("M-8 -58 L0 -43 8 -58 Z");
        line("M-29 -36 L-35 -30 V-21", 3, 0.74);
        g.rotate(Math.PI / 2);
      }
      facet("M-14 31 L-3 35 -6 42 -1 44 -4 53 -14 45 Z");
      facet("M1 33 L14 30 14 45 0 55 4 43 0 41 Z");
      break;
    case "sporeCell":
      // 六角机械孢子，内层独立亮芯，外圈为断开的金属装甲。
      for (let i = 0; i < 6; i++) {
        facet("M-22 -45 L-8 -52 18 -48 25 -42 13 -34 -17 -34 Z");
        facet("M-16 -28 L14 -28 6 -12 -7 -12 Z", 0.42);
        facet("M-8 -31 L4 -32 7 -27 -7 -27 Z", 0.85);
        g.rotate(Math.PI / 3);
      }
      facet("M0 -16 L14 -8 14 8 0 16 -14 8 -14 -8 Z");
      break;
    case "sporeWeb":
      // 从地面攀附到装甲的分支菌丝。上下保留空隙用于显示血条与朝向。
      for (let i = 0; i < 2; i++) {
        line("M-52 -25 L-41 -10 -50 7 -36 29 -16 35 1 48", 5);
        line("M-41 -10 L-35 -33 -24 -40 M-50 7 L-55 20 -42 36 -18 43 M-36 29 L-31 14 -22 9 M-16 35 L-7 23", 3.5, 0.9);
        facet("M-52 -36 L-47 -26 -52 -19 -56 -28 Z M-19 -44 L-21 -32 -33 -27 -31 -38 Z M-28 11 L-22 2 -17 8 -24 16 Z");
        facet("M-51 9 L-31 14 -37 26 Z M-43 -9 L-47 -19 -36 -33 Z", 0.48);
        g.scale(-1, 1);
      }
      break;
  }
  g.restore();
}
