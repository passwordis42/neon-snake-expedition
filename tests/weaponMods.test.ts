import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS, FUSION_LEVEL, ingredients, weaponDps, type WeaponId } from "../src/config/weapons";
import { weaponMaxHp } from "../src/config/segments";
import { mulberry32 } from "../src/gameplay/r8";
import { inspectWeaponCard } from "../src/gameplay/r10";
import {
  applyUpgrade, cardOdds, GAIN, makeCard, modSummary, scaleBonuses, rollLevelDraft, variantDesc, variantName, weaponTuning, type DraftSeg,
} from "../src/gameplay/weaponMods";

const gun = (weaponId: WeaponId = "blaster", weaponLv = 1): DraftSeg & {hp: number; maxHp: number} => ({
  id: 3, weaponId, weaponLv, hp: weaponMaxHp(weaponLv), maxHp: weaponMaxHp(weaponLv),
});
function special(s: DraftSeg, rarity: 2 | 3) {
  const rolls = [0, rarity === 2 ? 0.975 : 0.995, 0];
  return rollLevelDraft({ segs: [s], n: 1, rng: () => rolls.shift() ?? 0 })[0];
}

describe("武器改装", () => {
  it("每波清场改装提高高阶概率，幸运优先提升史诗且有上限", () => {
    expect(cardOdds()).toEqual([68, 28, 3, 1]);
    expect(cardOdds(5)).toEqual([38, 28, 27, 7]);
    expect(cardOdds(0, true)).toEqual([56, 34, 8, 2]);
    expect(cardOdds(8, true)).toEqual([26, 34, 32, 8]);
    const segs = [{ id: 9, weaponId: "blaster", weaponLv: 1 }] as DraftSeg[];
    const draw = (waveReward: boolean, luck: number) =>
      rollLevelDraft({ n: 1, waveReward, luck, segs, rng: () => 0.92 })[0].tier;
    expect([draw(false, 0), draw(false, 5), draw(true, 0)]).toEqual([1, 2, 2]);
  });
  it("每五波进入下一章，经验和清场分别调整，满级进化树全章 +30 个百分点，局内幸运另按章节增益", () => {
    const chapters = [
      [[68,28,3,1], [56,34,8,2]],
      [[64,29,6,1], [48,36,13,3]],
      [[60,29,9,2], [38,38,19,5]],
      [[55,29,13,3], [28,40,25,7]],
    ];
    chapters.forEach(([xp, clear], chapter) => {
      for (const wave of [chapter * 5, chapter * 5 + 4]) {
        for (const waveReward of [false, true]) {
          const base = waveReward ? clear : xp;
          expect(cardOdds(0, waveReward, 0, wave)).toEqual(base);
          for (let meta=0;meta<=5;meta++) for (let run=0;run<=5;run++) {
            const odds=cardOdds(meta, waveReward, run, wave);
            const gain=meta*6+run*(chapter+1)*.5;
            expect(odds.every(n=>n>=0)).toBe(true);
            expect(odds[2]).toBeCloseTo(base[2]+gain*.8);
            expect(odds[3]).toBeCloseTo(base[3]+gain*.2);
            expect(odds.reduce((a,b)=>a+b)).toBeCloseTo(100);
          }
        }
      }
    });
    expect(cardOdds(5,true,0,15)).toEqual([0,38,49,13]);
    expect(cardOdds(5,true,5,19)).toEqual([0,28,57,15]);
    expect(cardOdds(90,true,90,49)).toEqual([0,28,57,15]);
    expect(cardOdds(NaN,true,-1,1)).toEqual([56,34,8,2]);
    const draw = (wave:number) => rollLevelDraft({ n:1, segs:[gun()], wave, rng:()=>0.9 })[0].tier;
    expect([draw(4),draw(5),draw(9),draw(10),draw(15)]).toEqual([1,1,1,2,2]);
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

  it("普通、优秀、史诗、传奇的四种数值增幅逐档增加", () => {
    const old = { damage: 0, rate: 0, range: 0, area: 0 };
    const rolls = [0, 0.8, 0.975, 0.995];
    for (const [tier, roll] of rolls.entries()) {
      const s = gun("laser");
      s.mods = { damage: 0, rate: 0, range: 0, special: 2, variant: 4 };
      const cards = rollLevelDraft({ n: 4, segs: [s], rng: () => roll });
      expect(cards.every(c => c.tier === tier)).toBe(true);
      for (const stat of ["damage", "rate", "range", "area"] as const) {
        const s = gun("laser");
        expect(applyUpgrade(s, cards.find(c => c.stat === stat)!)).toBe(true);
        expect(s.mods![stat]).toBeGreaterThan(old[stat]);
        old[stat] = s.mods![stat]!;
      }
    }
  });

  it("四档单件攻速增幅与卡面一致，轰炸机只缩短装填，飞速与伤害不变", () => {
    for (const tier of [0,1,2,3] as const) {
      const rate = [3,6,10,15][tier];
      expect(makeCard(gun(),"focus",tier).desc).toContain(`攻速 +${rate}%`);
      for (const id of BASE_WEAPON_IDS) {
        const s=gun(id);
        const card=makeCard(s,"rate",tier);
        expect(card.desc).toBe((id==="harrier" ? "装填速度" : "攻速")+" +"+rate+"%");
        expect(applyUpgrade(s,card)).toBe(true);
        expect(s.mods).toMatchObject({rate, damage:0, flightSpeed:0});
        expect(weaponTuning(s).cd).toBeCloseTo(1/(1+rate/100),8);
      }
    }
    expect(scaleBonuses({ damage:5, rate:5, range:0 },.5)).toMatchObject({damage:2,rate:2.5});
  });

  it("20 种基础武器有专属变种，一阶可升至二阶，取得后不再重复", () => {
    expect(new Set(BASE_WEAPON_IDS.map(variantName)).size).toBe(20);
    for (const id of BASE_WEAPON_IDS) {
      const s = gun(id, FUSION_LEVEL - 2);
      for (const tier of [2, 3] as const) {
        const card = special(s, tier);
        expect(card.stat).toBe("variant");
        expect(card.desc).toBe(variantDesc(id, tier === 2 ? 3 : 4));
        expect(applyUpgrade(s, card)).toBe(true);
        expect(card.name).toBe((tier===2?"一阶":"二阶")+"·"+variantName(id));
        expect(modSummary(s)).toContain(card.name);
        expect(applyUpgrade(s, card)).toBe(false);
        expect(special(s, tier)?.stat).not.toBe("variant");
      }
      expect(s.weaponLv).toBe(10);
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

  it("每把基础武器专属卡可连续出现两次，保留稀有变种，满级后从牌池移除", () => {
    for (const id of BASE_WEAPON_IDS) {
      const s = gun(id);
      expect(applyUpgrade(s, special(s, 3))).toBe(true);
      const draw = () => rollLevelDraft({ n: 1, segs: [s], rng: () => 0 })[0];
      for (const rank of [1, 2]) {
        const card = draw();
        expect(card.stat).toBe("special");
        expect(card.name).toContain(rank + "/2");
        expect(card.desc.length).toBeGreaterThan(1);
        expect(applyUpgrade(s, card)).toBe(true);
        expect(s.mods).toMatchObject({ special: rank, variant: 4 });
        expect(modSummary(s)).toContain(card.name);
      }
      expect(draw().stat).not.toBe("special");
      expect(applyUpgrade(s, { ...draw(), stat: "special" })).toBe(false);
    }
  });

  it("布雷、震荡波不会生成没有效果的射程卡，攻击范围卡明确命中尺寸", () => {
    for (const id of ["mine", "shockwave"] as const) {
      const s = gun(id);
      const cards = rollLevelDraft({ n: 4, segs: [s], rng: () => 0 });
      expect(cards.some(c => c.stat === "range")).toBe(false);
      expect(cards.find(c => c.stat === "area")?.desc).toContain("半径 +15%");
    }
  });

  it("详情面板和实战分别计算射程与攻击范围", () => {
    const mods = { damage: 25, rate: 100, range: 50 };
    expect(weaponTuning({mods})).toMatchObject({ dmg: 1.25, cd: 0.5, rangeMul: 1.5 });
    const info = inspectWeaponCard({ id: "blaster", mods });
    expect(Number(info.dps)).toBeCloseTo(weaponDps("blaster") * 2.5, 1);
    expect(info.range).toBe("540");
    expect(inspectWeaponCard({ id: "mine", mods })).toMatchObject({ range: "0", area: "70" });
    expect(inspectWeaponCard({ id: "mine", mods: { ...mods, area: 50 } }).area).toBe("105");
    expect(inspectWeaponCard({ id: "laser", mods })).toMatchObject({ range: "660", area: "20" });
    expect(inspectWeaponCard({ id: "laser", mods, perks: { allArea: 50 } })).toMatchObject({ range: "660", area: "30" });
    expect(weaponTuning({mods:{ ...mods, area: 25 }})).toMatchObject({ rangeMul: 1.5, aoeMul: 1.25 });
  });

  it("合体在常规九次强化后仍有火力收益，终极武器不再单独升级", () => {
    // 材料按五张普通火力和四张普通攻速计算。
    const growth = (1 + 5 * GAIN.damage[0] / 100) * (1 + 4 * GAIN.rate[0] / 100);
    for (const ev of EVOS) {
      const ordinary = ingredients(ev).reduce((sum, id) => sum + weaponDps(id, FUSION_LEVEL) * growth, 0);
      expect(weaponDps(ev.to, 1)).toBeGreaterThan(ordinary);
      const s = gun(ev.to);
      expect(rollLevelDraft({ n: 3, segs: [s] })).toEqual([]);
      expect(applyUpgrade(s, { ...special(gun(), 3), weaponId: ev.to, stat: "damage" })).toBe(false);
      expect(s.weaponLv).toBe(1);
      expect(weaponDps(ev.to, 11)).toBe(weaponDps(ev.to, 1));
    }
  });
});
