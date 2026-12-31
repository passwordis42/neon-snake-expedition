import { describe, expect, it } from "vitest";
import { waveSoulBase, SOUL_REWARD_MULTIPLIER } from "../src/config/souls";
import { xpToLevel, levelCost, transferXp, threatDmg, threatHp } from "../src/config/threat";
import { scaleHp, scaleDmg, ENEMY } from "../src/config/enemies";
import { META } from "../src/config/meta";
import { headImpact } from "../src/gameplay/survival";
import { globalCardWeight, rollRewards } from "../src/gameplay/rewards";
import { CAMPAIGN } from "../src/config/campaign";

describe("成长曲线的边界与累计成本", () => {
  it("旧断点和无尽维持原进度，主线前 8 级不变，50 级后只按固定步长增长", () => {
    for (let level=1;level<=250;level++) {
      const old = levelCost({level});
      const price = levelCost({level,campaignCurve:true});
      expect(levelCost({level,campaignCurve:true,endless:true})).toBe(old);
      expect(price).toBe(xpToLevel(level));
      if (level<=8) expect(price).toBe(old);
      const step = xpToLevel(level+1)-price;
      expect(step).toBeGreaterThanOrEqual(level>=50 ? 24 : 3);
      expect(step).toBeLessThanOrEqual(25);
      const xp = price * .75;
      expect(transferXp({level, xp, campaignCurve:true}) / old).toBeCloseTo(.75);
      expect(transferXp({level, xp:old/2})).toBe(old/2);
    }
    const sample = [1,10,20,28,40,58];
    expect(sample.map(level=>levelCost({level}))).toEqual([20,51,79,102,151,225]);
    expect(sample.map(xpToLevel)).toEqual([20,53,124,217,416,834]);
  });

  it("单靠每日首波不能买满收割或直接买到六个武器位，后续涨价放缓", () => {
    const cost=(id:string,n:number)=>{
      const node=META.find(m=>m.id===id)!;
      return Array.from({length:n},(_,lv)=>node.cost(lv)).reduce((a,b)=>a+b,0);
    };
    expect(cost("armory",2)).toBe(345);
    expect(cost("armory",3)).toBe(720);
    expect(cost("slots",3)).toBe(360);
    expect(cost("soul",3)).toBe(810);
    expect(cost("slots",3)+cost("soul",3)).toBeGreaterThan(412);
    expect(cost("armory",10)-cost("armory",9)).toBe(515);
    expect(cost("slots",14)-cost("slots",13)).toBe(340);
  });

  it("蛇头轻击护甲仍有收益，重击保留按点减伤", () => {
    const hit = headImpact(9.84,10);
    expect(Math.ceil(40/hit)).toBe(11);
    expect(headImpact(40,10)).toBe(30);
    expect(headImpact(90,15)).toBe(75);
    expect(headImpact(9.84,11)).toBeLessThan(hit);
    for (const raw of [1,4,9.84,13,24,40,48,90]) {
      for(let a=0;a<25;a++){
        expect(headImpact(raw,a)).toBeGreaterThanOrEqual(1);
        expect(headImpact(raw,a+1)).toBeLessThanOrEqual(headImpact(raw,a));
        expect(headImpact(raw+.01,a)).toBeGreaterThanOrEqual(headImpact(raw,a));
      }
    }
  });

  it("全体卡按各自累积值逐步降权，后续波次回升，保留原卡面和旧档、无尽池", () => {
    expect(globalCardWeight("allDamage",16,0)).toBe(1);
    expect(globalCardWeight("allDamage",26,0)).toBeCloseTo(1/6);
    expect(globalCardWeight("allRate",14,0)).toBeCloseTo(1/6);
    expect(globalCardWeight("allRate",14,6)).toBe(1);
    expect(globalCardWeight("allRate",500,19)).toBeGreaterThan(0);
    expect(globalCardWeight("allRate",500,20)).toBe(1);
    const perks={allDamage:100,allRate:80};
    function draw(wave:number, fresh:boolean, pick:number) {
      const rolls=[pick,.999];
      return rollRewards([],perks,0,3,false,()=>rolls.shift()??0,wave,fresh)[0];
    }
    expect(draw(0,true,0)).toMatchObject({stat:"allDamage",amount:22});
    expect(draw(0,true,.01).stat).not.toBe("allDamage");
    expect(draw(0,false,.01).stat).toBe("allDamage");
    expect(draw(20,true,.01).stat).toBe("allDamage");
    expect(perks).toEqual({allDamage:100,allRate:80});
  });

  it("残骸取能只限制新主线的后续抽取，旧断点和无尽仍可补至 8 点", () => {
    const find=(salvage:number,wave:number,curve:boolean)=>{
      for(let i=0;i<100;i++){
        const rolls=[(i+.5)/100,.999];
        const [card]=rollRewards([],{salvage},0,3,false,()=>rolls.shift()??0,wave,curve);
        if(card.stat==="salvage")return card;
      }
    };
    expect(find(4,19,true)).toMatchObject({amount:1});
    expect(find(5,19,true)).toBeUndefined();
    expect(find(5,19,false)).toMatchObject({amount:3});
    expect(find(5,20,true)).toMatchObject({amount:3});
    expect(find(8,20,true)).toBeUndefined();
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
    expect(cost.reduce((a,b)=>a+b,0)).toBe(23323);
  });
});
