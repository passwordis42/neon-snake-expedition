import { describe, expect, it, vi } from "vitest";
import { Game } from "../src/engine/Game";
import { scholarPercent } from "../src/config/perks";
import { altarPerk } from "../src/gameplay/altar";
import { bodyDefense, syncBodyDefense } from "../src/gameplay/bodyDefense";
import { META, openingHeadHp, supplySlots } from "../src/config/meta";
import { TALENTS, talentValue, type TalentId } from "../src/config/talents";
import { SNAKE_IDS, SNAKES, ultPower } from "../src/config/snakes";
import { CHIP_IDS, CHIPS, minChipGrade } from "../src/config/chips";
import { BASE_WEAPON_IDS, type WeaponId } from "../src/config/weapons";
import { bodyCapacity } from "../src/config/segments";
import { DRAFT, weaponSlots } from "../src/config/threat";
import { chipEffect, chipPower, traitCapacity, utilityDamageMul, type Grade } from "../src/gameplay/chipKit";
import { startingGold, creditCoin } from "../src/gameplay/economy";
import { openingCore, recharge, SHIELD_DELAY } from "../src/gameplay/segmentShields";
import { applyReward, rollRewards, type BonusCard } from "../src/gameplay/rewards";
import { cardOdds, highChance, chipOdds, luckBonus } from "../src/gameplay/rewardOdds";
import { dealSupply, skipsAfterRefresh, weaponWeight, type SupplyCard } from "../src/gameplay/supply";
import { SUPPORT_IDS, SUPPORT, unitOffer } from "../src/gameplay/support";
import { STARTERS, MILESTONES, startingWeapons } from "../src/gameplay/arsenal";

const grades = [0, 1, 2, 3] as const;
const full = Object.fromEntries(META.map(m => [m.id, m.max]));
const levels = (max: number) => Array.from({ length: max + 1 }, (_, i) => i);

