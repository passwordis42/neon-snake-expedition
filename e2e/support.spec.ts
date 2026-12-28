import { openGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import type { SupportId } from "../src/gameplay/support";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

type MusicDeck = { key?: string; audio: HTMLAudioElement; gain: GainNode };
type Playback = {
  effects?: AudioBuffer;
  music?: { current?: MusicDeck; decks: MusicDeck[] };
  sfxVoices: number;
  ctx?: AudioContext;
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
});

// 固定每手补给，避免随机抽牌与辅助装备本身的测试相互干扰。
async function offerSupport(page: Page, id: SupportId) {
  await page.evaluate(id => {
    const g = window.__NS.game;
    const r = g.run!;
    r.shopUndo = null;
    r.shopOffers = [{kind:"weapon",id:"shotgun"}, {kind:"support",id}, {kind:"weapon",id:"tesla"}];
    if (r.supplySize>=4) r.shopOffers.push({kind:"weapon",id:"blaster"});
    if (r.supplySize>=5) r.shopOffers.push({kind:"weapon",id:"shotgun",grade:1});
    g.renderShop();
  }, id);
}

test("首波回站后可安装修复无人机、撤销和重新装配，下一波按时修复蛇头", async ({ page, isMobile }) => {
  const press = async (act: string) => {
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 50);
    const button = page.locator(`[data-act="${act}"]`);
    return isMobile ? button.tap() : button.click();
  };
  const gold = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
    g.enemies = [];
    g.run!.openingDraft=795; // 固定伤害卡，单独验证无人机的基础修复量。
    g.updateWave(g.waveDur);
    g.updateWave(5);
    g.dispatchAct("waveReward", "0");
    return g.run!.gold;
  });
  expect(gold).toBeGreaterThanOrEqual(26);
  await offerSupport(page,"medic");
  await expect(page.locator(".unit-offer")).toHaveCount(1);
  await expect(page.locator(".unit-offer")).toContainText("修复无人机");
  await press("installUnit");
  await expect(page.locator(".unit-offer")).toContainText("已购入");
  await expect(page.locator(".unit-offer .buy-btn")).toBeDisabled();
  expect(await page.evaluate(() => window.__NS.game.run!.shopOffers[1].sold)).toBe(true);
  await press("undoShop");
  await expect(page.locator('[data-act="installUnit"]')).toBeVisible();
  expect(await page.evaluate(() => window.__NS.game.run!.gold)).toBe(gold);
  await press("installUnit");
  await press("openBench");
  await expect(page.locator(".unit-offer")).toHaveCount(0);
  await expect(page.locator(".station-slot").first()).toBeDisabled();
  await expect(page.locator(".station-slot:has([data-unit=medic])")).toBeInViewport();
  await press("closeBench");
  const stats = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startWave();
    const h = g.run!.segs[0];
    h.hp -= 10;
    const hp = h.hp;
    g.updateSupport(1);
    const first = h.hp - hp;
    g.updateSupport(1);
    const base=h.hp-hp;
    g.run!.perks.repairYield=25;
    g.updateSupport(2);
    return [g.run!.gold, first, base, h.hp - hp - base, g.run!.segs.filter(s => s.support === "medic").length];
  });
  expect(stats).toEqual([gold - 26, 0, 3, 3.75, 1]);
});

test("把火控加速器放在两把超级武器中间，换位和撤销同步改变实战冷却", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 3;
    g.save.data.meta.slots = 1;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
    const r = g.run!;
    r.gold = 150;
    r.wave = 3;
    while (r.segs.length < 6 && g.addNormal()) {}
    Object.assign(r.segs[1], { kind: "ultimate", weaponId: "stormgun" });
    Object.assign(r.segs[3], { kind: "ultimate", weaponId: "zero" });
    Object.assign(r.segs[2], { kind: "normal", weaponId: null });
    window.__NS.skipToShop();
  });
  const slot = (i: number) => page.locator(`.station-slot[data-idx="${i}"]`);
  const rates = () => page.evaluate(() => {
    const g = window.__NS.game;
    const guns = [g.run!.segs[1], g.run!.segs[3]];
    guns.forEach(s => { s.cd = 1; });
    g.updateWeapons(0.1);
    return guns.map(s => 1 - s.cd);
  });
  await offerSupport(page,"relay");
  await page.locator('[data-act="installUnit"][data-arg="relay"]').click();
  await page.locator('[data-act="openBench"]').click();
  await expect(page.locator(".boosted")).toHaveCount(2);
  await expect(page.locator(".relay-links")).toContainText("风暴加特林");
  await expect(page.locator(".relay-links")).toContainText("绝对零度");
  await expect(page.locator(".relay-links")).toContainText("攻速 +12%");
  const boosted = await rates();
  await slot(2).click();
  await slot(5).click();
  await expect(page.locator(".boosted")).toHaveCount(0);
  const base = await rates();
  for (let i = 0; i < 2; i++) expect(boosted[i] / base[i]).toBeCloseTo(1.12);
  await page.locator('[data-act="undoShop"]').click();
  await expect(slot(2)).toContainText("火控加速器");
  await expect(page.locator(".boosted")).toHaveCount(2);
  expect(await rates()).toEqual(boosted);
  expect(await page.evaluate(() => window.__NS.game.run!.gold)).toBe(116);
});

