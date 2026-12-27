import { describe, expect, it } from "vitest";
import { TUTORIAL } from "../src/config/r15";
import type { Game } from "../src/engine/Game";
import { planFieldMarkers } from "../src/gameplay/fieldMarkers";
import { createGizmo } from "../src/gameplay/r10";
import { createEvent } from "../src/gameplay/r4";

const crate = (x: number, y: number) => ({ kind: "crate" as const, x, y, v: 1 });
function scene() {
  return {
    state: "play", phase: "fight", settings: { reduceMotion: false },
    viewW: 1200, viewH: 800, zoom: 1, cam: { x: 600, y: 400 }, camPad: { left: 0, right: 0, bottom: 0 },
    run: { segs: [{ x: 600, y: 400 }], runT: 0 },
    station: { x: 920, y: 260 }, marketMark: { x: 100, y: 140 },
    bullets: [], strikes: [], enemies: [], pickups: [], altars: [], portals: [], gizmos: [],
  } as unknown as Game;
}

describe("战场交互提示", () => {
  it("只标可交互物件，黑市布景、金币、经验和已过期入口不打标", () => {
    const g = scene();
    g.pickups = [
      { x: 80, y: 200, kind: "gem", v: 1 }, { x: 170, y: 200, kind: "coin", v: 1 },
      { x: 240, y: 200, kind: "apple", v: 1 }, { x: 340, y: 200, kind: "relic", v: 1 },
    ];
    g.portals = [{ x: 400, y: 500, life: 20, type: "treasure" }, { x: 700, y: 500, life: 0, type: "cursed" }];
    g.altars = [{ x: 1000, y: 500, life: 10 }, { x: 900, y: 500, life: 0 }];
    g.repairPad = { x: 570, y: 500 };
    expect(planFieldMarkers(g).map((m) => m.text).sort()).toEqual(["回血苹果", "芯片", "黄金宝库 · 盘踞进入", "神秘祭坛", "修复站"].sort());
    g.phase = "return";
    expect(planFieldMarkers(g).find((m) => m.kind === "supply")?.text).toBe("开始下一波");
    g.phase = "rest";
    g.repairPad = null;
    g.liveEvent = createEvent("orbital_drop", 710, 300);
    expect(planFieldMarkers(g).map((m) => m.text).sort()).toEqual(["回血苹果", "芯片", "黄金宝库 · 盘踞进入", "神秘祭坛", "开始下一波", "装备空投 · 停留4秒"].sort());
    g.liveEvent.done = true;
    expect(planFieldMarkers(g).some((m) => m.kind === "drop")).toBe(false);
  });

  it("只在附近且未冷却时提示可触发的电容和冰柱", () => {
    const g = scene();
    g.gizmos = [createGizmo(1, "capacitor", 480, 400), createGizmo(2, "frostpillar", 750, 400),
      createGizmo(3, "heatvent", 570, 300), createGizmo(4, "gravityanchor", 600, 510)];
    expect(planFieldMarkers(g).map((m) => m.text)).toEqual(["靠近蓄电", "靠近清弹"]);
    g.gizmos[0].cd = 4;
    g.gizmos[1].x = 980;
    expect(planFieldMarkers(g)).toEqual([]);
  });

  it("武器箱优先，窄屏给远端目标留小箭头，镜头缩放不影响文字大小", () => {
    const g = scene();
    g.viewW = 390;
    g.pickups = [crate(430, 280), crate(525, 280), crate(630, 280), crate(735, 280)];
    g.repairPad = { x: 520, y: 460 };
    const markers = planFieldMarkers(g);
    expect(markers.filter((m) => m.text).map((m) => m.text)).toEqual(["武器箱", "武器箱", "武器箱"]);
    expect(markers.filter((m) => !m.text)).toHaveLength(2);
    g.zoom = 1.25;
    const nearest = planFieldMarkers(g)[0];
    expect(nearest.x).toBe(630);
    expect(nearest.width * nearest.scale * g.zoom).toBeCloseTo(markers[0].width * markers[0].scale);
  });

  it("避开小地图等 HUD 面板，文字放到箱子下方时箭头反向", () => {
    const g = scene();
    g.pickups = [crate(1060, 160)];
    const blocked = [{ left: 1040, top: 15, right: 1180, bottom: 133 }];
    expect(planFieldMarkers(g)[0].above).toBe(true);
    expect(planFieldMarkers(g, blocked)[0]).toMatchObject({ above: false, text: "武器箱" });
  });

  it("靠上时翻到下方，侧边显示小箭头，镜头外和触控区不显示", () => {
    const g = scene();
    g.camPad.bottom = 160;
    g.pickups = [crate(200, 15), crate(3, 250), crate(-40, 500), crate(530, 730)];
    const markers = planFieldMarkers(g);
    expect(markers).toHaveLength(2);
    expect(markers.find((m) => m.x === 200)).toMatchObject({ above: false, text: "武器箱" });
    expect(markers.find((m) => m.x < 23)).toMatchObject({ above: true, text: "" });
  });

  it("360 竖屏的初始武器箱保留整块文字，尖端对准箱体，重叠掉落只显示一次", () => {
    const g = scene();
    g.viewW = 360;
    g.zoom = 0.92;
    const x = g.cam.x + TUTORIAL.crateAhead;
    g.pickups = [crate(x, 400), crate(x, 400)];
    const markers = planFieldMarkers(g);
    expect(markers).toHaveLength(1);
    const [m] = markers;
    expect(m).toMatchObject({ above: true, text: "武器箱", x });
    const right = g.viewW / 2 + (m.x - g.cam.x + (m.width - m.pinX) * m.scale) * g.zoom;
    expect(right).toBeLessThan(g.viewW);
  });

  it("避让蛇头和其他标记，敌弹经过时保持位置并降低透明度", () => {
    const g = scene();
    g.pickups = [crate(600, 444), crate(840, 400), crate(875, 400)];
    const markers = planFieldMarkers(g);
    expect(markers.map((m) => m.above)).toEqual([false, true, false]);
    expect(markers[1].alpha).toBe(1);
    g.bullets = [{ x: 850, y: 360, r: 5, enemy: true } as Game["bullets"][number]];
    expect(planFieldMarkers(g)[1]).toMatchObject({ above: true, alpha: 0.32 });
    g.bullets[0].enemy = false;
    expect(planFieldMarkers(g)[1].alpha).toBe(1);
  });

  it("提示只随战斗时钟微动，暂停或减弱动态时静止，拾取或离场即消失", () => {
    const g = scene();
    g.pickups = [crate(760, 400)];
    const [start] = planFieldMarkers(g);
    expect(start).toMatchObject({ x: 760, text: "武器箱", above: true });
    expect(start.y).toBeLessThan(400 - 23);
    g.run!.runT += 0.45;
    const [later] = planFieldMarkers(g);
    expect(later.y).toBeLessThan(start.y);
    g.state = "pause";
    g.time = 200;
    expect(planFieldMarkers(g)).toEqual([later]);
    g.settings.reduceMotion = true;
    expect(planFieldMarkers(g)).toEqual([start]);
    g.state = "menu";
    expect(planFieldMarkers(g)).toEqual([]);
    g.state = "play";
    g.pickups = [];
    expect(planFieldMarkers(g)).toEqual([]);
  });
});

it("回血苹果与武器箱区分颜色，成堆共用标记，远端只留十字，拾取后重排", () => {
  const g=scene();
  const apple=(x:number,y:number)=>({kind:"apple" as const,x,y,v:1});
  g.pickups=[apple(150,400),apple(320,400),apple(760,400),apple(770,400),crate(920,400)];
  const marks=planFieldMarkers(g);
  expect(marks[0].kind).toBe("crate");
  const apples=marks.filter(m=>m.kind==="apple");
  expect(apples.map(m=>m.text)).toEqual(["回血苹果","回血苹果",""]);
  expect(apples[0].color).not.toBe(marks[0].color);
  expect(apples[0].x).toBe(760);
  g.pickups.splice(2,2);
  expect(planFieldMarkers(g).filter(m=>m.kind==="apple").map(m=>m.text)).toEqual(["回血苹果","回血苹果"]);
});