describe("跨系统成长核对", () => {
  it("进化树与背包逐级计价，预览连续递增，满级封顶", () => {
    const totals = { tree: 0, bag: 0 };
    expect(new Set(META.map(m => m.id)).size).toBe(47);
    for (const m of META) {
      const bag = m.id === "bag" || m.id === "sockets";
      let lastCost = 0;
      for (let lv = 0; lv < m.max; lv++) {
        const price = m.cost(lv);
        expect(Number.isInteger(price) && price > 0 && price >= lastCost, m.id).toBe(true);
        totals[bag ? "bag" : "tree"] += price;
        lastCost = price;
        if (bag) continue;
        const current = parseFloat(m.display!(lv)), next = parseFloat(m.display!(lv + 1));
        expect(next - current, m.id).toBeGreaterThan(0);
        if (Object.hasOwn(TALENTS, m.id)) {
          const id = m.id as TalentId;
          expect(talentValue(id, lv + 1)).toBeCloseTo(next);
          expect(talentValue(id, lv)).toBeCloseTo(current);
          expect(talentValue(id, m.max + 1)).toBeCloseTo(talentValue(id, m.max));
        }
      }
    }
    expect(totals).toEqual({tree: 23323, bag: 762});
  });

  it("五台机甲的新档、满进化与超载两级逐一核对，起始武器遵守研发限制", () => {
    expect(STARTERS.length).toBe(5);
    expect([...STARTERS, ...MILESTONES.map(m => m.id)].sort()).toEqual([...BASE_WEAPON_IDS].sort());
    for (const id of SNAKE_IDS) {
      const s = SNAKES[id];
      const [gun] = startingWeapons(s.startWeapons, STARTERS);
      expect(STARTERS).toContain(gun);
      expect(openingCore(openingHeadHp(s.hp))).toMatchObject({hp:30, shield:10, armor:10});
      expect(openingCore(openingHeadHp(s.hp, full), talentValue("headShield", full.headShield)))
        .toMatchObject({hp:195, shield:35, armor:10});
      for (const rank of [0, 1, 2]) for (const lv of levels(full.ultBoost)) {
        expect(ultPower(id, rank, talentValue("ultBoost", lv)))
          .toBeCloseTo(ultPower(id) * (1 + rank / 2) * (1 + lv * .06));
      }
      expect(ultPower(id, 3)).toBe(ultPower(id, 2));
      expect(startingGold(full.gold, s.startGold)).toBe(id === "midas" ? 25 : 17);
    }
    expect(levels(full.slots).map(bodyCapacity)).toEqual(levels(14).map(l => 6 + l));
    expect(levels(full.armory).map(weaponSlots)).toEqual(levels(10).map(l => 3 + l));
    expect(levels(full.supply).map(supplySlots)).toEqual([3, 4, 5]);
  });

  it("稳压与回充逐级叠加，受击后的等待和回充不相互抵消", () => {
    for (const reset of levels(full.fastReset)) for (const amp of levels(full.shieldAmp)) {
      const delay = SHIELD_DELAY - talentValue("fastReset", reset);
      const rate = 1 + talentValue("shieldAmp", amp) / 100;
      const head = {...openingCore(30), kind:"head" as const, shield:0, shieldDelay:delay};
      recharge(head, delay, rate);
      expect(head.shield).toBe(0);
      recharge(head, 3 / rate, rate);
      expect(head.shield).toBeCloseTo(5);
      recharge(head, 3 / rate, rate);
      expect(head.shield).toBeCloseTo(10);
    }
  });

  it("逐一检查全部合法芯片品质，功能芯片、武器联动和特性容量独立结算", () => {
    let cases = 0;
    for (const id of CHIP_IDS) for (const grade of grades) {
      if (grade < minChipGrade(id)) continue;
      cases++;
      const kit = {chips:[id], chipBag:{[id]:grade}};
      expect(chipEffect(id, grade)).not.toMatch(/undefined|NaN|Infinity/);
      expect(chipPower(kit, id)).toBe(grade + 1);
      expect(traitCapacity(kit)).toBe(id === "trait_core" ? grade : 1);
      const global = CHIPS[id].group !== "build" && id !== "auto_attack";
      expect(utilityDamageMul(kit)).toBeCloseTo(global ? [1, 1.03, 1.06, 1.10][grade] : 1);
      if (grade > minChipGrade(id)) expect(chipEffect(id, grade)).not.toBe(chipEffect(id, grade - 1 as Grade));
    }
    expect(cases).toBe(99);
  });

  it("二十波所有幸运组合的概率精确归一，芯片掉落独立，满幸运不倒退", () => {
    for (const wave of levels(19)) for (const special of [false, true]) {
      const raw = highChance(cardOdds(0, special, 0, wave));
      const chips = chipOdds(special, wave);
      expect(chips.reduce((a, n) => a + n, 0)).toBeCloseTo(100);
      for (const meta of levels(DRAFT.luckCap)) for (const local of levels(DRAFT.luckCap)) {
        const odds = cardOdds(meta, special, local, wave);
        expect(odds.every(p => p >= 0) && odds.reduce((a,n) => a + n, 0) === 100).toBe(true);
        expect(highChance(odds)).toBeCloseTo(raw + luckBonus(meta, local, wave));
      }
    }
  });

  it("全部辅助等级的货架报价、刷新降权和缺件追踪按同一规则作用", () => {
    for (const id of SUPPORT_IDS) {
      const {wave, price} = SUPPORT[id];
      expect(unitOffer([], id, wave - 1, {})).toBeUndefined();
      expect(unitOffer([], id, wave, {})?.price).toBe(price);
      for (let level = 1; level <= 5; level++) {
        const mounted = {kind:"support" as const, support:id, supportLevel:level, weaponId:null};
        const item = unitOffer([mounted], id, wave, {});
        expect(item?.full).toBe(level === 5);
        expect(item?.price).toBe(6 * Math.min(level + 1, 5));
      }
    }
    const id: WeaponId = "blaster";
    const pool: SupplyCard[] = [{kind:"weapon", id}, {kind:"weapon", id:"shotgun"}];
    let skips = {};
    for (const expected of [1, .5, .25, 0]) {
      expect(weaponWeight(id, skips)).toBe(expected);
      for (const level of levels(full.tracking)) {
        const weight = talentValue("tracking", level), p = expected * weight / (expected * weight + 1);
        const first = (r: number) => dealSupply(pool, 1, [], () => r, {skips, boost:[id], trackingWeight:weight})[0].id;
        if (p > 0) expect(first(p - 1e-6)).toBe(id);
        expect(first(p + 1e-6)).toBe("shotgun");
      }
      skips = skipsAfterRefresh([pool[0]], skips);
    }
    let coins = 0, carry = 0;
    for (let i = 0; i < 100; i++) {
      const result = creditCoin(1, full.greed * .1, carry);
      coins += result.add;
      carry = result.carry;
    }
    expect(coins).toBe(130);
  });
});