test("机库、战斗和首领配乐流式播放并切换，关闭音乐保留开火和冲刺音效", async ({ page, isMobile }) => {
  if (isMobile) await page.touchscreen.tap(2,2);
  else await page.mouse.click(2,2);
  const playing = (track: string) => page.waitForFunction(target => {
    const a = window.__NS.game.audio as unknown as Playback;
    const deck = a.music?.current;
    if (!deck || deck.key !== target) return false;
    const el = deck.audio;
    return a.ctx?.state === "running" && (a.effects?.duration ?? 0) > 19.56 &&
      el.currentSrc && new URL(el.currentSrc).pathname.endsWith(`/audio/ost/${target}.mp3`) &&
      el.loop && !el.paused && !el.error && !el.muted && deck.gain.gain.value > 0 &&
      el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && el.currentTime > 0.08;
  }, track, { timeout: 12000 });
  await playing("T00");
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
  });
  await playing("M01");
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 4;
    g.syncBgm();
  });
  await playing("B01-1");
  await page.evaluate(() => window.__NS.game.audio.setBgmOn(false));
  // 淡出结束后，两个交叉播放的媒体元素都应暂停。
  await page.waitForFunction(() => {
    const { music } = window.__NS.game.audio as unknown as Playback;
    return !music?.current && music?.decks.length && music.decks.every(d => d.audio.paused);
  });
  const result = await page.evaluate(() => {
    const audio = window.__NS.game.audio;
    const a = audio as unknown as Playback;
    const was = a.sfxVoices;
    audio.shoot("blaster");
    audio.dash();
    return [!!a.music?.current, a.sfxVoices - was];
  });
  expect(result).toEqual([false,2]);
  await page.evaluate(() => window.__NS.game.audio.setBgmOn(true));
  await playing("B01-1");
});

test("三种辅助装备能同时上场，迟滞力场随所在蛇节移动，离开后速度恢复", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 3;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
    g.run!.wave = 3;
    g.run!.gold = 100;
    window.__NS.skipToShop();
    for (const id of ["medic", "relay", "field"] as const) {
      g.run!.shopOffers = [{kind:"support",id}];
      g.renderShop();
      g.installUnit(id);
    }
    g.startWave();
    g.terrain = { chapter: 0, walls: [], pools: [], tufts: [], caves: [], rocks: [], barrels: [], grid: new Map() };
    g.enemies = [];
    const r = g.run!;
    const h = r.segs[0];
    h.hp -= 10;
    const field = r.segs.find(s => s.support === "field")!;
    const x = h.x - 360, y = h.y;
    const e = g.spawnEnemy("grunt", false, { x, y })!;
    g.tactics.update(g, 1 / 60);
    const distance = (offset: number) => {
      Object.assign(e, { x, y, armT: 0 });
      Object.assign(field, { x: x + offset, y });
      g.updateEnemies(1 / 60);
      return Math.hypot(e.x - x, e.y - y);
    };
    const before = distance(260), inside = distance(40), after = distance(220);
    e.type = "medicDrone";
    const medicOutside = distance(260), medicInside = distance(40);
    g.renderWorld();
    g.renderHud();
    g.app.render();
    const drawn = ["field", "medic", "relay"].every(id => g.registry.textures.has("support/" + id));
    return { drawn, gold: r.gold, before, inside, after, medicOutside, medicInside };
  });
  expect(result.drawn).toBe(true);
  expect(result.gold).toBe(2);
  expect(result.before).toBeGreaterThan(0);
  expect(result.inside / result.before).toBeCloseTo(0.65);
  expect(result.after).toBeCloseTo(result.before);
  expect(result.medicInside / result.medicOutside).toBeCloseTo(0.65);
  await expect(page.locator(".segchip.support")).toHaveCount(3);
});

