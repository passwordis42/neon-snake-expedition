import { describe, expect, it } from "vitest";
import { SNAKES } from "../src/config/snakes";
import { CHIP_RULES } from "../src/config/chips";
import { openingCore } from "../src/gameplay/segmentShields";
import { cardOdds, chipOdds, highChance } from "../src/gameplay/rewardOdds";
import { rollGun } from "../src/gameplay/armament";
import { rollGrade } from "../src/gameplay/chipKit";
import { rollWeaponCrate } from "../src/engine/weaponCrate";
import { beginHeadChipWave, tickHeadChips } from "../src/gameplay/headChips";
import { repairTick } from "../src/gameplay/support";
import { cruiseBonus, recoveryFloor, regenerate, repairMultiplier, salvageShield } from "../src/gameplay/survival";
import { rollRewards } from "../src/gameplay/rewards";

describe("战术补给与核心容量",()=>{
  it("五种机体出击时均为 30 生命、10 蓝盾和 10 护甲",()=>{
    expect(Object.values(SNAKES).map(s=>{
      const h=openingCore(s.hp);
      return [h.hp,h.shield,h.armor];
    })).toEqual(Array(5).fill([30,10,10]));
  });

  it("巡航四档小步加速，灵敏与巡航共用上限，满后退出",()=>{
    const perks={agile:3,cruise:6};
    expect(cruiseBonus(perks)).toBe(15);
    expect(cruiseBonus({agile:4,cruise:15})).toBe(15);
    const effects=new Set<number>();
    for(const r of [0,.8,.98,.999]) for(let j=0;j<100;j++) {
      const rolls=[j/100,r];
      const [first]=rollRewards([],{},0,3,false,()=>rolls.shift()??0);
      if(first.k==="utility" && first.stat==="cruise")effects.add(first.amount);
      expect(rollRewards([],perks,0,3,false,()=>j/100).some(c=>c.stat==="cruise")).toBe(false);
    }
    expect([...effects]).toEqual([2,4,6,8]);
  });

  it("回充与击杀计数独立，满盾不积存，抢救和被动回复不能复活",()=>{
    const h={hp:1,maxHp:50,shield:43,shieldMax:45,shieldDelay:3};
    const run={segs:[h],perks:{salvage:3,nanoflow:35,safety:25},salvageKills:0};
    for(let i=0;i<7;i++)salvageShield(run);
    expect(h.shield).toBe(43);
    salvageShield(run);
    expect(run.salvageKills).toBe(0);
    expect(h).toMatchObject({shield:45,shieldDelay:3});
    for(let i=0;i<8;i++)salvageShield(run);
    expect(run.salvageKills).toBe(0);
    regenerate(h,run.perks,10,false);
    expect(h.hp).toBe(1);
    regenerate(h,run.perks,10,true);
    expect(h.hp).toBe(4.5);
    recoveryFloor(h,run.perks);
    expect(h.hp).toBe(12.5);
    h.hp=35;
    recoveryFloor(h,run.perks);
    expect(h.hp).toBe(35);
    h.hp=0;
    recoveryFloor(h,run.perks);
    regenerate(h,run.perks,50,true);
    expect(h.hp).toBe(0);
  });

  it("扩容跨波与重甲芯片叠加一次，修复增效不突破血量上限",()=>{
    const h={...openingCore(90), kind:"head" as const, invuln:0,hp:1,paralyzed:false};
    const run={segs:[h],perks:{repairYield:50,reservoir:12},energy:100,
      chips:["heavy_shield","auto_nanobot"] as const,nanobotT:0};
    beginHeadChipWave(run);
    beginHeadChipWave(run);
    expect(h.shieldMax).toBe(10+12+CHIP_RULES.shieldBase);
    expect(tickHeadChips(run,.02)).toBe(CHIP_RULES.nanobotHeal*1.5);
    const unit={cd:0,supportLevel:1};
    const before = h.hp;
    repairTick([h],unit,.02,repairMultiplier(run.perks));
    expect(h.hp-before).toBe(4.5);
    h.hp=h.maxHp-1;
    repairTick([h],unit,2,repairMultiplier(run.perks));
    expect(h.hp).toBe(h.maxHp);
  });
});

describe("按章抽取稀有度",()=>{
  it("首领与普通芯片按所在章节独立定级，和武器幸运无关",()=>{
    for(const boss of [true,false]) for(const wave of [0,4,5,9,10,14,15,19,24]) {
      const a=[0,0,0,0];
      for(let i=0;i<1000;i++)a[rollGrade(boss,(i+.5)/1000,wave)]++;
      const p=chipOdds(boss,wave);
      expect(a.map(n=>n/10)).toEqual(p);
      expect(highChance(p)).toBe((boss?[10,18,26,37]:[3,5,8,11])[Math.min(3,Math.floor(wave/5))]);
    }
  });
  it("满级幸运在武器箱和货架随机定级时各章都额外给 30 个百分点",()=>{
    for (const [chapter,expected] of [34,37,41,46].entries()){
      const wave=chapter*5;
      const r={segs:[{id:1,weaponId:"blaster" as const,weaponLv:1}],perks:{},wave};
      let crates=0,shop=0;
      for (let i=0;i<100;i++){
        const rng=()=>(i+.5)/100;
        const card=rollWeaponCrate(r,false,5,rng);
        if(card.k==="wup" && card.tier>=2) crates++;
        if((rollGun("blaster",[],5,0,rng,undefined,undefined,wave).grade??0)>=2) shop++;
      }
      expect([crates,shop]).toEqual([expected,expected]);
    }
  });
  it("同型异品质货架不放大史诗及以上总概率，武器箱同品质冲突不重抽",()=>{
    for(const wave of [0,5,10,15]) for(const grade of [0,1,2,3] as const){
      let count=0;
      for(let j=0;j<100;j++){
        const card=rollGun("blaster",[],0,0,()=>(j+.5)/100,{kind:"weapon",id:"blaster",grade},undefined,wave);
        if((card.grade ?? 0) >= 2)count++;
      }
      expect(count).toBe(highChance(cardOdds(0,false,0,wave)));
      const r={segs:[{id:1,weaponId:"blaster" as const,weaponLv:1}],perks:{},wave};
      expect(rollWeaponCrate(r,false,0,()=>.999,grade)).toMatchObject({k:"wup",tier:grade});
    }
  });
});