// 使用真实抽卡路径，覆盖四档词条和上限剩余 1 点时的截断。初始激光炮提供射程和宽度候选。
const rewardValues = {
  allDamage:[6,10,15,22], allRate:[3,6,10,15], allArea:[6,10,15,22], allRange:[4,6,10,14],
  luck:[1,2,3,4], armor:[1,2,3,4], magnet:[1,2,3,4], scholar:[1,2,3,4],
  gold:[8,12,18,26], cruise:[2,4,6,8], hull:[4,6,9,13], reservoir:[3,5,8,12],
  nanoflow:[10,16,24,35], repairYield:[10,15,25,35], recharge:[8,12,18,26],
  salvage:[1,2,3,5], safety:[8,12,18,25], ultpower:[1,1,1,1], medicTwin:[1,1,1,1],
} satisfies Record<BonusCard["stat"],number[]>;
const caps = { luck:5, armor:5, magnet:4, scholar:5, cruise:15, hull:36, reservoir:30,
  nanoflow:80, repairYield:60, recharge:60, salvage:5, safety:30, ultpower:2 };

function sampleBonuses(grade: Grade, perks: Record<string, number> = {}, medicTwin = false) {
  const segs = [
    {id:1, weaponId:null, weaponLv:1, ...openingCore(30)},
    {id:2, weaponId:"laser" as const, weaponLv:1, hp:48, maxHp:48},
    {id:3, weaponId:null, weaponLv:1, support:"medic" as const, hp:40, maxHp:40, medicTwin},
  ];
  const cards = new Map<string,BonusCard>();
  const odds = cardOdds();
  const quality = (odds.slice(0, grade).reduce((a,b) => a+b, 0) + odds[grade] / 2) / 100;
  for (let i = 0; i < 96; i++) {
    let roll = 0;
    const pick = () => roll++ % 2 ? quality : (i + .5) / 96;
    const [card] = rollRewards(segs, perks, 0, 4, false, pick);
    if (card.k !== "wup") cards.set(card.stat, card);
  }
  return {segs, cards};
}

it("19 个通用和补给词条各四档实际抽取、发放、临界截断及满级退池", () => {
  const last = Object.fromEntries(Object.entries(caps).map(([stat, n]) => [stat, n - 1]));
  for (const tier of grades) {
    const {segs, cards} = sampleBonuses(tier);
    expect([...cards.keys()].sort()).toEqual(Object.keys(rewardValues).sort());
    for (const card of cards.values()) {
      const {stat, amount} = card;
      expect(card.tier).toBe(tier);
      expect(amount, stat).toBe(rewardValues[stat][tier]);
      const run = {segs:segs.map(s => ({...s})), perks:{} as Record<string,number>, gold:0, goldEarned:0};
      expect(applyReward(run, card), stat).toBe(true);
      if (stat === "medicTwin") expect(run.segs[2]).toMatchObject({medicTwin:true});
      else if (stat === "gold") expect([run.gold,run.goldEarned]).toEqual([amount,amount]);
      else expect(run.perks[stat]).toBe(amount);
      if (stat === "hull") expect(run.segs[0]).toMatchObject({hp:30+amount, maxHp:30+amount});
      if (stat === "reservoir") expect(run.segs[0]).toMatchObject({shield:10+amount, shieldMax:10+amount});
    }
    const near = sampleBonuses(tier, last).cards;
    const capped = sampleBonuses(tier, caps, true).cards;
    expect(capped.has("medicTwin")).toBe(false);
    for (const key of Object.keys(caps)) {
      expect(near.get(key)?.amount, key).toBe(1);
      expect(capped.has(key), key).toBe(false);
    }
  }
});

it("跨章旧节追平新节基础耐久，保持伤量比例、停机和额外强化，读档不重复生效", () => {
  for (const meta of [{}, full]) {
    const old = {kind:"normal" as const, hp:6, maxHp:12, hpLag:9, shield:2, shieldMax:5};
    const support = {...old, kind:"support" as const};
    const heavy = {kind:"heavy" as const, hp:28, maxHp:112, overclock:2}; // 42 + 2×35
    const offline = {kind:"support" as const, hp:0, maxHp:12, paralyzed:true};
    const gun = {kind:"weapon" as const, hp:16, maxHp:48};
    const cells = [old, support, heavy, offline, gun];
    for (const wave of [0, 5, 10, 15, 20, 30]) {
      const c = Math.min(3, wave/5), bonus = bodyDefense(wave, meta);
      const hp = 12 * (1 + c) + bonus.hp, armor = 112 + 40 * c + bonus.hp;
      for (let repeat = 0; repeat < 3; repeat++) syncBodyDefense(cells, bonus, wave);
      expect(old).toMatchObject({maxHp:hp, hp:hp/2, hpLag:hp*.75});
      expect(old.shield).toBeCloseTo((5 + bonus.shield) * .4);
      expect(support).toMatchObject({maxHp:hp, hp:hp/2});
      expect(heavy).toMatchObject({maxHp:armor, hp:armor/4});
      expect(offline).toMatchObject({hp:0, maxHp:hp, paralyzed:true});
      expect(gun.maxHp).toBe(48 + bonus.hp);
    }
  }
  const boosted = {kind:"normal" as const, hp:60, maxHp:120};
  syncBodyDefense([boosted], bodyDefense(20, {}), 20);
  expect(boosted).toMatchObject({hp:60, maxHp:120});
});