test("满血无人机持续环绕，辅助节离线后停飞并停止修复", async ({page})=>{
  const result = await page.evaluate(()=>{
    const g = window.__NS.game;
    g.save.data.stats.bestWave=1;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    const r=g.run!, h=r.segs[0];
    r.gold=100;
    r.wave=1;
    window.__NS.skipToShop();
    g.run!.shopOffers = [{kind:"support",id:"medic"}];
    g.renderShop();
    g.installUnit("medic");
    g.startWave();
    const unit=r.segs.find(s=>s.support==="medic")!;
    const put=g.sprites.put;
    const positions: number[][]=[];
    g.sprites.put=(...args)=>{
      if (args[0]==="medic"+unit.id) positions.push([args[2]-h.x,args[3]-h.y]);
      put(...args);
    };
    for (const t of [0,0.7,1.4,2.1]) {
      r.runT=t;
      g.renderWorld();
    }
    h.hp-=10;
    unit.invuln=0;
    g.hurtSeg(unit,999);
    g.updateSupport(2);
    g.renderWorld();
    g.sprites.put=put;
    return {positions,offline:unit.paralyzed,lost:h.maxHp-h.hp};
  });
  expect(result.offline).toBe(true);
  expect(result.lost).toBe(10);
  expect(result.positions).toHaveLength(4);
  expect(new Set(result.positions.map(([x,y])=>[Math.sign(x),Math.sign(y)].join())).size).toBe(4);
  for(const p of result.positions) expect(Math.hypot(...p)).toBeGreaterThan(49);
});

test("经验块合并播音，箱子、选卡和返回各有独立样本，静音开关生效", async ({page, isMobile}) => {
  await openGroup(page, "record");
  const codex = page.locator('.menu-panel [data-act="codex"]');
  if (isMobile) await codex.tap();
  else await codex.click();
  await page.waitForFunction(() => {
    const a = window.__NS.game.audio as unknown as Playback & {uiEffects?:AudioBuffer};
    return a.ctx?.state === "running" && (a.uiEffects?.duration ?? 0) > 10.48;
  });
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const audio = g.audio;
    const a = audio as unknown as Playback & {uiEffects?:AudioBuffer};
    audio.setBgmOn(false);
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
    const offsets: number[] = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(when, offset, duration) {
      if (this.buffer === a.uiEffects) offsets.push(offset!);
      start.call(this, when, offset, duration);
    };
    try {
      for (let i=0; i<4; i++) g.collect({kind:"gem", x:0, y:0, v:1});
      g.collect({kind:"crate", x:0, y:0, v:1});
      g.addWeaponXp(20);
      g.onAct("lv","0");
      window.__NS.skipToShop();
      g.onAct("openFusion","");
      g.onAct("closeBench","");
      audio.travel();
      const voiced = offsets.length;
      audio.setEnabled(false);
      audio.weaponCrate();
      audio.interact("lv");
      return { count: offsets.length, distinct: new Set(offsets).size, voiced };
    } finally { AudioBufferSourceNode.prototype.start = start; }
  });
  expect(result).toEqual({count:6, distinct:6, voiced:6});
});

