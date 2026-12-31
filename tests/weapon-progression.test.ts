import { expect, test } from "vitest";
import { nextWeaponCooldown } from "../src/config/attackSpeed";
import { BASE_WEAPON_IDS, EVOS, WEAPONS, weaponDamage, type WeaponId } from "../src/config/weapons";
import { GRADES } from "../src/gameplay/armament";
import { selectedTraits, superTraits, validTraits } from "../src/gameplay/superTraits";
import {
  amplifierPower, fieldRadius, fieldSpeed, magnetReach, relayRate, repairTick,
  shieldRate, tailPower, type SupportId,
} from "../src/gameplay/support";
import { newTail, TAIL_IDS, tailStats } from "../src/gameplay/tail";
import { applyUpgrade, makeCard, statsFor, variantDesc, weaponTuning, type DraftSeg, type Tier } from "../src/gameplay/weaponMods";

const tiers = [0, 1, 2, 3] as const;
const gun = (weaponId: WeaponId, grade: Tier): DraftSeg & { hp: number; maxHp: number } =>
  ({ id: 1, weaponId, grade, weaponLv: 1, hp: 5, maxHp: 10 });

test("连续射击保留帧内冷却余量，四档攻速在 30 / 60 / 120 Hz 都生效", () => {
  // 隔离装填时钟，空袭往返、找敌和环刃接触时间不算在此列。
  for (const { id, cd } of Object.values(WEAPONS)) {
    if (id === "blade") continue;
    for (const fps of [30, 60, 120]) {
      const dt = 1 / fps;
      let last = 0;
      for (const rate of [0, 3, 6, 10, 15]) {
        const interval = cd / (1 + rate / 100);
        let delay = 0, rounds = 0;
        for (let frame = 0; frame < 120 * fps; frame++) {
          if (delay > dt) {
            delay -= dt;
          } else {
            rounds++;
            delay = nextWeaponCooldown(delay, dt, interval);
          }
        }
        const label = [id, fps, rate].join("/");
        expect(Math.abs(rounds - 120 / interval), label).toBeLessThanOrEqual(1);
        expect(rounds, label).toBeGreaterThan(last);
        last = rounds;
      }
    }
  }
});

test("松开扳机或长帧后不会攒出连射", () => {
  expect(nextWeaponCooldown(.02, .03, .1)).toBeCloseTo(.09);
  expect(nextWeaponCooldown(0, .03, .1)).toBe(.1);
  expect(nextWeaponCooldown(-5, .03, .1)).toBe(.1);
  const stalled = nextWeaponCooldown(.01, 2, .1);
  expect(stalled).toBe(0);
  expect(nextWeaponCooldown(stalled, .03, .1)).toBe(.1);
});

test.each(BASE_WEAPON_IDS)("%s 四品质逐级火力、改装池、变种和专属上限", id => {
  for (const grade of tiers) {
    const s = gun(id, grade);
    let previous = 0;
    for (let level = 1; level <= 10; level++) {
      const damage = weaponDamage(id, level) * GRADES[grade].damage * weaponTuning(s).dmg;
      expect(damage).toBeGreaterThan(previous);
      expect(s.weaponLv).toBe(level);
      expect(s.maxHp - s.hp).toBe(5);
      expect(applyUpgrade(s, makeCard(s, "damage", grade))).toBe(level < 10);
      previous = damage;
    }
    for (const stat of statsFor(id)) {
      const base = gun(id, grade);
      const card = makeCard(base, stat, grade);
      expect(applyUpgrade(base, card), stat).toBe(true);
      expect(base.mods?.[stat as keyof NonNullable<DraftSeg["mods"]>], stat).toBeGreaterThan(0);
      expect(applyUpgrade(base, card), stat).toBe(false);
    }
    const special = gun(id, grade);
    for (let n = 1; n <= 4; n++) {
      expect(applyUpgrade(special, makeCard(special, "special", 3))).toBe(n <= (grade === 3 ? 3 : 2));
    }
    for (const tier of [2, 3] as const) {
      expect(applyUpgrade(special, makeCard(special, "variant", tier))).toBe(true);
      expect(special.mods?.variant).toBe(tier + 1);
      expect(applyUpgrade(special, makeCard(special, "variant", tier))).toBe(false);
    }
    expect(variantDesc(id, 3)).not.toEqual(variantDesc(id, 4));
  }
});

test("每件终极覆盖全部品质点与 5 选 3 的每种装配，重复及异种特性不占位", () => {
  for (const { to } of EVOS) {
    for (let points = 0; points <= 9; points++) {
      expect(weaponTuning({ fusionPoints: points }).dmg).toBeCloseTo(1 + points / 9);
    }
    const pool = superTraits(to);
    expect(new Set(pool.map(t => t.id)).size).toBe(5);
    for (const a of pool) for (const b of pool) for (const c of pool) {
      if (a === b || a === c || b === c) continue;
      const keys = [a.id, "unknown", a.id, b.id, c.id, ...pool.map(t => t.id)];
      expect(selectedTraits(to, validTraits(to, keys))).toEqual([a, b, c]);
    }
  }
});

test("九把尾武各档只强化当前装配，长度、宽度与剑气按实战属性结算", () => {
  for (const id of TAIL_IDS) {
    const stats = (n: number) => tailStats(newTail([id], { id, speed:n, power:n, reach:n, arc:n, wave:n }), 8);
    const base = stats(0);
    for (let n = 1; n <= 4; n++) {
      const s = stats(n);
      expect(s.name).toBe(base.name);
      expect(s.damage / base.damage).toBeCloseTo(1 + .25*n);
      expect(base.period / s.period).toBeCloseTo(1 + .08*n);
      expect(base.cooldown / s.cooldown).toBeCloseTo(1 + .05*n);
      expect(s.radius / base.radius).toBeCloseTo(1 + .15*Math.min(3, n));
      expect(s.wave).toBe(Math.min(3, n));
      expect(s.reach > stats(n - 1).reach).toBe(n <= 3);
    }
  }
});

test("七种辅助从 1 级到 5 级，双维修每次分修两处", () => {
  for (let k = 0; k < 5; k++) {
    const slots = (support: SupportId) => [
      { kind:"support", weaponId:null, support, supportLevel:k+1 },
      { kind:"ultimate", weaponId:"zero" },
    ] as const;
    expect(relayRate(slots("relay"), 1)).toBeCloseTo(1.12 + .02*k);
    expect(amplifierPower(slots("amplifier"), 1)).toBeCloseTo(1.18 + .04*k);
    expect(shieldRate(slots("aegis"))).toBeCloseTo(1.30 + .1*k);
    expect(tailPower(slots("servo"))).toBeCloseTo(1.4 + .15*k);
    expect(magnetReach(slots("magnet"))).toBe(70 + 20*k);
    const field = { x:0, y:0, supportLevel:k+1 };
    expect(fieldRadius(field)).toBe(180 + 15*k);
    expect(fieldSpeed(field, { x:0, y:0, boss:false })).toBeCloseTo(.65 - .04*k);
    const hurt = (["head", "normal"] as const).map(kind => ({kind, hp:1, maxHp:20, paralyzed:false}));
    repairTick(hurt, { cd:2, supportLevel:k+1, medicTwin:true }, 2);
    expect(hurt.map(s => s.hp)).toEqual([4+k, 4+k]);
  }
});
