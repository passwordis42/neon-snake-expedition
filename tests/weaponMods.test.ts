import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS, FUSION_LEVEL, ingredients, weaponDps, type WeaponId } from "../src/config/weapons";
import { weaponMaxHp } from "../src/config/segments";
import { mulberry32 } from "../src/gameplay/r8";
import { inspectWeaponCard } from "../src/gameplay/r10";
import {
  applyUpgrade, cardOdds, modSummary, rollLevelDraft, variantDesc, variantName, weaponTuning, type DraftSeg,
} from "../src/gameplay/weaponMods";

const gun = (weaponId: WeaponId = "blaster", weaponLv = 1): DraftSeg & {hp: number; maxHp: number} => ({
  id: 3, weaponId, weaponLv, hp: weaponMaxHp(weaponLv), maxHp: weaponMaxHp(weaponLv),
});
function special(s: DraftSeg, rarity: 2 | 3) {
  const rolls = [0, rarity === 2 ? 0.9 : 0.99, 0];
  return rollLevelDraft({ segs: [s], n: 1, rng: () => rolls.shift() ?? 0 })[0];
}

describe("武器改装", () => {
  it("首波清场改装提高高阶概率，幸运优先提升史诗且有上限", () => {
    expect(cardOdds()).toEqual([55, 29, 13, 3]);
    expect(cardOdds(5)).toEqual([45, 29, 20.5, 5.5]);
    expect(cardOdds(0, true)).toEqual([20, 40, 31, 9]);
    expect(cardOdds(8, true)).toEqual([10, 40, 38.5, 11.5]);
    const segs = [{ id: 9, weaponId: "blaster", weaponLv: 1 }] as DraftSeg[];
    const draw = (firstClear: boolean, luck: number) =>
      rollLevelDraft({ n: 1, firstClear, luck, segs, rng: () => 0.78 })[0].tier;
    expect([draw(false, 0), draw(false, 5), draw(true, 0)]).toEqual([1, 2, 2]);
  });
  it("单枪始终能抽到三或四张不重复的卡，试用装备不参与", () => {
    const segs = [gun(), { ...gun("frost"), id: 5, trial: true }];
    for (let seed = 0; seed < 120; seed++) {
      const n = 3 + seed % 2;
      const draft = () => rollLevelDraft({ segs, n, rng: mulberry32(seed) });
      const result = draft();
      expect(result).toEqual(draft());
      expect(result).toHaveLength(n);
      expect(new Set(result.map(c => c.stat)).size).toBe(n);
      expect(result.every(c => c.weaponId === "blaster" && c.k === "wup")).toBe(true);
    }
  });

  it("普通、优秀、史诗、传奇的三种数值增幅逐档增加", () => {
    const old = { damage: 0, rate: 0, range: 0 };
    const rolls = [0, 0.6, 0.9, 0.99];
    for (const [tier, roll] of rolls.entries()) {
      const cards = rollLevelDraft({ n: 3, segs: [gun()], rng: () => roll });
      expect(cards.every(c => c.tier === tier)).toBe(true);
      for (const stat of ["damage", "rate", "range"] as const) {
        const s = gun();
        expect(applyUpgrade(s, cards.find(c => c.stat === stat)!)).toBe(true);
        expect(s.mods![stat]).toBeGreaterThan(old[stat]);
        old[stat] = s.mods![stat];
      }
    }
  });

  it("17 种基础武器有专属变种，史诗可进阶传奇，取得后不再重复", () => {
    expect(new Set(BASE_WEAPON_IDS.map(variantName)).size).toBe(17);
    for (const id of BASE_WEAPON_IDS) {
      const s = gun(id, FUSION_LEVEL - 1);
      for (const tier of [2, 3] as const) {
        const card = special(s, tier);
        expect(card.stat).toBe("variant");
        expect(card.desc).toBe(variantDesc(id, tier === 2 ? 3 : 4));
        expect(applyUpgrade(s, card)).toBe(true);
        expect(modSummary(s)).toContain(variantName(id));
        expect(applyUpgrade(s, card)).toBe(false);
        expect(special(s, tier).stat).not.toBe("variant");
      }
      expect(s.weaponLv).toBe(11);
      expect(s.maxHp).toBe(weaponMaxHp(FUSION_LEVEL));
    }
  });

  it("武器移动后按蛇节编号生效，替换、试装或过期的强化不生效", () => {
    const s = gun();
    const card = special(s, 3);
    expect(applyUpgrade({ ...s, id: 4 }, card)).toBe(false);
    expect(applyUpgrade({ ...s, trial: true }, card)).toBe(false);
    expect(applyUpgrade({ ...s, weaponId: "shotgun" }, card)).toBe(false);
    expect(applyUpgrade({ ...s, weaponLv: 2 }, card)).toBe(false);
    s.hp = 0;
    expect(applyUpgrade(s, card)).toBe(true);
    expect(s.hp).toBe(0);
  });

  it("详情面板和实战共用伤害、冷却和范围倍率", () => {
    const mods = { damage: 25, rate: 100, range: 50 };
    expect(weaponTuning({mods})).toMatchObject({ dmg: 1.25, cd: 0.5, rangeMul: 1.5 });
    const info = inspectWeaponCard({ id: "blaster", mods });
    expect(Number(info.dps)).toBeCloseTo(weaponDps("blaster") * 2.5, 1);
    expect(info.range).toBe("540");
    expect(inspectWeaponCard({ id: "mine", mods }).range).toBe("105");
  });

  it("七种合体在常规九次强化后仍有火力收益，超级武器可继续强化但不抽原变种", () => {
    for (const ev of EVOS) {
      // 材料按五张普通火力和四张普通攻速计算。
      const ordinary = ingredients(ev).reduce((sum, id) => sum + weaponDps(id, FUSION_LEVEL) * 1.7 * 1.4, 0);
      expect(weaponDps(ev.to, 1)).toBeGreaterThan(ordinary);
      const s = gun(ev.to, 10);
      const card = special(s, 3);
      expect(card.stat).not.toBe("variant");
      expect(applyUpgrade(s, card)).toBe(true);
      expect(s.weaponLv).toBe(11);
      expect(s.mods?.variant).toBeUndefined();
      expect(weaponDps(ev.to, 11)).toBeGreaterThan(weaponDps(ev.to, 10));
    }
  });
});
