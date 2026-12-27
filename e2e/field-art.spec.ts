import { expect, test } from "@playwright/test";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
  });
});

test("蛇身实际装配 20 把基础武器与 12 把超级武器各自的战场贴图", async ({ page }) => {
  const weapons = [
    ...BASE_WEAPON_IDS.map((id) => ({ id, ultimate: false })),
    ...EVOS.map(({ to }) => ({ id: to, ultimate: true })),
  ];
  const drawn = await page.evaluate((weapons) => {
    const g = window.__NS.game;
    const mount = g.run!.segs.find((s) => s.weaponId)!;
    // 复用同一节，确保换装时精灵池真的切换贴图。
    return weapons.map(({ id, ultimate }) => {
      Object.assign(mount, { ...g.cam, kind: ultimate ? "ultimate" : "weapon", weaponId: id, weaponLv: ultimate ? 5 : 1 });
      g.renderWorld();
      g.app.render();
      const key = "turrets/" + id;
      const texture = g.registry.get(key);
      const visible = g.actorLayer.children.some((s) =>
        s.visible && s.alpha > 0 && s.width > 0 && "texture" in s && s.texture === texture);
      return visible && g.registry.hasFile(key) ? id : null;
    });
  }, weapons);
  expect(drawn).toHaveLength(32);
  expect(drawn).toEqual(weapons.map(({ id }) => id));
});

test("武器箱上方提示随拾取消失，减弱动态时静止，重要交互各有标记", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const head = r.segs[0];
    const at = { x: g.cam.x, y: g.cam.y + 18 / g.zoom };
    Object.assign(head, { x: at.x - 110, y: at.y });
    g.enemies = [];
    g.pickups = [];
    g.hazards = [];
    g.gizmos = [];
    g.settings.reduceMotion = true;
    const root = g.fieldMarkers.root;
    function marks() {
      g.renderWorld();
      if (!root.visible || root.parent !== g.world) return [];
      return root.children.filter((s) => s.visible && s.alpha > 0).map((s) => ({ name: s.label, x: s.x, y: s.y }));
    }
    g.dropCrate(at.x, at.y);
    const xp = r.xp;
    g.addNormal();
    const guns = g.armoryUsed();
    const crate = marks().find((m) => m.name === "crate");
    const crateSprite = () => g.actorLayer.children.some((s) =>
      s.visible && "texture" in s && s.texture === g.registry.get("pickups/crate"));
    const before = crateSprite() && g.registry.hasFile("pickups/crate");
    g.time += 0.43;
    r.runT += 0.43;
    const reduced = marks().find((m) => m.name === "crate");
    const oldX = head.x;
    head.x = at.x;
    g.updatePickups(1 / 60);
    head.x = oldX;
    const after = marks();
    const gone = !crateSprite() && r.xp === xp && g.armoryUsed() === guns + 1;

    // 依次放在同一空位，消除同屏避让与随机地图对单物体测试的影响。
    const labels = () => marks().map((m) => m.name);
    g.pickups = [{ ...at, kind: "coin", v: 1 }, { ...at, kind: "gem", v: 1 }];
    const common = labels();
    g.pickups = [{ ...at, kind: "relic", v: 1 }];
    const relic = labels();
    g.pickups = [];
    g.portals = [{ ...at, type: "treasure", life: 15 }];
    const portal = labels();
    g.portals = [];
    g.altars = [{ ...at, life: 15 }];
    const altar = labels();
    g.altars = [];
    g.repairPad = at;
    const repair = labels();
    g.repairPad = null;
    g.startLiveEvent("orbital_drop");
    Object.assign(g.liveEvent!, at);
    const drop = labels();
    g.liveEvent = null;
    g.phase = "rest";
    g.station = at;
    const supply = labels();
    return { crate, above: !!crate && crate.y < at.y, before, reduced, after, gone, common, relic, portal, altar, repair, drop, supply };
  });
  expect(result.before && result.above).toBe(true);
  expect(result.reduced).toEqual(result.crate);
  expect(result.gone).toBe(true);
  expect(result.after).toEqual([]);
  expect(result.common).toEqual([]);
  for (const name of ["relic", "portal", "altar", "repair", "drop", "supply"] as const) {
    expect(result[name], name).toContain(name);
  }
});

test("回血苹果显示醒目标牌，拾取后回血、移除标记并保留屏外低血量引导",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, h=g.run!.segs[0];
    h.hp=1;
    g.settings.reduceMotion=true;
    g.enemies=[];
    g.pickups=[{kind:"apple",x:g.cam.x+80/g.zoom,y:g.cam.y,v:1}];
    const apple=g.pickups[0];
    const observe=()=>{
      g.renderWorld();
      g.syncCrisisHud();
      const tag=g.fieldMarkers.root.children.find(m=>m.visible && m.label==="apple");
      return {tag:tag?[tag.x,tag.y]:null,arrow:!!document.querySelector("#appleGuide .apple-arrow")};
    };
    const before=observe();
    g.run!.runT+=.45;
    const still=observe();
    apple.x+=2*g.viewW/g.zoom;
    const outside=observe();
    apple.x=h.x; apple.y=h.y;
    g.updatePickups(1/60);
    return {before,still,outside,after:observe(),hp:h.hp};
  });
  expect(result.before.tag).not.toBeNull();
  expect(result.before.arrow).toBe(false);
  expect(result.still).toEqual(result.before);
  expect(result.outside).toEqual({tag:null,arrow:true});
  expect(result.hp).toBeGreaterThan(1);
  expect(result.after).toEqual({tag:null,arrow:false});
});
