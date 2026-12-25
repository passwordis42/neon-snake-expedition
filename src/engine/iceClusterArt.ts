/** 只在初始化时画一次，和冰壳、火焰复用战斗图集。弹头一律以 +X 为前方。 */
export const ICE_CLUSTER_TEX = ["frostSpear", "frostFuse", "frostPlate", "seeker", "targetGate"] as const;
export type IceClusterTex = typeof ICE_CLUSTER_TEX[number];
export function isIceClusterTex(tex: string): tex is IceClusterTex {
  return (ICE_CLUSTER_TEX as readonly string[]).includes(tex);
}

export function paintIceClusterArt(g: CanvasRenderingContext2D, tex: IceClusterTex, s: number) {
  g.scale(s / 120, s / 120);
  const fill = (color: string, d: string) => {
    g.fillStyle = color;
    g.fill(new Path2D(d));
  };
  switch (tex) {
    case "frostSpear":
      // 带有深色切面的枪尖，和纯白光束叠在一起也能看清边缘。
      fill("#062653", "M-58 0L-34 -30 -9 -34 58 0 -9 34 -34 30Z");
      fill("#49bdff", "M-51 0L-32 -26 -11 -30 53 0 -11 30 -32 26Z");
      fill("#edffff", "M-51 0L-32 -26 -11 -30 53 0 -16 -11Z");
      fill("#327ae5", "M-51 0L-18 8 53 0 -11 30 -32 26Z");
      fill("#bdffff", "M-47 0L-18 -10 53 0 -18 9Z M-32 26L-18 9 -11 30Z");
      fill("#ffffff", "M-26 0L-16 -9 53 0Z M-45 -6L-31 -24 -17 -26Z");
      break;
    case "frostFuse":
      // 六瓣断开的保险环。中心透明，露出原来的机甲和冰壳。
      for (let i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3);
        fill("#184296", "M37 -23L46 -19 58 0 46 19 37 23 43 0Z");
        fill("#cfffff", "M40 -19L46 -16 55 0 46 16 40 19 48 0Z");
        fill("#5cfcff", "M42 -7L46 0 42 7 30 0Z");
        fill("#fff", "M42 -7L46 0 30 0Z");
      }
      break;
    case "frostPlate":
      // 防护板的深蓝底和两侧铆接边。
      fill("#083374cd", "M45 0L20 -56 -16 -40 1 0 -16 40 20 56Z");
      fill("#3aeaff9c", "M40 0L18 -51 -12 -37 6 0 -12 37 18 51Z");
      fill("#e1ffff", "M41 0L18 -50 9 -46 26 0 9 46 18 50Z");
      fill("#bbffff", "M-7 -33L11 -19 20 0 11 19 -7 33 8 0Z");
      break;
    case "seeker":
      // 子弹药保留黑色描边，便于在主爆炸的亮部追踪。
      fill("#11162d", "M-56 -47L-26 -42 2 -24 28 -24 58 0 28 24 2 24 -26 42 -56 47 -44 22 -54 12 -54 -12 -44 -22Z");
      fill("#8195b9", "M-46 -39L-26 -35 0 -18 -40 -16Z M-46 39L-26 35 0 18 -40 16Z");
      fill("#ffe19b", "M-40 -16L24 -16 49 0 24 16 -40 16Z");
      fill("#ff9c31", "M-40 0L49 0 24 16 -40 16Z");
      fill("#273151", "M-19 -16H-4L4 0 -4 16H-19L-12 0Z");
      fill("#fff", "M10 -12L24 -12 49 0 10 -4Z M-50 -10H-42V10H-50Z");
      break;
    case "targetGate":
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        fill("#fff", "M47 -29V-41L41 -47H29V-55H46L55 -46V-29Z M55 -8V8L39 0Z");
      }
  }
}
