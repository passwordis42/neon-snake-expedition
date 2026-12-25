// 飞刃与舰载武器共用灰度机甲切面，放进战斗图集后按攻击类型着色。
export const WING_BLADE_TEX = ["wbSaber", "wbRotor", "wbPod", "wbVolt", "wbLock"] as const;
export type WingBladeTex = typeof WING_BLADE_TEX[number];
export function isWingBladeTex(tex: string): tex is WingBladeTex {
  return (WING_BLADE_TEX as readonly string[]).includes(tex);
}

export function paintWingBladeArt(g: CanvasRenderingContext2D, tex: WingBladeTex, s: number) {
  g.save();
  g.scale(s / 122, s / 122);
  g.lineJoin = "round";
  const plate = (d: string, fill = "#fff", edge = "", width = 2) => {
    const p = new Path2D(d);
    g.fillStyle = fill;
    g.fill(p);
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = width;
      g.stroke(p);
    }
  };
  switch (tex) {
    case "wbSaber":
      // 刃尖朝前，缺口与第二条刃线在运动中保留方向感。
      plate("M-44 -57 Q66 -28 39 20 L28 11 Q24 37 -41 55 Q-2 32 -5 22 L7 22 Q24 -3 -9 -29 L-20 -26Z",
        "#ffffff88", "#fff", 3);
      plate("M-44 -57 Q66 -28 39 20 L31 8 Q41 -22 -44 -57");
      plate("M19 -20 L32 -9 Q42 35 -41 55 Q21 25 19 -20", "#ffffffcc");
      plate("M-50 -43 L-30 -32 L-19 -18 L-32 -22Z M-42 33 L-15 18 L-23 30Z");
      break;
    case "wbRotor":
      for (let i = 0; i < 3; i++) {
        plate("M-7 -11 Q-3 -32 24 -34 L19 -42 Q43 -34 57 -6 Q40 -58 2 -51 L9 -43 Q-24 -39 -7 -11Z",
          "#ffffff66", "#ffffffdf", 2.5);
        plate("M-13 -53 Q7 -60 23 -54 L8 -52 L-6 -48Z M-3 -15 Q5 -29 25 -28 Q14 -25 7 -14Z");
        g.rotate(Math.PI * 2 / 3);
      }
      plate("M-8 0 L0 -12 L8 0 L0 12Z");
      break;
    case "wbPod":
      // 可辨的尖鼻、两侧折翼和后方推进器。实体深色内衬来自非加色图层。
      plate("M54 0 L16 -18 L-14 -49 L-40 -42 L-26 -18 L-49 -18 L-54 0 L-49 18 L-26 18 L-40 42 L-14 49 L16 18Z",
        "#222", "#eee", 5);
      plate("M42 0 L6 -12 L-32 -8 L-37 0 L-32 8 L6 12Z", "#777");
      plate("M42 0 L-31 0 L-20 9 L12 9Z M-49 -7 L-39 -7 L-39 7 L-49 7Z");
      for (let i = 0; i < 2; i++) {
        plate("M6 -18 L-17 -24 L-31 -39 L-17 -42Z", "#bbb");
        plate("M-11 -22 L-22 -33 L-10 -31 L5 -17Z");
        g.scale(1, -1);
      }
      break;
    case "wbVolt":
      plate("M-58 0 L-6 -18 L-12 -4 L36 -12 L25 -4 L56 -2 L1 13 L9 3 L-32 15 L-20 4Z");
      plate("M-31 -15 L-20 -35 L-5 -24 L27 -50 L-5 -12 L-17 -22Z M-9 21 L14 15 L12 32 L44 19 L4 46 L3 26Z", "#ffffffc9");
      break;
    case "wbLock":
      // 镂空的电磁拘束栅，保留中心的目标轮廓。
      for (let i = 0; i < 6; i++) {
        plate("M-23 -45 L-15 -53 L15 -53 L23 -45 L9 -45 L0 -35 L-9 -45Z", "#ffffff7d", "#fff", 2.5);
        plate("M0 -39 L-5 -46 L5 -46Z M-9 -59 L9 -59 L5 -56 L-5 -56Z");
        g.rotate(Math.PI / 3);
      }
  }
  g.restore();
}
