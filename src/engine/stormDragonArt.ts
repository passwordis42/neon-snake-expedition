/** 单次烘进战斗图集。弹芯用实色层，拖尾和刃光用叠加层。 */
export const STORM_DRAGON_TEX = [
  "coilDart", "coilBarrel", "coilFuse", "coilSkip", "coilVolt", "coilFork", "coilCorona",
  "drakeFang", "drakeTail", "drakeScale", "drakeHunt", "drakeBrand", "drakeWing", "drakeCrust",
] as const;
export type StormDragonTex = typeof STORM_DRAGON_TEX[number];
export function isStormDragonTex(t: string): t is StormDragonTex {
  return (STORM_DRAGON_TEX as readonly string[]).includes(t);
}

export function paintStormDragonArt(c: CanvasRenderingContext2D, key: StormDragonTex, size: number) {
  c.scale(size / 128, size / 128);
  c.lineJoin = "round";
  c.lineCap = "round";
  const fill = (d: string, color = "#fff") => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const line = (d: string, width: number, color = "#fff") => {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(new Path2D(d));
  };
  const repeat = (n: number, f: () => void) => {
    for (let i = 0; i < n; i++) { f(); c.rotate(2 * Math.PI / n); }
  };
  switch (key) {
    case "coilDart":
      fill("M-62 -42 -10 -40 28 -25 62 0 28 25 -10 40 -62 42 -18 0Z");
      fill("M-20 -30 5 0 -20 30 48 0Z","#162048");
      break;
    case "coilBarrel":
      fill("M-60 -35 -37 -53 39 -53 60 -35 60 35 39 53 -37 53 -60 35Z","#08132c");
      fill("M-52 -18 -34 -38 18 -38 18 37 -34 37 -52 17Z","#729abe");
      fill("M-44 -13 13 -13 13 13 -44 13Z M29 -41 48 -29 48 29 29 41Z","#f1fcff");
      break;
    case "coilFuse":
      repeat(6, () => fill("M29 -14 48 -23 61 -9 42 4 34 10Z"));
      fill("M-23 0 0 -23 23 0 0 23Z");
      break;
    case "coilSkip":
      line("M-50 -48 2 0 -50 48 M3 -43 51 0 3 43",15);
      break;
    case "coilVolt":
      fill("M-62 -8 7 -58 -1 -12 62 -23 -7 57 6 8Z");
      break;
    case "coilFork":
      fill("M-60 -8 -16 -8 26 -43 17 -56 59 -56 46 -16 37 -28 3 0 37 28 46 16 59 56 17 56 26 43 -16 8 -60 8Z");
      break;
    case "coilCorona":
      repeat(8, () => fill("M29 -3 53 -17 42 -6 62 1 39 5 49 13Z"));
      break;
    case "drakeFang":
      fill("M-56 -45 -8 -25 -28 -55 20 -35 50 -24 62 -2 42 19 20 35 -28 55 -8 25 -56 45 -32 0Z");
      fill("M-22 -28 5 -19 46 -6 21 1 0 -5Z M-34 28 3 4 50 4 13 14Z","#51123f");
      fill("M-12 -5 38 -2 -12 5 -38 0Z");
      break;
    case "drakeTail":
      fill("M57 -14 Q31 -53 -5 -38 L9 -24 Q-27 -34 -60 -57 Q-47 -21 -12 -10 L-48 -12 Q-8 -2 -61 3 Q-20 8 4 26 L-23 25 Q19 52 53 30 L41 29 Q62 18 57 -14Z");
      fill("M48 15 Q30 -5 -34 -17 Q16 -5 24 23 L24 9Z","#c24a1e");
      break;
    case "drakeScale":
      repeat(3, () => {
        fill("M-8 -9 14 -49 37 -40 59 -6 42 -11 21 21Z");
        line("M10 -11 19 -33 41 -17",5,"#692537");
      });
      break;
    case "drakeHunt":
      repeat(3, () => fill("M33 -48 Q65 -18 57 18 L31 4 49 0 Q48 -28 33 -48Z"));
      break;
    case "drakeBrand":
      fill("M-38 44 Q-60 14 -35 -27 Q-35 -2 -20 0 Q5 -15 -2 -60 Q28 -42 27 -1 L44 -18 Q58 30 29 49 L5 60Z");
      fill("M-20 30 0 -13 18 22 0 51Z","#75233c");
      break;
    case "drakeWing":
      fill("M-61 -52 16 -39 60 -4 16 -13 32 -1 -33 -18 2 -18Z M-61 52 16 39 60 4 16 13 32 1 -33 18 2 18Z");
      break;
    case "drakeCrust":
      fill("M-55 -5 -36 -43 -3 -56 34 -46 57 -8 46 21 19 51 -21 54 -48 26Z","#552037bb");
      line("M-54 -4 -36 -43 -3 -56 25 -43 M56 -8 44 18 19 51 -16 54 M-45 27 -55 6",4,"#ffab4ce6");
      line("M-36 -43 -21 -12 -3 -6 5 11 28 14 44 18 M-21 -12 -28 6 -18 24 -21 49 M5 11 23 -17 45 -22 M-18 24 5 11",6,"#ff7939");
      line("M-27 -25 -21 -12 -3 -6 5 11 28 14 M5 11 18 -9",2,"#ffefa0");
      break;
  }
}
