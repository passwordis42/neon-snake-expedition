import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS, WEAPONS, triadProgress, type WeaponId } from "../src/config/weapons";
import { arsenalFor, MILESTONES, rollShopStock, STARTERS, startingWeapons, weaponPool, type ShopStock } from "../src/gameplay/arsenal";
import { mulberry32 } from "../src/gameplay/r8";
import { defaultSave, migrateV2, parseV3 } from "../src/save/migrate";
import { arsenalGoalsHtml, arsenalNoticeHtml } from "../src/ui/arsenal";
import { triadPanel } from "../src/ui/triads";

const empty: ShopStock = { offers: [], locked: [] };
const starter = { id: 1, weaponId: "blaster" as const, weaponLv: 1 };
const two = [starter, { id: 2, weaponId: "shotgun" as const, weaponLv: 2 }];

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
      const rng = mulberry32(i);
      for (let j = 0; j < 12; j++) {
        const stock = rollShopStock(unlocked, segs, empty, "wave", rng);
        expect(stock.offers).toHaveLength(Math.min(3, pool.length));
        expect(new Set(stock.offers).size).toBe(stock.offers.length);
        expect(stock.offers.every((id) => pool.includes(id))).toBe(true);
      }
    }
  });

  it("全部装满时仍可改装，商店重绘不消耗随机数", () => {
    const never = (): number => { throw new Error("多余随机数"); };
    const full = STARTERS.map((weaponId) => ({ weaponId, weaponLv: 5 }));
    expect(rollShopStock(STARTERS, full, empty, "wave", mulberry32(8)).offers.sort()).toEqual(STARTERS);
    const stock = rollShopStock(BASE_WEAPON_IDS, two, empty, "wave", mulberry32(8));
    expect(rollShopStock(BASE_WEAPON_IDS, two, stock, "render", never)).toEqual(stock);
  });

  it("优先补齐同协和新解锁武器，换波与重掷保留有效锁定，装备后补货", () => {
    for (let seed = 0; seed < 40; seed++) {
      const rng = mulberry32(seed);
      const stock = rollShopStock(BASE_WEAPON_IDS, two, empty, "wave", rng, ["plasma"]);
      expect(stock).toEqual(rollShopStock(BASE_WEAPON_IDS, two, empty, "wave", mulberry32(seed), ["plasma"]));
      expect(stock.offers).toHaveLength(3);
      expect(stock.offers).toEqual(expect.arrayContaining(["tesla", "plasma"]));
      const slot = stock.offers.findIndex(id => id === "plasma");
      expect(slot).toBeGreaterThanOrEqual(0);
      const locked = stock.offers[slot];
      stock.locked[slot] = true;
      const rolled = rollShopStock(BASE_WEAPON_IDS, two, stock, "reroll", rng);
      expect(rolled.offers.some((id) => !stock.offers.includes(id))).toBe(true);
      expect(rolled.offers[slot]).toBe(locked);
      const next = rollShopStock(BASE_WEAPON_IDS, two, rolled, "wave", rng);
      expect(next.offers[slot]).toBe(locked);
      expect(next.locked[slot]).toBe(true);
      const maxed = rollShopStock(BASE_WEAPON_IDS, [{ ...starter, weaponId: locked, weaponLv: 5 }], next, "render", rng);
      expect(maxed.offers[slot]).toBe(locked);
      expect(maxed.locked[slot]).toBe(true);
    }
  });

  it("跨越多个解锁条件时优先安排新品，各次刷新均有变化", () => {
    const pool: WeaponId[] = [...STARTERS, "flamer", "frost"];
    const rng = mulberry32(42);
    let stock = rollShopStock(pool, [starter], empty, "wave", rng, ["flamer", "frost"]);
    expect(stock.offers).toEqual(expect.arrayContaining(["flamer", "frost"]));
    const seen = new Set(stock.offers);
    for (let i = 0; i < 20; i++) {
      const next = rollShopStock(pool, [starter], stock, "reroll", rng);
      expect(next.offers.some(id => !stock.offers.includes(id))).toBe(true);
      next.offers.forEach(id => seen.add(id));
      stock = next;
    }
    expect(seen).toEqual(new Set(pool));
  });

  it("货架缩短时保留末尾仍有效的锁定，过期和未开放商品一律清除", () => {
    const offers: WeaponId[] = ["poison", "blaster", "frost", "shotgun", "tesla"];
    const stock = rollShopStock(STARTERS, [{ ...starter, weaponLv: 5 }], { offers, locked: offers.map(() => true) }, "render", mulberry32(4));
    expect(stock.offers.sort()).toEqual(STARTERS);
    expect(stock.locked).toEqual([true, true, true]);
  });
});