test("辅助补给每张限购一次，再次抽到可升级，满载保护、编组拆卸、撤销和续档保留旧工坊等级", async ({page, isMobile}) => {
  const click = async (action: string, id?: string) => {
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 50);
    const button = page.locator(`[data-act="${action}"]` + (id ? `[data-arg="${id}"]` : ""));
    if (isMobile) await button.tap();
    else await button.click();
  };
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 7;
    g.save.data.supportLevels = {medic:2};
    g.save.data.meta.supply = 2;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
    g.run!.wave = 1;
    g.run!.gold = 300;
    window.__NS.skipToShop();
  });
  const medicCard = page.locator(".unit-offer[data-arg=medic]");
  const medicSlot = page.locator(".station-slot:has([data-unit=medic])");
  const level = () => page.evaluate(() => window.__NS.game.run!.segs.find(s => s.support === "medic")?.supportLevel);
  await offerSupport(page,"medic");
  await expect(page.locator(".unit-offer")).toHaveCount(1);
  await expect(page.locator(".supply-card")).toHaveCount(5);
  await expect(medicCard).toContainText("修复无人机");
  await expect(medicCard).not.toContainText("每 2 秒修复 4 点生命");
  await medicCard.locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText("每 2 秒修复 4 点生命");
  await click("inspectClose");
  expect(await level()).toBeUndefined();
  // 未抽到不能通过调用旧接口安装，不能用已消耗的卡继续升级。
  await page.evaluate(() => window.__NS.game.installUnit("amplifier"));
  await click("installUnit","medic");
  await expect(medicCard.locator(".buy-btn")).toBeDisabled();
  await page.evaluate(() => window.__NS.game.installUnit("medic", true));
  expect(await level()).toBe(2);
  for (const id of ["relay","field"] as const) {
    await offerSupport(page,id);
    await click("installUnit",id);
  }
  await offerSupport(page,"magnet");
  await click("installUnit","magnet");
  await expect(page.getByRole("dialog")).toContainText("蛇节已满");
  await click("closeAlert");
  await offerSupport(page,"medic");
  await expect(page.locator(".unit-offer")).toHaveCount(1);
  await expect(medicCard).toContainText("升级至 Lv.3");
  await click("upgradeUnit","medic");
  expect(await level()).toBe(3);
  await expect(medicCard.locator(".buy-btn")).toBeDisabled();
  await click("undoShop");
  expect(await level()).toBe(2);
  await expect(medicCard.locator(".buy-btn")).toBeEnabled();
  for (let i=3; i<=5; i++) {
    if (i>3) await offerSupport(page,"medic");
    await expect(medicCard).toContainText("升级至 Lv."+i);
    await click("upgradeUnit","medic");
    expect(await level()).toBe(i);
  }
  await expect(medicCard.locator(".buy-btn")).toBeDisabled();
  const snapshot = await page.evaluate(() => {
    const g = window.__NS.game;
    g.installUnit("medic",true);
    g.installUnit("medic");
    const r = g.run!;
    const medic = r.segs.find(s => s.support === "medic")!;
    return [medic.supportLevel, r.gold, r.segs.length, g.armoryUsed(), r.shopBuys, g.save.data.supportLevels.medic];
  });
  expect(snapshot).toEqual([5,130,5,1,6,2]);
  await click("openBench");
  await expect(medicSlot).toContainText("辅助 Lv.5");
  await medicSlot.click();
  await click("removeUnit","medic");
  await expect(page.getByRole("dialog")).toContainText("不返还金币");
  await click("detachUnit","medic");
  await expect(medicSlot).toHaveCount(0);
  await click("undoShop");
  await expect(medicSlot).toContainText("辅助 Lv.5");
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.locator(".menu-panel .start-btn").click();
  await expect(medicCard.locator(".buy-btn")).toBeDisabled();
  await expect(medicCard).toContainText("已购入");
  await click("openBench");
  await expect(medicSlot).toContainText("辅助 Lv.5");
  await click("closeBench");
  await expect(page.locator(".shop-offer").first()).toBeVisible();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    const gold = g.run!.gold;
    g.startWave();
    const h = g.run!.segs[0];
    h.hp -= 10;
    const hp = h.hp;
    g.updateSupport(2);
    const healed = h.hp - hp;
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.run!.gold = 100;
    g.run!.wave = 1;
    window.__NS.skipToShop();
    g.run!.shopOffers = [{kind:"support",id:"medic"}];
    g.renderShop();
    g.installUnit("medic");
    return [gold, healed, g.run!.segs.find(s => s.support === "medic")!.supportLevel];
  })).toEqual([130,7,2]);
});

test("七款辅助装置在货架、编组与底栏各有独立模型，战场受击、停机不露出枪架", async ({page}) => {
  const ids: SupportId[] = ["medic","relay","field","amplifier","aegis","magnet","servo"];
  const result = await page.evaluate(ids => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 8;
    g.startRun();
    const r = g.run!;
    const units = ids.map((support,i) => ({
      ...r.segs[1], id: 800+i, kind:"support" as const, support, weaponId:null, flash:0.08,
      x:r.segs[1].x - 45*(i+1), supportLevel:1
    }));
    r.segs.push(...units);
    r.wave = 1;
    window.__NS.skipToShop();
    const models = (sel:string) => Array.from(document.querySelectorAll<HTMLCanvasElement>(sel), cv => cv.toDataURL());
    const shop = new Set(ids.flatMap(id => {
      r.shopOffers = [{kind:"support",id}];
      g.renderShop();
      return models(".shop-ico[data-unit]");
    })).size;
    g.shopView = "bench";
    g.renderShop();
    const bench = new Set(models('.bench-sprite[data-kind="support"]')).size;
    g.startWave();
    g.renderHud();
    const hud = Array.from(document.querySelectorAll(".segchip.support [data-unit-art]"), el => getComputedStyle(el).backgroundImage);
    const put = g.sprites.put;
    const frames = () => {
      const textures = new Map<string,string>();
      g.sprites.put = (...args) => {
        textures.set(args[0],args[1]);
        put(...args);
      };
      g.renderWorld();
      g.app.render();
      g.sprites.put = put;
      return units.every(s => {
        const key = "support/" + (s.support === "medic" ? "dock" : s.support);
        return !textures.has("h"+s.id) && textures.get("unit"+s.id)===key && textures.get("sf"+s.id)==="white/"+key;
      });
    };
    const active = frames();
    for (const s of units) s.paralyzed = true;
    const offline = frames();
    return {shop, bench, hud:new Set(hud.filter(url => url.startsWith("url("))).size, active, offline};
  }, ids);
  expect(result).toEqual({shop:7, bench:7, hud:7, active:true, offline:true});
});

