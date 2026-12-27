// 飞刃与舰载武器共用灰度机甲切面，放进战斗图集后按攻击类型着色。
export const WING_BLADE_TEX = ["wbSaber", "wbRotor", "wbPod", "wbVolt", "wbLock", "wbSwiftEdge", "wbSawEdge", "wbMaulEdge", "wbRoyalEdge", "wbDeck", "wbCompass", "wbBoomerang"] as const;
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
    case "wbBoomerang":
      // 折角与镂空一眼区分圆锯。单色明暗切面让去程、回程可在一张图集上分别着色。
      plate("M-25 -55 Q-10 -55 0 -45 L31 -10 Q39 0 31 10 L0 45 Q-10 55 -25 55 L-18 34 L5 0 L-18 -34Z","#616171","#040b19",6);
      plate("M-25 -55 Q-10 -55 0 -45 L31 -10 Q39 0 31 10 L0 45 Q-10 55 -25 55 L-12 37 L16 0 L-12 -37Z","#fff");
      for (let i=0; i<2; i++) {
        plate("M-21 -52 L-10 -46 L24 -7 L14 -10 L-11 -38Z","#b8b8b8");
        plate("M-12 -27 L-1 -40 L4 -35 L-8 -22Z M-5 -17 L7 -31 L10 -27 L-2 -13Z","#111827");
        plate("M-25 -55 L-18 -34 L-12 -39Z","#eee");
        g.scale(1,-1);
      }
      plate("M9 0L20 -11L31 0L20 11Z","#111827");
      plate("M15 0L20 -5L25 0L20 5Z");
      break;
    case "wbSwiftEdge":
    case "wbMaulEdge":
    case "wbRoyalEdge":
      // 实体刃翼，始终画在机身上，不随加色刀光淡出。暗背、彩色血槽和白钢刃口分层。
      for (let i=0; i<2; i++) {
        if (tex==="wbSwiftEdge") {
          plate("M-14 21 Q13 55 58 7 Q28 21 7 14 L1 12 L-6 21Z","#18848a","#040b1c",4);
          plate("M-9 21 Q13 45 55 9 Q24 26 2 16Z","#21ffd7");
          plate("M-12 22 Q16 58 58 7 Q17 43 -12 22Z","#ecffff");
          plate("M4 18 Q21 25 42 15 Q22 28 4 22Z","#f9ffff");
        } else if (tex==="wbMaulEdge") {
          plate("M31 5 L44 4 Q54 18 53 44 L32 36 L30 30 L37 27 L37 13Z","#563896","#080921",4);
          plate("M36 6 L44 6 L49 38 L36 35 L42 30 L41 12Z","#cc79ff");
          plate("M43 5 Q54 18 53 44 L45 38 L46 26 L44 13Z","#fffaff");
          plate("M40 10 L43 11 L44 31 L40 34Z","#feedff");
        } else {
          plate("M-12 20 L9 40 L56 39 L18 28 L5 19Z M3 15 L20 22 L58 13 L27 9 L17 8Z","#985014","#0c1022",4);
          plate("M-7 21 L12 36 L52 38 L15 29Z M7 14 L21 20 L55 13 L23 11Z","#ffd249");
          plate("M6 27 L21 36 L56 39 L23 30Z M16 15 L27 20 L58 13Z","#fffad2");
          plate("M20 35 L56 39 L25 32Z M23 16 L30 19 L58 13Z","#ffffff");
        }
        g.scale(1,-1);
      }
      break;
    case "wbSawEdge":
      // 保留原机上橙色轴承，钢齿独立转动。
      for (let i=0; i<10; i++) {
        plate("M-18 -38 L-4 -46 L17 -57 L11 -42 L18 -39 L8 -34Z","#748ca0","#090d20",4);
        plate("M-15 -39 L16 -56 L9 -46Z","#fff");
        plate("M-11 -38 L10 -43 L16 -40 L3 -35Z","#ffc967");
        g.rotate(Math.PI/5);
      }
      break;
    case "wbDeck":
      // 甲板锚座与外环朝向飞机，内侧箭头保留机型识别色。
      for (let i=0;i<4;i++) {
        plate("M-28 -43 L-15 -53 L15 -53 L28 -43 L22 -30 L-22 -30Z","#697c98","#0b1022",6);
        plate("M-20 -45 L-12 -50 L12 -50 L20 -45Z","#e1faff");
        g.rotate(Math.PI/2);
      }
      plate("M-31 -24 L19 -24 L36 0 L19 24 L-31 24Z","#070c20","#1f3248",4);
      break;
    case "wbCompass":
      plate("M-22 -36 L55 0 L-22 36 L-7 0Z");
      break;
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
