import { describe, expect, it } from "vitest";
import { bodyCapacity } from "../src/config/segments";
import { META } from "../src/config/meta";
import { canFitEquipment, normalizeBody, syncBodyHp } from "../src/gameplay/bodyCapacity";
import type { Seg } from "../src/engine/Game";

describe("蛇节与蛇头生命", () => {
  it("容量从 4 递增至 20，不计头且尾刃不占位", () => {
    const slots = META.find(x => x.id === "slots")!;
    expect([0, 1, 2, slots.max, 100].map(bodyCapacity)).toEqual([4, 5, 6, 20, 20]);
    const body = [{ kind: "head" }, { kind: "weapon" }, { kind: "support" }, { kind: "ultimate" }] as const;
    expect(canFitEquipment([...body, { kind: "heavy" }], 4)).toBe(true);
    expect(canFitEquipment([...body, { kind: "support" }], 4)).toBe(false);
    expect(canFitEquipment([...body, { kind: "weapon" }, { kind: "normal" }], 4)).toBe(false);
  });

  it("脱落、增节和三合一不改变血量比例，也不会冲销独立生命加成", () => {
    const head = { hp: 45, maxHp: 90, hpLag: 90 };
    syncBodyHp(head, 4);
    expect(head).toMatchObject({ hp: 55, maxHp: 110, hpLag: 110 });
    for (let i = 0; i < 100; i++) {
      syncBodyHp(head, 2);
      expect(head.hp).toBe(50);
      syncBodyHp(head, 4);
    }
    head.maxHp += 20;
    head.hp += 10;
    syncBodyHp(head, 3);
    expect(head).toMatchObject({ hp: 62.5, maxHp: 125 });
    head.hp = 0;
    syncBodyHp(head, 4);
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
    expect(normalizeBody(body)[0].maxHp).toBe(100);
  });
});
