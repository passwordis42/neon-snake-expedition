import { describe, expect, it } from "vitest";
import { ENEMY } from "../src/config/enemies";
import { EVENT_RULES } from "../src/config/r4";
import { BOUNTY } from "../src/config/r11";
import { DRAFT, THREAT } from "../src/config/threat";
import { SNAKES } from "../src/config/snakes";
import { simulateCampaign } from "../src/gameplay/balance";
import { clearReward, coinDropChance, cratePace, creditCoin, saleRefund, startingGold } from "../src/gameplay/economy";
import { shopWeaponPrice } from "../src/gameplay/r15";
import { SUPPORT } from "../src/gameplay/support";

describe("关卡经济", () => {
  it("定时投放与精英掉箱机会减半，保留主线中段节奏，异界和无尽精英使用常规概率", () => {
    expect(THREAT.timedCrateChance).toBe(.5);
    const normal = { first: 6, gap: [20, 28], elite: .125 };
    const transition = { first: 8, gap: [26, 36], elite: .105 };
    const middle = { first: 10, gap: [32, 44], elite: .085 };
    for (let w = 1; w <= 40; w++) {
      expect(cratePace(w - 1)).toEqual(w < 6 || w > 15 ? normal : w === 6 || w === 15 ? transition : middle);
      expect(cratePace(w - 1, true)).toEqual(normal);
    }
  });

  it("新号首波保底能买修复无人机，前两波常规预期各约一件，中后期不因怪量激增而失衡", () => {
    const initial = startingGold(0, 0);
    expect(initial + clearReward(0, false, false)).toBe(SUPPORT.medic.price);
    const waves = simulateCampaign();
    const first = initial + waves[0].gold;
    const second = waves[1].gold;
    const price1 = shopWeaponPrice(1, 0, false);
    const price2 = shopWeaponPrice(2, 0, false);
    expect(first).toBeGreaterThanOrEqual(price1);
    expect(first).toBeLessThan(price1 + 8);
    expect(second).toBeGreaterThanOrEqual(0.9 * price2);
    expect(first + second).toBeLessThan(price1 + price2 + 8);
    for (const w of waves) expect(w.gold).toBeLessThan(1.5 * shopWeaponPrice(w.wave, 0, false));
  });

  it("高风险路线只翻倍通关奖金，精英提高掉率，怪群变密时单怪掉率下降", () => {
    expect(clearReward(1, false, true)).toBe(clearReward(1, false, false) * 2);
    expect(clearReward(4, true, false)).toBe(clearReward(4, false, false) + 6);
    const base = ENEMY.grunt.gold;
    expect(coinDropChance(base, 0, false)).toBeCloseTo(0.18);
    expect(coinDropChance(base, 3, true)).toBeGreaterThan(coinDropChance(base, 3, false));
    expect(coinDropChance(base, 17, false)).toBeLessThan(coinDropChance(base, 3, false));
    expect(startingGold(5, SNAKES.midas.startGold)).toBe(25);
  });

  it("成长与连击的小数收益跨拾取累计，且高加成不会被截断", () => {
    let carry = 0;
    let gold = 0;
    for (let i = 0; i < 10; i++) {
      const coin = creditCoin(1, 0.1, carry);
      gold += coin.add;
      carry = coin.carry;
    }
    expect(gold).toBe(11);
    expect(creditCoin(1.15, 2.5, carry).add).toBe(4);
  });

  it("事件和回收保留收益，无法靠单次事件买多件或用折扣试装反复套利", () => {
    const cheapest = Math.round(shopWeaponPrice(1, 0, true) * 0.7);
    expect(cheapest).toBe(18);
    expect(saleRefund(1)).toBe(9);
    expect(saleRefund(5)).toBeGreaterThan(saleRefund(1));
    for (const amount of [EVENT_RULES.bountyGold, EVENT_RULES.dropGold, EVENT_RULES.empGold,
      saleRefund(10), DRAFT.skipGold, BOUNTY.goldMax, saleRefund(5)]) {
      expect(amount).toBeGreaterThan(0);
      expect(amount).toBeLessThan(cheapest);
    }
  });
});
