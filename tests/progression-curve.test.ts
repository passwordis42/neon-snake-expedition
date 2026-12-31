import { describe, expect, it } from "vitest";
import { waveSoulBase, SOUL_REWARD_MULTIPLIER } from "../src/config/souls";
import { xpToLevel, threatDmg, threatHp } from "../src/config/threat";
import { scaleHp, scaleDmg, ENEMY } from "../src/config/enemies";
import { META } from "../src/config/meta";
import { CAMPAIGN } from "../src/config/campaign";

describe("成长曲线的边界与累计成本", () => {
  it("旧断点没有变贵，8 级前与 58 级后保持原价，每级增量 2 到 5", () => {
    for (let lv=1;lv<=200;lv++) {
      const old = Math.round(16 + 3.6 * lv);
      const price = xpToLevel(lv);
      expect(price).toBeLessThanOrEqual(old);
      if (lv<=8 || lv>=58) expect(price).toBe(old);
      const step = xpToLevel(lv+1) - price;
      expect(step).toBeGreaterThanOrEqual(2);
      expect(step).toBeLessThanOrEqual(5);
    }
    expect([1,10,20,28,40,58].map(xpToLevel)).toEqual([20,51,79,102,151,225]);
  });
  it("同种敌人主线不倒挂，进新章不再突然增加三成血量或超过 11% 伤害", () => {
    const hp = (w:number) => ENEMY.grunt.hp * scaleHp(w) * threatHp(w);
    const damage = (w:number) => ENEMY.grunt.dmg * scaleDmg(w) * threatDmg(w);
    for (let w=1;w<CAMPAIGN;w++) {
      expect(hp(w)).toBeGreaterThan(hp(w-1));
      expect(damage(w)).toBeGreaterThan(damage(w-1));
      if (w%5===0) {
        expect(hp(w)/hp(w-1)).toBeLessThan(1.3);
        expect(damage(w)/damage(w-1)).toBeLessThan(1.11);
      }
    }
  });
  it("波次收入不混算两种入口，不重复发首章补助", () => {
    const income = (waves:number, endless=0) => SOUL_REWARD_MULTIPLIER * waveSoulBase(waves,endless);
    expect([0,1,4,5,10,15,20].map(w=>income(w))).toEqual([0,12,48,60,110,160,210]);
    for (let n=1;n<=100;n++) {
      expect(income(n,n)).toBe(8*n);
      expect(income(20+n,n)).toBe(210+8*n);
    }
    const nodes = META.filter(m=>!["bag","sockets"].includes(m.id));
    const cost = nodes.flatMap(m=>Array.from({length:m.max},(_,lv)=>m.cost(lv)));
    expect(nodes.length).toBe(45);
    expect(cost.reduce((a,b)=>a+b,0)).toBe(12297);
  });
});
