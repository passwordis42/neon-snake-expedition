import { expect, test } from "vitest";
import { canMount, fieldSpeed, relayRate, repairTick } from "../src/gameplay/support";

const empty = { kind: "normal", weaponId: null } as const;
const relay = { kind: "support", weaponId: null, support: "relay" } as const;
const gun = { kind: "weapon", weaponId: "shotgun" } as const;
const ultimate = { kind: "ultimate", weaponId: "zero" } as const;

test("火控只增强紧邻的武器，支持超级武器，不跨空格", () => {
  const slots = [gun, empty, ultimate, relay, gun, gun];
  expect(slots.map((_,i) => relayRate(slots,i))).toEqual([1, 1, 1.3, 1, 1.3, 1]);
  expect(relayRate([relay,empty],1)).toBe(1);
});

test("辅助装备检查进度、金币、重复、商店上限和有效型号", () => {
  expect(canMount([], "medic", 1, 26, false)).toBe(true);
  expect(canMount([], "relay", 1, 100, false)).toBe(false);
  expect(canMount([], "relay", 2, 33, false)).toBe(false);
  expect(canMount([relay], "relay", 2, 34, false)).toBe(false);
  expect(canMount([], "field", 3, 38, false)).toBe(true);
  expect(canMount([], "field", 3, 38, true)).toBe(false);
  expect(canMount([], "invalid", 3, 38, false)).toBe(false);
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
