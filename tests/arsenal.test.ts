import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS, WEAPONS, triadProgress, type WeaponId } from "../src/config/weapons";
import { arsenalFor, MILESTONES, STARTERS, startingWeapons, weaponPool } from "../src/gameplay/arsenal";
import { dealSupply, hasNewSupply, supplyPool, onSale, isSupplyCard, type SupplyCard } from "../src/gameplay/supply";
import { newTail } from "../src/gameplay/tail";
import type { Run } from "../src/engine/Game";
import { mulberry32 } from "../src/gameplay/r8";
import { defaultSave, migrateV2, parseV3 } from "../src/save/migrate";
import { arsenalGoalsHtml, arsenalNoticeHtml } from "../src/ui/arsenal";
import { triadPanel } from "../src/ui/triads";

describe("武器永久解锁", () => {
  it("新档只有三件，击杀、清场、章节首领和成就独立判定，老档能直接沿用", () => {
    const save = defaultSave();
    expect(arsenalFor(save)).toEqual(["blaster", "shotgun", "tesla"]);
    expect([...STARTERS, ...MILESTONES.map((m) => m.id)].sort()).toEqual([...BASE_WEAPON_IDS].sort());
    Object.assign(save.stats, { bestWave: 4, kills: 2000, bosses: 12 });
    save.achievements.flawless_wave.unlocked = true;
    expect(arsenalFor(save)).toEqual(STARTERS);
    save.stats.bestWave = 5;
    expect(arsenalFor(save)).toEqual([...STARTERS, "frost", "kestrel"]);
    save.stats.bestWave = 7;
    expect(arsenalFor(save)).toEqual([...STARTERS, "frost", "mine", "flamer", "kestrel"]);
    save.stats.bestWave = 8;
    expect(arsenalFor(save)).toContain("blade");
    expect(arsenalFor(save)).not.toContain("laser");
    save.stats.bestWave = 9;
    expect(arsenalFor(save)).toContain("laser");
    expect(arsenalFor(save)).not.toContain("missile");
    save.stats.bestWave = 19;
    expect(arsenalFor(save)).toHaveLength(18);
    save.achievements.armor_break.unlocked = true;
    save.stats.bestWave++;
    expect(arsenalFor(parseV3(save)).sort()).toEqual([...BASE_WEAPON_IDS].sort());
    const old = migrateV2({ stats: { bestWave: 10, kills: 249 } });
    expect(arsenalFor(old)).toEqual(expect.arrayContaining(["missile", "laser", "mine"]));
    expect(arsenalFor(old)).not.toContain("flamer");
    for (const ev of EVOS) expect(arsenalFor(save)).not.toContain(ev.to);
  });

  it("不提前公开目标武器和未开放的配方，不让角色初始武器绕过进度", () => {
    const save = defaultSave();
    expect(startingWeapons(["frost", "blade"], STARTERS)).toEqual(["blaster"]);
    expect(startingWeapons(["frost", "blade"], [...STARTERS, "blade"])).toEqual(["blade"]);
    expect(startingWeapons(["flamer"], [...STARTERS, "flamer"])).toEqual(["flamer"]);
    const progress = triadProgress([{ id: "blaster", lv: 1 }, { id: "tesla", lv: 1 }]);
    const html = arsenalNoticeHtml(save, []) + arsenalGoalsHtml(save) + triadPanel(progress, STARTERS);
    expect(html).toContain("3/20");
    expect(html).toContain("击败第 1 章首领");
    expect(html).toContain("破甲专家");
    expect(html).toContain("风暴加特林");
    for (const { id } of MILESTONES) expect(html).not.toContain(WEAPONS[id].name);
    expect(html).not.toContain("绝对零度");
  });

  it("跨波随机货架只出售已解锁武器，试装例外", () => {
    const segs = [
      { id: 3, weaponId: "blade" as const, weaponLv: 2 },
      { id: 4, weaponId: "shotgun" as const, weaponLv: 1, trial: true },
      { id: 5, weaponId: "blaster" as const, weaponLv: 5 },
    ];
    const save = defaultSave();
    for (let i = 0; i <= 20; i++) {
      Object.assign(save.stats, { bestWave: i, kills: i * 80 });
      const unlocked = arsenalFor(save);
      const pool = weaponPool(unlocked, segs);
      expect(pool).not.toContain("blade");
      expect(pool).not.toContain("shotgun");
      expect(pool).toContain("blaster");
      const cards = pool.map(id=>({kind:"weapon" as const,id}));
      const rng = mulberry32(i);
      for (let j=0;j<12;j++) {
        const hand = dealSupply(cards, 3, [], rng);
        expect(hand).toHaveLength(Math.min(3, pool.length));
        expect(new Set(hand.map(c=>c.id)).size).toBe(hand.length);
        expect(hand.every(c=>c.kind==="weapon" && pool.includes(c.id))).toBe(true);
      }
    }
  });
});

