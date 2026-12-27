import { describe, expect, it } from "vitest";
import { CHIP_IDS, minChipGrade, type ChipId } from "../src/config/chips";
import type { Run } from "../src/engine/Game";
import { chooseDrop, chipEffect, chipPower, equipChip, restoreKit, rollGrade, socketsAt, utilityDamageMul } from "../src/gameplay/chipKit";
import { dailyModsOf } from "../src/gameplay/r10";
import { mulberry32 } from "../src/gameplay/r8";

function kit(): Run {
  return {
    level: 1, chips: [], chipBag: { blast_core: 3, heavy_shield: 1, cryo_core: 2 },
    chipFinds: ["blast_core", "heavy_shield", "cryo_core"],
    segs: [{kind:"head", coreCapacity: 80, shield: 55, shieldMax: 80}, {kind:"weapon", weaponId:"mine"}],
  } as unknown as Run;
}

describe("机甲芯片背包", () => {
  it("局外扩容逐步开放 1 至 6 槽", () => {
    expect([-1,0,1,2,3,4,5,6,100].map(socketsAt)).toEqual([1,1,2,3,4,5,6,6,6]);
    const r = kit();
    r.level = 100;
    expect(equipChip(r,"blast_core",null)).toBe("applied");
    expect(equipChip(r,"cryo_core",null)).toBe("choose");
    r.socketUpgrades = 1;
    expect(equipChip(r,"cryo_core",null)).toBe("applied");
  });
  it("新拾取芯片不生效，拒绝凭空装配，满槽选择替换，卸下保留品质且恢复护盾上限", () => {
    const r = kit();
    expect(chipPower(r, "blast_core")).toBe(0);
    expect(equipChip(r,"arc_core",null)).toBe("invalid");
    expect(equipChip(r,"__proto__",null)).toBe("invalid");
    expect(equipChip(r,"heavy_shield",null)).toBe("applied");
    expect(utilityDamageMul(r)).toBeCloseTo(1.03);
    expect(r.segs[0].shieldMax).toBe(110);
    expect(equipChip(r,"blast_core",null)).toBe("choose");
    expect(r.chips).toEqual(["heavy_shield"]);
    expect(equipChip(r,"heavy_shield","blast_core")).toBe("applied");
    expect(r.chips).toEqual(["blast_core"]);
    expect(r.chipFinds).toEqual(["cryo_core"]);
    expect(r.segs[0].shieldMax).toBe(80);
    expect(r.segs[0].shield).toBe(80);
    expect(chipPower(r,"blast_core")).toBe(4);
    expect(utilityDamageMul(r)).toBe(1);
    expect(equipChip(r,"blast_core",null)).toBe("applied");
    expect(chipPower(r, "blast_core")).toBe(0);
    expect(r.chipBag?.blast_core).toBe(3);
  });
  it("旧存档超出的已装芯片移回背包，继续游戏不补满护盾", () => {
    const r = kit();
    r.chips = ["heavy_shield", "heavy_shield", "ram_volley", "cryo_core"];
    delete r.chipBag;
    delete r.chipFinds;
    restoreKit(r);
    expect(r.chipBag).toEqual({ heavy_shield:0, ram_volley:0, cryo_core:0 });
    expect(r.chips).toEqual(["heavy_shield"]);
    expect(r.segs[0].shield).toBe(55);
  });
  it("日常词条只提升掉率，各品质的数值和说明都有变化", () => {
    expect(dailyModsOf(["chip_start"]).chipDropMul).toBe(2);
    for (const id of CHIP_IDS) {
      const grades = ([0,1,2,3] as const).filter(grade => grade >= minChipGrade(id));
      expect(new Set(grades.map(grade => chipEffect(id, grade))).size).toBe(grades.length);
    }
    expect([0, 0.07, 0.36, 0.81, 0.99].map(v => rollGrade(true,v,15))).toEqual([3,3,2,1,0]);
    expect([0, 0.07, 0.36, 0.81, 0.99].map(v => rollGrade(false,v,15))).toEqual([3,2,1,0,0]);
  });
  it("仅自然传奇进入自动攻击候选，重复升品、地面待拾取或已装配不会强行给新传奇", () => {
    const r = kit();
    r.chipBag = Object.fromEntries(CHIP_IDS.filter(id=>id!=="auto_attack").map(id=>[id,2]));
    expect(chooseDrop(r,[],true,()=>0.02)).toEqual({id:"ram_volley",grade:3,boss:true});
    expect(chooseDrop(r,[],true,()=>0.019)).toEqual({id:"auto_attack",grade:3,boss:true});
    expect(chooseDrop(r,[],false,()=>0.004)).toEqual({id:"auto_attack",grade:3,boss:false});
    expect(chooseDrop(r,["auto_attack"],true,()=>0).id).not.toBe("auto_attack");
    expect(equipChip(r,"auto_attack",null)).toBe("invalid");
    r.chipBag!.auto_attack=3;
    expect(equipChip(r,"auto_attack",null)).toBe("applied");
    expect(chooseDrop(r,[],true,()=>0).id).not.toBe("auto_attack");
    expect(utilityDamageMul(r)).toBe(1);
    r.manualChipAim=true;
    expect(equipChip(r,"auto_attack",null)).toBe("applied");
    expect(r.manualChipAim).toBeUndefined();
    expect(utilityDamageMul(r)).toBe(1);
  });
  it("自动攻击不提供全局伤害，续玩或与其他传奇功能芯片同装时只计算其他芯片", () => {
    const r = kit();
    r.socketUpgrades=1;
    r.chipBag={auto_attack:3, heavy_shield:3};
    r.chips=["auto_attack","heavy_shield"];
    restoreKit(r);
    expect(chipEffect("auto_attack")).toContain("自动锁定");
    expect(chipEffect("auto_attack")).not.toContain("全局伤害");
    expect(chipEffect("heavy_shield",3)).toContain("全局伤害 +10%");
    expect(utilityDamageMul(r)).toBe(1.1);
    expect(equipChip(r,"auto_attack",null)).toBe("applied");
    expect(utilityDamageMul(r)).toBe(1.1);
  });
  it("优先匹配在用武器，地上未拾取的也不重复，全图鉴后已装配芯片也能升品", () => {
    const r = kit();
    r.chipBag = {};
    expect(chooseDrop(r,[],true,()=>0)).toEqual({ id:"blast_core",grade:3,boss:true });
    const rng = mulberry32(1991);
    const pending: ChipId[] = [];
    for (let i = 0; i < CHIP_IDS.length-1; i++) pending.push(chooseDrop(r,pending,false,rng).id);
    expect(new Set(pending).size).toBe(CHIP_IDS.length-1);
    expect(pending).not.toContain("auto_attack");
    expect(chooseDrop(r,pending,true,()=>0)).toEqual({id:"auto_attack",grade:3,boss:true});
    r.chipBag = Object.fromEntries(CHIP_IDS.map(i => [i,3]));
    r.chipBag!.heat_core = 1;
    r.chipBag!.blast_core = 1;
    r.chips = ["blast_core"];
    expect(chooseDrop(r,[],true,()=>0.99)).toEqual({ id:"heat_core",grade:2,boss:true });
  });
});
