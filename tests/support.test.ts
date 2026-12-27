import { expect, test } from "vitest";
import { applyReward, rollRewards } from "../src/gameplay/rewards";
import { supportDescription, unitOffer, fieldSpeed, relayRate, repairTick, SUPPORT_IDS, supportLevel } from "../src/gameplay/support";

const empty = { kind: "normal", weaponId: null } as const;
const relay = { kind: "support", weaponId: null, support: "relay" } as const;
const gun = { kind: "weapon", weaponId: "shotgun" } as const;
const ultimate = { kind: "ultimate", weaponId: "zero" } as const;

test("火控只增强紧邻的武器，支持超级武器，不跨空格", () => {
  const slots = [gun, empty, ultimate, relay, gun, gun];
  expect(slots.map((_,i) => relayRate(slots,i))).toEqual([1, 1, 1.12, 1, 1.12, 1]);
  expect(relayRate([relay,empty],1)).toBe(1);
});

test("辅助货架按进度售卖，已安装的设备展示下一档金币报价", () => {
  expect(unitOffer([], "relay", 1, {})).toBeUndefined();
  expect(unitOffer([], "__proto__", 10, {})).toBeUndefined();
  expect(unitOffer([], "medic", 1, {})).toMatchObject({owned:false, level:1, price:26});
  expect(unitOffer([], "relay", 2, {relay:3})).toMatchObject({owned:false,level:3,price:34});
  expect(supportLevel(2,3)).toBe(3);
  expect(supportLevel(5,3)).toBe(5);
  for (const id of SUPPORT_IDS) {
    const offer = (lv: number) => unitOffer([{...relay,support:id,supportLevel:lv}],id,7,{});
    expect([1,2,3,4].map(lv => offer(lv)!.price)).toEqual([12,18,24,30]);
    expect(offer(5)).toMatchObject({owned:true, level:5, full:true});
  }
});

test("修复每两秒生效，满血待机，无过量治疗或复活", () => {
  const head = { kind:"head" as const, hp: 16, maxHp: 20, paralyzed:false };
  const unit = { cd: 2 };
  for (let i=0;i<119;i++) expect(repairTick([head],unit,1/60)).toEqual([]);
  expect(repairTick([head],unit,1/60)).toEqual([head]);
  expect(head.hp).toBe(19);
  expect(repairTick([head],unit,2)).toEqual([head]);
  expect(repairTick([head],unit,2)).toEqual([]);
  expect(head.hp).toBe(20);
  head.hp = 0;
  expect(repairTick([head],unit,2)).toEqual([]);
  expect(head.hp).toBe(0);
});

test("力场以装备节为圆心，离开范围或首领不受减速", () => {
  const mod = { x: 50, y: -70 };
  const foe = { x: 50, y: 110, boss: false };
  expect(fieldSpeed(mod,foe)).toBe(0.65);
  expect(fieldSpeed(mod,{ ...foe, x: 51 })).toBe(1);
  expect(fieldSpeed(mod,{ ...foe, boss: true })).toBe(1);
  expect(fieldSpeed(undefined,foe)).toBe(1);
});

import { amplifierPower, magnetReach, shieldRate, tailPower } from "../src/gameplay/support";
import { repairBay } from "../src/gameplay/repairBay";
import type { Run } from "../src/engine/Game";

test("商店强化提升相邻增伤、攻速、拾取半径、盾充、尾刃、无人机和减速，离线失效",()=>{
  const upgraded={...relay,supportLevel:5};
  const amp={...upgraded,support:"amplifier"} as const;
  expect(amplifierPower([gun,amp,ultimate],2)).toBe(1.34);
  expect(amplifierPower([gun,amp,empty,ultimate],3)).toBe(1);
  expect(amplifierPower([gun,{...amp,paralyzed:true}],0)).toBe(1);
  expect(relayRate([gun,upgraded],0)).toBe(1.2);
  for (const [index,bonus] of [12,14,16,18,20].entries()) {
    expect(supportDescription("relay",index+1)).toContain(`攻速 +${bonus}%`);
    expect(relayRate([ultimate,{...relay,supportLevel:index+1}],0)).toBeCloseTo(1+bonus/100);
  }
  expect(shieldRate([{...upgraded,support:"aegis"}])).toBe(1.7);
  expect(tailPower([{...upgraded,support:"servo"}])).toBe(2);
  expect(tailPower([{...upgraded,support:"servo",paralyzed:true}])).toBe(1);
  expect(magnetReach([{...upgraded,support:"magnet"}])).toBe(150);
  expect(fieldSpeed({x:0,y:0,supportLevel:5},{x:220,y:0,boss:false})).toBe(0.49);
  const head = {kind:"head" as const, hp:1, maxHp:20, paralyzed:false};
  repairTick([head],{cd:1,supportLevel:5},1);
  expect(head.hp).toBe(8);
});