describe("混合补给卡",()=>{
  const makeRun=()=>({
    shopWave:1, wave:1, arsenal:[...STARTERS], purchaseWave:-1,
    segs:[{}, {kind:"weapon",weaponId:"blaster"}, {}, {}, {}],
    tail:newTail(["blade","saber","aegis"]),
  } as unknown as Run);
  const key=(card:SupplyCard)=>card.kind+"/"+card.id;

  it("先发主武器与非主武器，池子够时整排换新，不重复同一件，不会被同名辅助混淆",()=>{
    const r=makeRun(), d=defaultSave();
    r.arsenal=BASE_WEAPON_IDS;
    d.stats.bestWave=20;
    const pool=supplyPool(r,d);
    expect(pool.map(key)).toEqual(expect.arrayContaining(["support/aegis","tail/aegis","mod/speed"]));
    expect(pool.map(key)).not.toContain("mod/wave");
    for (const slots of [3,4,5]) {
      const rng=mulberry32(slots);
      let hand:SupplyCard[]=[];
      for(let i=0;i<120;i++) {
        const next=dealSupply(pool,slots,hand,rng);
        expect(new Set(next.map(key)).size).toBe(slots);
        expect(next.some(c=>c.kind==="weapon")).toBe(true);
        expect(next.some(c=>c.kind!=="weapon")).toBe(true);
        expect(next.every(c=>!hand.map(key).includes(key(c)))).toBe(true);
        hand=next;
      }
    }
  });

  it("未研发、未抽中、售罄、等级满或上波的牌均不可交易",()=>{
    const r=makeRun(), d=defaultSave();
    d.stats.bestWave=20;
    r.shopOffers=[{kind:"tail",id:"saber"},{kind:"support",id:"aegis"},{kind:"mod",id:"power",sold:true},{kind:"tail",id:"hammer"}];
    expect(onSale(r,d,"tail","saber")).toBeTruthy();
    expect(onSale(r,d,"tail","hammer")).toBeUndefined();
    expect(onSale(r,d,"tail","aegis")).toBeUndefined();
    expect(onSale(r,d,"mod","power")).toBeUndefined();
    expect(onSale(r,d,"weapon","tesla")).toBeUndefined();
    r.tail!.power=4;
    expect(supplyPool(r,d).map(key)).not.toContain("mod/power");
    r.wave++;
    expect(onSale(r,d,"tail","saber")).toBeUndefined();
    for (const c of [null,{}, {kind:"tail",id:"unknown"}, {kind:"mod",id:"constructor"}, {kind:"weapon",id:"carrier"}]) expect(isSupplyCard(c)).toBe(false);
  });

  it("小卡池尽量换新，无新卡时不可付费空刷，主武器限购后仍可抽近战和辅助",()=>{
    const r=makeRun(),d=defaultSave();
    r.tail=newTail();
    d.stats.bestWave=1;
    const pool=supplyPool(r,d);
    const first=dealSupply(pool,5,[],()=>0);
    expect(first).toHaveLength(5);
    expect(hasNewSupply(pool,first)).toBe(true);
    const next=dealSupply(pool,5,first,()=>0);
    expect(next.some(c=>!first.map(key).includes(key(c)))).toBe(true);
    r.purchaseWave=r.wave;
    const after=supplyPool(r,d);
    expect(after.map(key).sort()).toEqual(["mod/power","mod/speed","support/medic"]);
    expect(hasNewSupply(after,after)).toBe(false);
  });
});
