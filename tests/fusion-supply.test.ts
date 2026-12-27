import { expect, it } from "vitest";
import type { Seg } from "../src/engine/Game";
import { EVOS, triadProgress, type WeaponId } from "../src/config/weapons";
import { trackedMissing, trackedRecipe, dealSupply, type SupplyCard } from "../src/gameplay/supply";
import { fusionPreview } from "../src/gameplay/weaponFusion";
import { newTail } from "../src/gameplay/tail";

const ev = EVOS.find(e => e.to === "stormgun")!;
const gun = (id: WeaponId, lv = 10) => ({ weaponId:id, weaponLv:lv, kind:"weapon" } as Seg);
const body = (...parts: Seg[]) => [{ kind:"head", hp:90, maxHp:90 } as Seg, ...parts];
const parts = () => [gun("blaster"), gun("tesla"), gun("shotgun")];

it("三节合一仅释放名额，预览不改变身体、血量或装备", () => {
  const segs = body(...parts());
  const initial = structuredClone(segs);
  const plan = fusionPreview(segs, ev, 3, 6)!;
  expect(plan.before).toMatchObject({ length:3, hp:120, used:3, install:0 });
  expect(plan.after).toMatchObject({ length:1, hp:100, used:1, vacant:0, install:0 });
  expect(segs).toEqual(initial);
  expect(fusionPreview(body(...parts(), gun(ev.to)), ev, 5, 6)).toBeUndefined();
});

it("预览按实体选择满级正式材料，重甲与空挂点分开，保留火控加成只计算实际相邻", () => {
  const segs = body(gun("blaster", 1), {...gun("tesla"),trial:true}, ...parts(),
    {kind:"support",support:"relay"} as Seg, {kind:"normal"} as Seg, {kind:"heavy"} as Seg);
  const rig = {...newTail(),wave:1};
  const info = fusionPreview(segs, ev, 5, 8, rig)!;
  expect(info.materials.map(s => s.index)).toEqual([3,4,5]);
  expect(info.before.linked).toEqual([{index:5, weapon:"shotgun", bonus:12}]);
  expect(info.after.linked).toEqual([{index:3, weapon:"stormgun", bonus:12}]);
  expect(info.after).toMatchObject({length:6, used:3, vacant:1, heavy:1, install:2});
  expect(info.before.tail.echo).toBe(true);
  expect(info.after.tail).toMatchObject({echo:false,canReverse:false,wave:1});
  const short = fusionPreview(segs.slice(0,7), ev, 5, 8, rig)!;
  expect(short.before.tail.wave).toBe(1);
  expect(short.after.tail.wave).toBe(0);
});

it("配方须公开，首件必须正式装配，合成、锁定和无关配方不能提供额外权重", () => {
  const inventory = {
    trackedRecipe:ev.to, arsenal:[ev.a,ev.b,ev.c],
    triads:triadProgress([{id:ev.a,lv:10},{id:ev.b,lv:10,trial:true}]),
  };
  expect(trackedMissing(inventory)).toEqual([ev.b,ev.c]);
  expect(trackedRecipe(inventory,"carrier")).toBeUndefined();
  expect(trackedMissing({...inventory,arsenal:[ev.a]})).toEqual([]);
  expect(trackedMissing({...inventory,triads:triadProgress([])})).toEqual([]);
  expect(trackedMissing({...inventory,triads:triadProgress([{id:ev.to,lv:1},{id:ev.a,lv:1}])})).toEqual([]);
});

it("单个和多个缺件的抽取权重均为三倍，不锁定卡位，抽中第一件后本轮立即恢复普通权重", () => {
  const deck:SupplyCard[]=[ev.a,ev.b,ev.c,"laser" as const].map(id=>({kind:"weapon",id}));
  const odds=(boost: WeaponId[]) => Array.from({length:120}, (_,i) =>
    dealSupply(deck,1,[],()=>(i+.5)/120,boost)[0].id);
  const rated=odds([ev.b,ev.c]);
  expect(rated.filter(id => id===ev.b)).toHaveLength(45);
  expect(rated.filter(id => id===ev.c)).toHaveLength(45);
  expect(rated.filter(id => id===ev.a)).toHaveLength(15);
  const single=odds([ev.b]);
  expect(single.filter(id => id===ev.b)).toHaveLength(60);
  expect(single.filter(id => id===ev.c)).toHaveLength(20);
  expect(odds([]).filter(id => id===ev.b)).toHaveLength(30);
  const hand=dealSupply(deck,2,[],()=>.99,[ev.b,ev.c]);
  expect(hand.map(c=>c.id)).toEqual([ev.c,"laser"]);
});

it("已损毁的正式材料按原位置合体，保留相邻重复武器，预览不修复原节", () => {
  const damaged = { ...gun("blaster"), hp:0, paralyzed:true };
  const duplicate = gun("blaster");
  const segs = body(gun("tesla"), {kind:"support",support:"relay"} as Seg,
    damaged, gun("shotgun"), duplicate);
  const plan = fusionPreview(segs, ev, 4, 6)!;
  expect(plan.materials.map(s => s.index)).toEqual([3,1,4]);
  expect(plan.after.linked).toEqual([{index:2, weapon:"stormgun", bonus:12}]);
  expect(plan.after.used).toBe(2);
  expect(damaged).toMatchObject({hp:0,paralyzed:true});
  expect(segs[5]).toBe(duplicate);
});