it("祭坛学者、经验分析和经验结算共享五层上限，超限旧档也只生效 75%", () => {
  function offered(rank: number) {
    return levels(80).some(i => {
      const rolls = [0,i/81];
      return altarPerk({scholar:rank}, false, 0, 0, () => rolls.shift()!) === "scholar";
    });
  }
  expect(offered(4)).toBe(true);
  expect(offered(5)).toBe(false);
  expect(levels(6).map(scholarPercent)).toEqual([0,15,30,45,60,75,75]);
  const {cards, segs} = sampleBonuses(3);
  const run = {segs, perks:{scholar:4}, gold:0, goldEarned:0};
  expect(applyReward(run,cards.get("scholar")!)).toBe(false);
  expect(applyReward(run,sampleBonuses(3, run.perks).cards.get("scholar")!)).toBe(true);
  expect(run.perks.scholar).toBe(5);
  const game = Object.assign(Object.create(Game.prototype), {
    run:{perks:run.perks, score:0, level:1, pendingLv:0, xp:0}, save:{meta:()=>4},
    audio:{experience:()=>{}}, hasPact:()=>false, tryGrow:()=>{},
  });
  game.addPerk("scholar");
  expect(run.perks.scholar).toBe(5);
  run.perks.scholar = 9; // 超限旧档
  expect(game.collectGem(10)).toBeCloseTo(21.5);
  expect(game.run).toMatchObject({score:10, level:2, pendingLv:1, xp:1.5});
});

// 不创建渲染器，使用真实大招、伤害和统计路径。强制暴击以稳定复现旧版满血首领被秒杀的问题。
vi.mock("pixi.js", () => ({ Mesh:class {} }));
it("黄金时代按首领最大生命扣血，保留超载与进化，暴击和易伤不能再放大", () => {
  for (const rank of [2, 1, 0]) for (const level of [5, 0]) {
    const boss = {boss:true, hp:10000, maxHp:10000, vulnT:0, shockT:0, affix2:"elite_shield", shieldHp:0};
    const run = {char:"midas", perks:{ultpower:rank}, chips:[], dmgAcc:0, dmgByWeapon:{}, ult:100};
    const noop = () => {};
    const game = Object.assign(Object.create(Game.prototype), {
      run, enemies:[boss], bossHitGate:1, lootRng:()=>0,
      canUseUlt:()=>true, audio:{ult:noop}, report:noop, syncUltButton:noop, playCutin:noop, addShake:noop,
      protocolMods:()=>({critAdd:0}), hasPact:()=>false, impact:noop, hitFeedback:noop, killEnemy:noop, shieldHit:noop,
      maybeEnterBossP2:vi.fn(), talent:(id:TalentId)=>talentValue(id,level),
    });
    for (const vulnerability of [0, 1]) {
      boss.hp = boss.maxHp;
      boss.vulnT = boss.shockT = vulnerability;
      run.dmgAcc = 0;
      run.ult = 100;
      game.tryUlt();
      const expected = 2000 * (1 + rank/2) * (1 + .06 * level);
      expect(boss.hp).toBeCloseTo(10000 - expected);
      expect(run.dmgAcc).toBeCloseTo(expected);
      expect(game.maybeEnterBossP2).toHaveBeenCalledWith(boss);
    }
    // 无尽双词缀护盾按首领生命上限计算本次伤害，先耗盾，准确统计削盾与本体之和。
    const damage = 2000 * (1 + rank/2) * (1 + .06 * level);
    for (const shield of [1200, damage, 6000]) {
      boss.hp = boss.maxHp;
      boss.shieldHp = shield;
      run.dmgAcc = 0;
      run.ult = 100;
      game.tryUlt();
      expect(boss.hp).toBeCloseTo(10000 - Math.max(0, damage - shield));
      expect(boss.shieldHp).toBeCloseTo(Math.max(0, shield - damage));
      expect(run.dmgAcc).toBeCloseTo(damage);
    }
    boss.shieldHp = 0;
    // 同一首领在普通攻击下仍正常结算暴击及两种易伤。
    boss.hp = boss.maxHp;
    const before = boss.hp;
    game.hurtEnemy(boss, 100);
    expect(before - boss.hp).toBeCloseTo(100 * (2 + .06 * level) * 1.5 * 1.3);
  }
});