test("维修台缺钱消耗大招，资源不足不扣费，不修蛇头，先救主武器",()=>{
  const pad={x:0,y:0,bay:{left:150,wait:0,paid:false}};
  const r={gold:5,ult:29,segs:[{x:0,y:0,hp:4,maxHp:100},{...relay,hp:0,maxHp:100,paralyzed:true},
    {...gun,hp:0,maxHp:100,paralyzed:true}]} as unknown as Run;
  repairBay(r,pad,true,1);
  expect(pad.bay.paid).toBe(false);
  r.ult=35;
  expect(repairBay(r,pad,true,0.6)).toBe("started");
  repairBay(r,pad,false,1);
  expect([r.gold,r.ult,r.segs[2].paralyzed,...r.segs.map(s=>s.hp)]).toEqual([5,5,false,4,0,30]);
});

test("优先蛇头和停机装备，达到本节阈值才重启，双机不会在同一位置重复治疗", () => {
  const head = {kind:"head" as const,hp:49,maxHp:50,paralyzed:false};
  const armor = {kind:"heavy" as const,hp:18,maxHp:100,paralyzed:false};
  const gun = {kind:"weapon" as const,hp:0,maxHp:20,paralyzed:true};
  const beam = {kind:"ultimate" as const,hp:31,maxHp:100,paralyzed:true};
  const normal = {kind:"normal" as const,hp:10,maxHp:50,paralyzed:false};
  const unit = {kind:"support" as const,hp:25,maxHp:25,paralyzed:false,cd:2,medicTwin:false};
  const body = [head,armor,gun,beam,normal,unit];
  expect(repairTick(body,unit,2)).toEqual([head]);
  expect([head.hp,gun.hp]).toEqual([50,0]);
  expect(repairTick(body,unit,2)).toEqual([gun]);
  expect([gun.hp,gun.paralyzed]).toEqual([3,true]);
  unit.medicTwin=true;
  expect(repairTick(body,unit,2)).toEqual([gun,beam]);
  expect([gun.hp,gun.paralyzed,beam.hp,beam.paralyzed]).toEqual([6,false,34,true]);
  expect(repairTick(body,unit,2,1.5)).toEqual([beam,armor]);
  expect([beam.hp,beam.paralyzed,armor.hp]).toEqual([38.5,false,22.5]);
  for (const s of body) if (s!==normal) s.hp=s.maxHp;
  expect(repairTick(body,unit,2)).toEqual([normal]);
  expect(normal.hp).toBe(13);
  unit.paralyzed=true;
  expect(repairTick(body,unit,2)).toEqual([]);
  expect(normal.hp).toBe(13);
  unit.paralyzed=false;
  head.hp=0;
  expect(repairTick(body,unit,2)).toEqual([]);
});

test("双机扩编仅在已装配时进入经验和清场池，不重复出现，可在满等级时单独购入",()=>{
  const medic = {...relay,support:"medic" as const,id:3,hp:20,maxHp:20,weaponLv:1,supportLevel:5,medicTwin:false};
  const r = {segs:[medic],perks:{},gold:0,goldEarned:0};
  const draw = (clear:boolean) => rollRewards(r.segs,r.perks,0,3,clear,()=>.9999);
  expect(rollRewards([],{},0,3,false,()=>.9999).some(c=>c.stat==="medicTwin")).toBe(false);
  const card=draw(false)[0];
  expect(card.stat).toBe("medicTwin");
  expect(draw(true)[0]).toEqual(card);
  expect(unitOffer(r.segs,"medic",7,{})).toMatchObject({full:true,expandable:true,price:30});
  expect(applyReward(r,card)).toBe(true);
  expect(medic.medicTwin).toBe(true);
  expect(applyReward(r,card)).toBe(false);
  expect(draw(false).some(c=>c.stat==="medicTwin")).toBe(false);
  expect(unitOffer(r.segs,"medic",7,{})).toMatchObject({full:true,expandable:false});
});
