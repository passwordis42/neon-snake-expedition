import { expect, test } from "vitest";
import { supportDescription, unitOffer, fieldSpeed, relayRate, repairTick, SUPPORT_IDS, supportLevel } from "../src/gameplay/support";

const empty = { kind: "normal", weaponId: null } as const;
const relay = { kind: "support", weaponId: null, support: "relay" } as const;
const gun = { kind: "weapon", weaponId: "shotgun" } as const;
const ultimate = { kind: "ultimate", weaponId: "zero" } as const;

test("火控只增强紧邻的武器，支持超级武器，不跨空格", () => {
  const slots = [gun, empty, ultimate, relay, gun, gun];
  expect(slots.map((_,i) => relayRate(slots,i))).toEqual([1, 1, 1.15, 1, 1.15, 1]);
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
  const head = { hp: 16, maxHp: 20 };
  const unit = { cd: 2 };
  for (let i=0;i<119;i++) expect(repairTick(head,unit,1/60)).toBe(0);
  expect(repairTick(head,unit,1/60)).toBe(3);
  expect(repairTick(head,unit,2)).toBe(1);
  expect(repairTick(head,unit,2)).toBe(0);
  expect(head.hp).toBe(20);
  head.hp = 0;
  expect(repairTick(head,unit,2)).toBe(0);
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
  expect(relayRate([gun,upgraded],0)).toBe(1.25);
  for (const [index,bonus] of [15,17.5,20,22.5,25].entries()) {
    expect(supportDescription("relay",index+1)).toContain(`攻速 +${bonus}%`);
    expect(relayRate([ultimate,{...relay,supportLevel:index+1}],0)).toBeCloseTo(1+bonus/100);
  }
  expect(shieldRate([{...upgraded,support:"aegis"}])).toBe(1.7);
  expect(tailPower([{...upgraded,support:"servo"}])).toBe(2);
  expect(tailPower([{...upgraded,support:"servo",paralyzed:true}])).toBe(1);
  expect(magnetReach([{...upgraded,support:"magnet"}])).toBe(150);
  expect(fieldSpeed({x:0,y:0,supportLevel:5},{x:220,y:0,boss:false})).toBe(0.49);
  expect(repairTick({hp:1,maxHp:20},{cd:1,supportLevel:5},1)).toBe(7);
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
