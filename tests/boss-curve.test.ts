import { describe, expect, it } from "vitest";
import { bossKindFor, CAMPAIGN, WAVES_PER_CH } from "../src/config/campaign";
import { ENEMY, scaleDmg, scaleHp } from "../src/config/enemies";
import { threatDmg, threatHp } from "../src/config/threat";
import { BASE_WEAPON_IDS, EVOS, weaponDamage } from "../src/config/weapons";
import { gunCredit } from "../src/gameplay/damageLedger";
import { heatMods } from "../src/gameplay/r4";
import { bossHealthPool, campaignBossWeaponMul, endlessBossMode } from "../src/gameplay/r5";

const hp = (i: number) => ENEMY.grunt.hp * scaleHp(i) * threatHp(i);
const damage = (i: number) => ENEMY.grunt.dmg * scaleDmg(i) * threatDmg(i);

describe("战场上的综合成长倍率", () => {
  it("首波保持教学值，章节切换不再额外跳涨", () => {
    expect(hp(0)).toBeCloseTo(31.2);
    expect(damage(0)).toBeCloseTo(9.84);
    expect(damage(CAMPAIGN - 1)).toBeCloseTo(47.51);
    for (let i = 1; i < CAMPAIGN; i++) {
      const lifeRatio = hp(i) / hp(i - 1);
      const hitRatio = damage(i) / damage(i - 1);
      expect(lifeRatio).toBeGreaterThan(1);
      expect(lifeRatio).toBeLessThan(i < 5 ? 1.37 : 1.26);
      expect(hitRatio).toBeGreaterThan(1);
      expect(hitRatio).toBeLessThan(1.13);
    }
  });

  it("无尽只接续一条生命曲线，伤害收敛且极远波次仍可结算", () => {
    for (let i = CAMPAIGN; i < 120; i++) {
      expect(threatHp(i)).toBe(threatHp(CAMPAIGN - 1));
      expect(threatDmg(i)).toBe(threatDmg(CAMPAIGN - 1));
      expect(hp(i)).toBeGreaterThan(hp(i - 1));
      expect(hp(i) / hp(i - 1)).toBeLessThan(1.22);
      expect(damage(i)).toBeGreaterThanOrEqual(damage(i - 1));
    }
    expect(damage(10000)).toBeCloseTo(damage(30));
    expect(Number.isFinite(hp(1e6))).toBe(true);
  });

  it("主线初始耐久、无尽双体分摊和热度在同一总池上结算", () => {
    for (let heat = 0; heat <= 10; heat++) {
      const mul = heatMods(heat).bossHp;
      let prior = 0;
      for (let wave = 5; wave <= 120; wave += WAVES_PER_CH) {
        const i = wave - 1;
        const { main, shield, twin } = bossHealthPool(i, bossKindFor(i), mul);
        const total = main + shield + twin;
        expect(shield > 0).toBe(endlessBossMode(i) === "dual");
        expect(twin > 0).toBe(endlessBossMode(i) === "twin");
        if (shield) expect(shield / main).toBeCloseTo(.18);
        if (twin) expect(twin / main).toBeCloseTo(.72);
        if (i < CAMPAIGN) {
          expect(total).toBeCloseTo([16100, 68040, 239250, 483600][bossKindFor(i)] * mul);
        } else {
          expect(total / prior).toBeCloseTo(1.32, 8);
        }
        prior = total;
      }
    }
    const end = bossHealthPool(999999, 3, 1.25);
    expect(Number.isFinite(end.main + end.shield + end.twin)).toBe(true);
  });

  it("仅主线首领波普通武器实例获得补偿，终极、技能和无尽排除", () => {
    for (const weaponId of BASE_WEAPON_IDS) {
      const credit = gunCredit({ weaponId, id: 2 });
      expect([4,9,14,19].map(w => campaignBossWeaponMul(w, credit))).toEqual([2,1.30,1.12,1.05]);
      for (let lv=1; lv<=10; lv++) {
        const mount = { weaponId, id:2, weaponLv:lv };
        const ratio = campaignBossWeaponMul(4, credit, [mount]) * weaponDamage(weaponId, lv) / weaponDamage(weaponId, 1);
        expect(ratio).toBeCloseTo(2.6 + .3*(lv-1)/9, 8);
        expect(campaignBossWeaponMul(4, credit, [{...mount, mountVersion:1}])).toBe(2);
      }
      for (const w of [0,3,5,18,20,24,29]) expect(campaignBossWeaponMul(w, credit)).toBe(1);
    }
    for (const {to} of EVOS) expect(campaignBossWeaponMul(4, gunCredit({ weaponId: to, id: 2 }))).toBe(1);
    expect(campaignBossWeaponMul(4)).toBe(1);
    expect(campaignBossWeaponMul(4, "tail_blade")).toBe(1);
  });
});
