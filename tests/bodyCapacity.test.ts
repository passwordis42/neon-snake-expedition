import { describe, expect, it } from "vitest";
import { bodyCapacity } from "../src/config/segments";
import { META, openingHeadHp } from "../src/config/meta";
import { canFitEquipment, normalizeBody, syncLoadout } from "../src/gameplay/bodyCapacity";
import { openingCore } from "../src/gameplay/segmentShields";
import { headHpWithProtocol, protocolOf } from "../src/gameplay/r12";
import { applyReward } from "../src/gameplay/rewards";
import type { Seg } from "../src/engine/Game";

describe("蛇节与蛇头生命", () => {
  it("容量从 6 递增至 20，不计头且尾刃不占位", () => {
    const slots = META.find(x => x.id === "slots")!;
    expect([0, 1, 2, slots.max, 100].map(bodyCapacity)).toEqual([6, 7, 8, 20, 20]);
    const body = [{ kind: "head" }, { kind: "weapon" }, { kind: "support" }, { kind: "ultimate" }] as const;
    expect(canFitEquipment([...body, { kind: "heavy" }], 4)).toBe(true);
    expect(canFitEquipment([...body, { kind: "support" }], 4)).toBe(false);
    expect(canFitEquipment([...body, { kind: "weapon" }, { kind: "normal" }], 4)).toBe(false);
  });

  it("局外扩容只按额外节数加血，与坚韧鳞甲叠加后结算协议", () => {
    expect(openingHeadHp(30)).toBe(30);
    expect(openingHeadHp(30, { slots: 1 })).toBe(40);
    expect(openingHeadHp(30, { slots: 100 })).toBe(170);
    const hp = openingHeadHp(30, { slots: 2, hp: 2 });
    expect(hp).toBe(60);
    expect(headHpWithProtocol(hp, protocolOf("firepower"))).toBe(51);
  });

  it("增减蛇节保留残血、上限和受击延迟条，只有选加血卡才增加生命", () => {
    const head = { ...openingCore(30), kind: "head", hp: 15, hpLag: 22 } as Seg;
    const gun = { kind: "weapon", weaponId: "blaster" } as Seg;
    const run = { segs: [head, gun], perks: {}, gold: 0, goldEarned: 0 };
    const grown = [...run.segs, { kind: "normal" } as Seg, { kind: "support" } as Seg];
    syncLoadout(grown);
    expect(head).toMatchObject({ hp: 15, maxHp: 30, hpLag: 22, shieldMax: 10 });
    expect(applyReward(run, { k: "utility", stat: "hull", tier: 0, name: "核心加固",
      icon: "tough", desc: "", key: "utility:hull", amount: 4 })).toBe(true);
    syncLoadout(run.segs);
    expect(head).toMatchObject({ hp: 19, maxHp: 34, hpLag: 26 });
    syncLoadout([...grown, gun]);
    expect(head).toMatchObject({ hp: 19, maxHp: 34, hpLag: 26, shieldMax: 20 });
    head.hp = 0;
    syncLoadout(run.segs);
    expect(head.hp).toBe(0);
  });

  it("清除旧档重复超级武器和单体加成，保留新特性且读档不重复加血", () => {
    const head = { kind: "head", maxHp: 90, hp: 90 };
    const gun = { kind: "ultimate", weaponId: "stormgun", weaponLv: 11, twin: true,
      mods: { damage: 14, rate: 0, range: 0 }, superTrait: "storm_burst" };
    const body = normalizeBody([head, gun, { ...gun }, { ...gun, weaponId: "dragon" }] as Seg[]);
    expect(body).toHaveLength(3);
    expect(body[1]).toMatchObject({ weaponLv: 1, twin: false, superTrait: "storm_burst" });
    expect(body[1].mods).toBeUndefined();
    expect(normalizeBody(body)[0].maxHp).toBe(90);
  });
});