async function prepareMedic(page: Page) {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 7;
    g.startRun();
    while (g.run!.segs.length < 5 && g.addNormal()) {}
    g.startWave();
    const r = g.run!;
    r.wave = 1;
    r.gold = 160;
    window.__NS.skipToShop();
  });
  await offerSupport(page,"medic");
  await page.evaluate(() => window.__NS.game.installUnit("medic"));
}

test("补给站双机扩编不占第二节，可撤销和续玩，双机分修停机武器与蛇头", async ({page,isMobile}) => {
  await prepareMedic(page);
  await offerSupport(page,"medic");
  const expand = page.locator('[data-act="expandMedic"]');
  const press = async (act:string) => {
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 50);
    const b=page.locator('[data-act="'+act+'"]');
    if (isMobile) await b.tap();
    else await b.click();
  };
  await expect(expand).toContainText("双机扩编");
  await expect(page.locator('[data-act="upgradeUnit"][data-arg="medic"]')).toContainText("修复量 +1");
  const snapshot = () => page.evaluate(() => {
    const r=window.__NS.game.run!;
    const medics=r.segs.filter(s=>s.support==="medic");
    return [r.gold,r.segs.length,medics.length,medics[0].supportLevel,!!medics[0].medicTwin];
  });
  expect(await snapshot()).toEqual([134,5,1,1,false]);
  await press("expandMedic");
  expect(await snapshot()).toEqual([122,5,1,1,true]);
  await press("undoShop");
  expect(await snapshot()).toEqual([134,5,1,1,false]);
  await press("expandMedic");
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.locator(".menu-panel .start-btn").click();
  expect(await snapshot()).toEqual([122,5,1,1,true]);
  await offerSupport(page,"medic");
  await expect(expand).toHaveCount(0);
  await page.evaluate(() => window.__NS.game.installUnit("medic","expand"));
  expect(await snapshot()).toEqual([122,5,1,1,true]);
  await page.evaluate(() => window.__NS.game.installUnit("medic",true));
  expect(await snapshot()).toEqual([110,5,1,2,true]);
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    g.app.ticker.stop();
    g.startWave();
    const head=r.segs[0],gun=r.segs[1],dock=r.segs.find(s=>s.support==="medic")!;
    head.hp=head.maxHp-4;
    gun.hp=gun.maxHp*.3-4;
    gun.paralyzed=true;
    const old=gun.hp;
    g.updateSupport(2);
    const drawn:string[]=[];
    const put=g.sprites.put;
    g.sprites.put=(...args)=>{
      if(args[1]==="support/medic") drawn.push(args[0]);
      put(...args);
    };
    g.renderWorld();
    g.sprites.put=put;
    const gains=[head.maxHp-head.hp,gun.hp-old,gun.paralyzed,new Set(drawn).size];
    g.updateSupport(2);
    const once=gun.hp-old;
    dock.paralyzed=true;
    g.updateSupport(2);
    return [gains,once,gun.hp-old];
  });
  expect(result).toEqual([[0,4,false,2],8,8]);
});

test("经验升级可选双机扩编，蛇头满血时两架分别修两个受损蛇节",async({page})=>{
  await prepareMedic(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startWave();
    g.run!.pendingLv=1;
    g.runRng=()=>.9999;
    g.openLevelUp();
  });
  const card=page.locator('[data-key="utility:medicTwin"]');
  await expect(card).toContainText("双机扩编");
  await card.click();
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    const gun=r.segs[1],hull=r.segs.find(s=>s.kind==="normal")!;
    gun.hp-=9;
    hull.hp-=12;
    g.updateSupport(2);
    return [r.segs.find(s=>s.support==="medic")!.medicTwin,gun.maxHp-gun.hp,hull.maxHp-hull.hp,
      g.rollLevelOpts(3).some(c=>c.stat==="medicTwin")];
  });
  expect(result).toEqual([true,6,9,false]);
});
