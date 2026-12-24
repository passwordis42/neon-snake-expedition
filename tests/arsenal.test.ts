import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS, type WeaponId } from "../src/config/weapons";
import { ARSENAL, crateWeapon, rollShopStock, unlockWave, weaponPool, type ShopStock } from "../src/gameplay/arsenal";
import { mulberry32, rollLevelDraft } from "../src/gameplay/r8";

const empty: ShopStock = { offers: [], locked: [] };
const starter = { id: 1, weaponId: "blaster" as const, weaponLv: 1 };
const two = [starter, { id: 2, weaponId: "shotgun" as const, weaponLv: 2 }];

describe("本局武器解锁", () => {
  it("第一波只给四件，每个节点解锁两件，无尽开放全部基础武器，超级武器不进池", () => {
    expect(weaponPool(0, [])).toEqual(["blaster", "shotgun", "tesla", "frost"]);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((wave) => weaponPool(wave, []).length)).toEqual([4, 6, 6, 8, 8, 10, 10, 12, 12, 14]);
    expect(weaponPool(25, [])).toEqual(BASE_WEAPON_IDS);
    expect(ARSENAL.flatMap((stage) => stage.ids).sort()).toEqual([...BASE_WEAPON_IDS].sort());
    for (const ev of EVOS) expect(unlockWave(ev.to)).toBe(Infinity);
  });

  it("抽卡、箱子和商店只发放开放武器，角色自带的锁定武器只可升级", () => {
    const segs = [
      { id: 3, weaponId: "blade" as const, weaponLv: 2 },
      { id: 4, weaponId: "shotgun" as const, weaponLv: 1, trial: true },
      { id: 5, weaponId: "frost" as const, weaponLv: 5 },
    ];
    for (let wave = 0; wave <= 10; wave++) {
      const pool = weaponPool(wave, segs);
      expect(pool).toContain("blade");
      expect(pool).not.toContain("shotgun");
      expect(pool).not.toContain("frost");
      const rng = mulberry32(wave);
      for (let i = 0; i < 24; i++) {
        const draft = rollLevelDraft({ wave, n: 3, segs, rng });
        expect(draft[0]).toMatchObject({ k: "wup", weaponId: "blade" });
        for (const c of draft.filter((c) => c.k === "wnew")) {
          expect(pool).toContain(c.weaponId);
          expect(c.weaponId).not.toBe("blade");
        }
        expect(pool).toContain(crateWeapon(wave, segs, rng, "frost"));
        const stock = rollShopStock(wave, segs, empty, "wave", rng);
        expect(stock.offers).toHaveLength(Math.min(5, pool.length));
        expect(new Set(stock.offers).size).toBe(stock.offers.length);
        expect(stock.offers.every((id) => pool.includes(id))).toBe(true);
      }
    }
  });

  it("箱子无可用武器时返回空，允许折现。有效箱子和商店重绘不消耗随机数", () => {
    const never = (): number => { throw new Error("多余随机数"); };
    const full = weaponPool(0, []).map((weaponId) => ({ weaponId, weaponLv: 5 }));
    expect(crateWeapon(0, full, never, "blaster")).toBeUndefined();
    expect(rollShopStock(0, full, empty, "wave", never)).toEqual(empty);
    expect(crateWeapon(0, two, never, "blaster")).toBe("blaster");
    const stock = rollShopStock(7, two, empty, "wave", mulberry32(8));
    expect(rollShopStock(7, two, stock, "render", never)).toEqual(stock);
  });

  it("同协差一件时可在商店补齐并连续强化，换波与重掷保留有效锁定，升满后补货", () => {
    for (let seed = 0; seed < 40; seed++) {
      const rng = mulberry32(seed);
      const stock = rollShopStock(7, two, empty, "wave", rng);
      expect(stock).toEqual(rollShopStock(7, two, empty, "wave", mulberry32(seed)));
      expect(stock.offers).toEqual(expect.arrayContaining(["tesla", "blaster", "shotgun"]));
      expect(stock.offers.some((id) => unlockWave(id) === 7)).toBe(true);
      const slot = stock.offers.indexOf("blaster");
      stock.locked[slot] = true;
      const rolled = rollShopStock(7, two, stock, "reroll", rng);
      expect(rolled.offers.some((id) => !stock.offers.includes(id))).toBe(true);
      expect(rolled.offers[slot]).toBe("blaster");
      const next = rollShopStock(9, two, rolled, "wave", rng);
      expect(next.offers[slot]).toBe("blaster");
      expect(next.locked[slot]).toBe(true);
      const maxed = rollShopStock(9, [{ ...starter, weaponLv: 5 }], next, "render", rng);
      expect(maxed.offers).not.toContain("blaster");
      expect(maxed.locked[slot]).toBe(false);
    }
  });

  it("货架缩短时保留末尾仍有效的锁定，过期和未开放商品一律清除", () => {
    const offers: WeaponId[] = ["poison", "blaster", "frost", "shotgun", "tesla"];
    const stock = rollShopStock(0, [{ ...starter, weaponLv: 5 }], { offers, locked: offers.map(() => true) }, "render", mulberry32(4));
    expect(stock.offers.sort()).toEqual(["frost", "shotgun", "tesla"]);
    expect(stock.locked).toEqual([true, true, true]);
  });
});
