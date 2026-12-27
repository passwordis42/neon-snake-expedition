import { describe, expect, it } from "vitest";
import { researchWeapon } from "../src/gameplay/arsenal";
import { CHIP_IDS } from "../src/config/chips";
import type { Run } from "../src/engine/Game";
import { defaultSave } from "../src/save/migrate";
import { loadKit, signatureGoal } from "../src/gameplay/hangar";
import { chooseDrop, chipPower, confirmChipGrades, equipChip, pendingChips, utilityDamageMul } from "../src/gameplay/chipKit";
import { recordDamage, damageSummary } from "../src/gameplay/damageReport";

describe("战报与永久成长", () => {
  it("普通命中、部件和溢出互不重复，武器贡献之和等于有效伤害", () => {
    const log = {dmgAcc:0, dmgByWeapon:{}};
    recordDamage(log, 1, 100, "blaster");
    recordDamage(log, 50, 75, "blaster", true);
    recordDamage(log, 0, 999, "laser");
    recordDamage(log, 50, 0, "laser");
    expect(log).toEqual({dmgAcc:51, dmgByWeapon:{blaster:51}, partDamage:50, overkill:124});
    expect(damageSummary(log)).toBe("有效伤害 51（本体 1 + 部件 50） · 溢出 124");
  });
  it("收齐图鉴后，唯一可成长的芯片装上仍可掉落，地上已有时不重复", () => {
    const r = {chips:["blast_core"], chipBag:Object.fromEntries(CHIP_IDS.map(id=>[id,id==="blast_core"?0:3])),segs:[]} as Pick<Run,"chips"|"chipBag"|"segs">;
    for (let i=0;i<1000;i++) {
      const drop=chooseDrop(r,[],true,()=>i/1000);
      expect(drop.id).toBe("blast_core");
      expect(drop.grade).toBeGreaterThan(0);
    }
    expect(chooseDrop(r,[],true,()=>.99).grade).toBe(1);
    expect(chooseDrop(r,["blast_core"],true,()=>0).id).not.toBe("blast_core");
  });
  it("续局不跳过补给站升品确认，卸下时清理旧品质", () => {
    const d=defaultSave();
    d.meta.bag=1; d.meta.sockets=1; d.chipLoadout=["blast_core","ram_breaker"];
    d.chipVault={blast_core:2,ram_breaker:3};
    const run={chips:[...d.chipLoadout],chipBag:{blast_core:0,ram_breaker:1},bagUnlocked:true,segs:[{}]} as Run;
    loadKit(d,run);
    expect(pendingChips(run)).toEqual(d.chipLoadout);
    expect(chipPower(run,"blast_core")).toBe(1);
    expect(utilityDamageMul(run)).toBe(1.03);
    loadKit(d,run);
    expect(chipPower(run,"blast_core")).toBe(1);
    equipChip(run,"ram_breaker",null);
    expect(pendingChips(run)).toEqual(["blast_core"]);
    equipChip(run,"ram_breaker",null);
    expect(utilityDamageMul(run)).toBe(1.1);
    confirmChipGrades(run);
    loadKit(d,run);
    expect(chipPower(run,"blast_core")).toBe(3);
    expect(pendingChips(run)).toEqual([]);
  });
  it("角色材料按已研发武器计数，达标未购买时引导前往武器研发", () => {
    const d=defaultSave();
    expect(signatureGoal(d,"dragon")).toBe("材料 1/3 · 通过第 7 波，累计击杀 250 只");
    d.stats.bestWave=7;d.stats.kills=250;d.weaponPoints=1;
    expect(signatureGoal(d,"dragon")).toContain("材料 1/3 · 前往武器研发");
    expect(researchWeapon(d,"flamer")).toBe(true);
    expect(signatureGoal(d,"dragon")).toContain("击败第 2 章首领");
    d.stats.bestWave=10;d.weaponPoints=1;
    expect(signatureGoal(d,"dragon")).toContain("材料 2/3 · 前往武器研发");
    expect(researchWeapon(d,"missile")).toBe(true);
    expect(signatureGoal(d,"dragon")).toContain("材料 3/3");
  });
});
