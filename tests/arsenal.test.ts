import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS, WEAPONS, ingredients, triadProgress, type WeaponId } from "../src/config/weapons";
import { arsenalFor, eligibleWeapons, researchWeapon, restoreArsenal, MILESTONES, STARTERS, startingWeapons, weaponPool } from "../src/gameplay/arsenal";
import { dealSupply, hasNewSupply, supplyPool, onSale, isSupplyCard, limitSupportOffers, type SupplyCard } from "../src/gameplay/supply";
import { newTail, TAIL_IDS, TAIL_MODS } from "../src/gameplay/tail";
import type { Run } from "../src/engine/Game";
import { mulberry32 } from "../src/gameplay/r8";
import { SaveManager } from "../src/save/SaveManager";
import { defaultSave, migrateV2, parseV3 } from "../src/save/migrate";
import { arsenalGoalsHtml, arsenalNoticeHtml } from "../src/ui/arsenal";
import { triadPanel } from "../src/ui/triads";

describe("武器永久解锁", () => {
  it("新档开放五件常规武器和唯一的风暴加特林配方，出击仍只带一把", () => {
    const save = defaultSave();
    const known = arsenalFor(save);
    expect(known).toEqual(["blaster", "shotgun", "tesla", "mine", "boomerang"]);
    expect(EVOS.filter(ev => ingredients(ev).every(id => known.includes(id))).map(ev => ev.to)).toEqual(["stormgun"]);
    expect(save.evos).toEqual({});
    expect(startingWeapons(known, known)).toEqual(["blaster"]);
    expect([...STARTERS, ...MILESTONES.map(m=>m.id)].sort()).toEqual([...BASE_WEAPON_IDS].sort());
  });

  it("首领、击杀、波次和成就只决定候选，不会自动解锁或送点", () => {
    const save = defaultSave();
    Object.assign(save.stats, { bestWave: 4, kills: 2000, bosses: 12 });
    save.achievements.flawless_wave.unlocked = true;
    expect(eligibleWeapons(save)).toEqual([]);
    save.stats.bestWave = 5;
    expect(eligibleWeapons(save)).toEqual(["frost", "kestrel"]);
    save.stats.bestWave = 7;
    expect(eligibleWeapons(save)).toEqual(["frost","flamer","kestrel"]);
    save.stats.bestWave = 8;
    expect(eligibleWeapons(save)).toContain("blade");
    expect(eligibleWeapons(save)).not.toContain("laser");
    save.stats.bestWave = 9;
    expect(eligibleWeapons(save)).toContain("laser");
    expect(eligibleWeapons(save)).not.toContain("missile");
    save.stats.bestWave = 19;
    expect(eligibleWeapons(save)).toHaveLength(13);
    save.achievements.armor_break.unlocked = true;
    save.stats.bestWave++;
    const loaded = parseV3(save);
    expect(eligibleWeapons(loaded)).toHaveLength(15);
    expect(arsenalFor(loaded)).toEqual(STARTERS);
    expect(loaded.weaponPoints).toBe(0);
  });

  it("每点只研发一个达标型号，不得重复、透支、跳进度或直接买超级武器",()=>{
    const d=defaultSave();
    d.stats.bestWave=5;
    d.weaponPoints=2;
    for (const id of [...STARTERS, ...EVOS.map(ev=>ev.to), "laser" as const]) expect(researchWeapon(d,id)).toBe(false);
    expect(d.weaponPoints).toBe(2);
    expect(researchWeapon(d,"kestrel")).toBe(true);
    const next=parseV3(JSON.parse(JSON.stringify(d)));
    expect(arsenalFor(next)).toEqual([...STARTERS, "kestrel"]);
    expect(researchWeapon(next,"kestrel")).toBe(false);
    expect(next.weaponPoints).toBe(1);
    expect(researchWeapon(next,"frost")).toBe(true);
    next.stats.bestWave=20;
    expect(researchWeapon(next,"laser")).toBe(false);
    expect(next.weaponPoints).toBe(0);
    expect(arsenalFor(next)).toEqual([...STARTERS,"frost","kestrel"]);
  });

  it("旧版清单继承一次，按旧成就恢复。新纪录不放行额外型号",()=>{
    const old = migrateV2({stats:{bestWave:10,kills:249}});
    expect(arsenalFor(old)).toEqual(expect.arrayContaining(["missile","laser","mine"]));
    expect(arsenalFor(old)).not.toContain("flamer");
    const v3=parseV3({version:3,stats:{bestWave:8,bosses:8},achievements:{flawless_wave:{unlocked:true,progress:1}}});
    expect(arsenalFor(v3)).toContain("blade");
    expect(v3.weaponPoints).toBe(0);
    v3.stats.bestWave=14;
    expect(arsenalFor(parseV3(v3))).not.toContain("laser");
    expect(parseV3({...v3,unlockedWeapons:["frost","frost","zero","blaster",null,"xx"]}).unlockedWeapons).toEqual(["frost"]);
    expect(parseV3({...v3,weaponPoints:-2}).weaponPoints).toBe(0);
    expect(parseV3({...v3,weaponPoints:1.5}).weaponPoints).toBe(0);
  });

  it("旧档已购武器和武器点保留，原断点保持旧清单，新赠型号不能重复研发", () => {
    const save = parseV3({ version:3, stats:{bestWave:15}, weaponPoints:2,
      unlockedWeapons:["frost","mine","boomerang","kestrel"] });
    expect(arsenalFor(save)).toEqual([...STARTERS,"frost","kestrel"]);
    expect(researchWeapon(save, "mine")).toBe(false);
    expect(researchWeapon(save, "boomerang")).toBe(false);
    expect(save.weaponPoints).toBe(2);
    const previous = ["blaster","shotgun","tesla","frost","mine"];
    expect(restoreArsenal(save, [...previous,"mine","zero","laser"])).toEqual(previous);
    expect(restoreArsenal(save, undefined)).toEqual(arsenalFor(save));
    expect(restoreArsenal(save, STARTERS)).toEqual(STARTERS);
  });

  it("写入失败不扣点也不开放武器，重试成功后可读回",()=>{
    const map=new Map<string,string>();
    let full=true;
    const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{
      if(full)throw new Error("QuotaExceededError");
      map.set(k,v);
    }} as Storage;
    const save=new SaveManager(storage);
    save.data.stats.bestWave=5;
    save.data.weaponPoints=1;
    expect(save.unlockWeapon("frost")).toBe("unsaved");
    expect(save.data).toMatchObject({weaponPoints:1,unlockedWeapons:[]});
    full=false;
    expect(save.unlockWeapon("frost")).toBe("unlocked");
    expect(new SaveManager(storage).data).toMatchObject({weaponPoints:0,unlockedWeapons:["frost"]});
  });

  it("不提前公开目标武器和未开放的配方，不让角色初始武器绕过进度", () => {
    const save = defaultSave();
    expect(startingWeapons(["frost", "blade"], STARTERS)).toEqual(["blaster"]);
    expect(startingWeapons(["frost", "blade"], [...STARTERS, "blade"])).toEqual(["blade"]);
    expect(startingWeapons(["flamer"], [...STARTERS, "flamer"])).toEqual(["flamer"]);
    const progress = triadProgress([{ id: "blaster", lv: 1 }, { id: "tesla", lv: 1 }]);
    const html = arsenalNoticeHtml(save) + arsenalGoalsHtml(save) + triadPanel(progress, STARTERS);
    expect(html).toContain("5/20");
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
      save.unlockedWeapons = eligibleWeapons(save);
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

  it("主武器按权重抽取，辅助每排可无或一件，池子充足时不重复非武器卡",()=>{
    const r=makeRun(), d=defaultSave();
    r.arsenal=BASE_WEAPON_IDS;
    d.stats.bestWave=20;
    const pool=supplyPool(r,d);
    expect(pool.map(key)).toEqual(expect.arrayContaining(["support/aegis","mod/speed"]));
    expect(pool.map(key).some(k=>k.startsWith("tail/"))).toBe(false);
    expect(pool.map(key)).not.toContain("mod/wave");
    for (const slots of [3,4,5]) {
      const rng=mulberry32(slots);
      let hand:SupplyCard[]=[];
      const counts=new Set<number>();
      for(let i=0;i<120;i++) {
        const next=dealSupply(pool,slots,hand,rng);
        expect(new Set(next.map(key)).size).toBe(slots);
        expect(next.some(c=>c.kind==="weapon")).toBe(true);
        counts.add(next.filter(c=>c.kind==="support").length);
        expect(next.every(c=>c.kind==="weapon" || !hand.map(key).includes(key(c)))).toBe(true);
        hand=next;
      }
      expect(counts).toEqual(new Set([0,1]));
    }
  });

  it("没有尾武时也可不出辅助，只有辅助时不重复发牌，换新和已售判定有效",()=>{
    const guns:SupplyCard[]=STARTERS.map(id=>({kind:"weapon",id}));
    const units:SupplyCard[]=[{kind:"support",id:"medic"},{kind:"support",id:"relay"},{kind:"support",id:"field"}];
    const pool=[...guns,...units];
    expect(dealSupply(pool,3,[],()=>.99).every(c=>c.kind==="weapon")).toBe(true);
    expect(dealSupply(pool,3,[],()=>0).filter(c=>c.kind==="support")).toHaveLength(1);
    expect(dealSupply([...guns,units[0]],3,[units[0]],()=>0)).toEqual(guns.slice(0,3));
    expect(dealSupply([guns[0],guns[1],...units],3,[],()=>.99)).toHaveLength(3);
    const first=dealSupply(units,5,[],()=>0);
    expect(first).toEqual([units[0]]);
    expect(hasNewSupply(first,first)).toBe(false);
    expect(hasNewSupply(units,first)).toBe(true);
    expect(dealSupply(units,5,first,()=>0)).toEqual([units[1]]);
    expect(hasNewSupply(first,[{...first[0],sold:true}])).toBe(true);
    const mods:SupplyCard[]=[{kind:"mod",id:"speed"},{kind:"mod",id:"reach"},{kind:"mod",id:"power"}];
    expect(dealSupply([guns[0],...units,...mods],5,[],()=>0)).toEqual([guns[0],units[0],...mods]);
  });

  it("旧货架优先保留售罄辅助，其余装备原序、原状态，不可绕过限额购买",()=>{
    const r=makeRun(), d=defaultSave();
    d.stats.bestWave=7;
    r.shopOffers=[{kind:"support",id:"medic"},{kind:"weapon",id:"tesla",sold:true},
      {kind:"support",id:"relay",sold:true},{kind:"mod",id:"reach"},{kind:"support",id:"field"}];
    expect(limitSupportOffers(r.shopOffers)).toEqual(r.shopOffers.slice(1,4));
    expect(onSale(r,d,"support","medic")).toBeUndefined();
    expect(onSale(r,d,"support","relay")).toBeUndefined();
    expect(onSale(r,d,"mod","reach")).toBe(r.shopOffers[3]);
    delete r.shopOffers[2].sold;
    expect(onSale(r,d,"support","medic")).toBe(r.shopOffers[0]);
    expect(onSale(r,d,"support","relay")).toBeUndefined();
  });

  it("九种尾武分别出击，旧档已研发全部型号也只抽取当前装备的未满级改装",()=>{
    const r=makeRun(), d=defaultSave();
    d.stats.bestWave=20;
    r.segs.push(...r.segs.slice(-2));
    for (const id of TAIL_IDS) {
      r.tail=newTail(TAIL_IDS,{id});
      r.tail.unlocked=[...TAIL_IDS];
      expect(supplyPool(r,d).filter(c=>c.kind==="mod").map(c=>c.id)).toEqual(Object.keys(TAIL_MODS));
      const pool=supplyPool(r,d);
      r.tail.unlocked=[id];
      expect(supplyPool(r,d)).toEqual(pool);
      r.tail.wave=TAIL_MODS.wave.cap;
      expect(supplyPool(r,d).map(key)).not.toContain("mod/wave");
      expect(isSupplyCard({kind:"tail",id})).toBe(false);
    }
  });

  it("未抽中、售罄、等级满或上波的改装均不可交易",()=>{
    const r=makeRun(), d=defaultSave();
    d.stats.bestWave=20;
    r.shopOffers=[{kind:"mod",id:"speed"},{kind:"support",id:"aegis"},{kind:"mod",id:"power",sold:true}];
    expect(onSale(r,d,"mod","speed")).toBeTruthy();
    expect(onSale(r,d,"mod","reach")).toBeUndefined();
    expect(onSale(r,d,"mod","aegis")).toBeUndefined();
    expect(onSale(r,d,"mod","power")).toBeUndefined();
    expect(onSale(r,d,"weapon","tesla")).toBeUndefined();
    r.tail!.power=4;
    expect(supplyPool(r,d).map(key)).not.toContain("mod/power");
    r.wave++;
    expect(onSale(r,d,"mod","speed")).toBeUndefined();
    for (const c of [null,{}, {kind:"tail",id:"unknown"}, {kind:"mod",id:"constructor"}, {kind:"weapon",id:"carrier"}]) expect(isSupplyCard(c)).toBe(false);
  });

  it("小卡池尽量换新，购买后仍可抽到同型号与其他门类",()=>{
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
    expect(after.map(key)).toEqual(pool.map(key));
    expect(hasNewSupply(after,after)).toBe(false);
  });
});
