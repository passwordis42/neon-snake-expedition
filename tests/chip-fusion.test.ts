import { describe, expect, it } from "vitest";
import { chipMaterials, fuseChips, stackOf, storeChip } from "../src/gameplay/chipFusion";
import { chipPower, utilityDamageMul } from "../src/gameplay/chipKit";
import { importLegacyChips, permanentKit } from "../src/gameplay/hangar";
import { SaveManager } from "../src/save/SaveManager";
import { defaultSave, parseV3 } from "../src/save/migrate";
import type { Run } from "../src/engine/Game";

describe("芯片三合一", () => {
  it("特性扩展拒绝低于史诗的库存，可用两枚史诗材料升至传奇并保留已装配状态", () => {
    const d=parseV3({version:3,meta:{bag:1},chipStacks:{trait_core:[2,3,0,0]},chipLoadout:["trait_core"]});
    expect(d.chipStacks.trait_core).toEqual([0,0,0,0]);
    expect(d.chipLoadout).toEqual([]);
    storeChip(d,"trait_core",1);
    expect(d.chipVault.trait_core).toBeUndefined();
    storeChip(d,"trait_core",2);
    d.chipLoadout=["trait_core"];
    storeChip(d,"ram_shock",2);
    storeChip(d,"cryo_core",2);
    const next = fuseChips(d,"trait_core",2,["ram_shock","cryo_core"])!;
    const saved=parseV3(JSON.parse(JSON.stringify(next)));
    expect(saved.chipLoadout).toEqual(["trait_core"]);
    expect(saved.chipVault).toEqual({trait_core:3});
    expect(saved.chipStacks.trait_core).toEqual([0,0,0,1]);
    expect(chipMaterials(saved,"trait_core")).toEqual([]);
  });

  it("自动攻击只保留合法传奇，重复掉落入库，三合一不能合出或消耗", () => {
    const d=parseV3({version:3,meta:{bag:1},chipVault:{auto_attack:0,ram_shock:0},chipLoadout:["auto_attack"]});
    expect(d.chipVault).toEqual({ram_shock:0});
    expect(d.chipLoadout).toEqual([]);
    storeChip(d,"auto_attack",2);
    expect(d.chipVault.auto_attack).toBeUndefined();
    storeChip(d,"auto_attack",3);
    storeChip(d,"auto_attack",3);
    d.chipLoadout=["auto_attack"];
    const saved=parseV3(JSON.parse(JSON.stringify(d)));
    expect(saved.chipLoadout).toEqual(["auto_attack"]);
    expect(saved.chipsOwned.auto_attack).toBe(true);
    expect(saved.chipStacks.auto_attack).toEqual([0,0,0,2]);
    expect(chipMaterials(saved,"auto_attack")).toEqual([]);
    expect(fuseChips(saved,"ram_shock",0,["auto_attack","auto_attack"])).toBeNull();
    expect(fuseChips(saved,"auto_attack",2,["ram_shock","ram_shock"])).toBeNull();
  });

  it("装配中的主芯片原位升级，三档都只消耗三枚同品质，不改变其他槽位", () => {
    let d = defaultSave();
    d.meta.bag = d.meta.sockets = 1;
    d.chipLoadout = ["blast_core", "ram_volley"];
    storeChip(d,"blast_core",0);
    storeChip(d,"ram_volley",0);
    for (const grade of [0,1,2] as const) {
      storeChip(d,"heat_core",grade);
      storeChip(d,"cryo_core",grade);
      const next = fuseChips(d,"blast_core",grade,["heat_core","cryo_core"])!;
      expect(d.chipVault.blast_core).toBe(grade);
      expect(next.chipLoadout).toEqual(["blast_core","ram_volley"]);
      expect(next.chipVault).toEqual({blast_core:grade+1, ram_volley:0});
      expect(chipPower(permanentKit(next),"blast_core")).toBe(grade+2);
      expect(fuseChips(next,"blast_core",grade,["heat_core","cryo_core"])).toBeNull();
      d = parseV3(JSON.parse(JSON.stringify(next)));
      expect(d.chipVault).toEqual(next.chipVault);
      expect(d.chipsOwned.cryo_core).toBe(true);
      expect(d.chipUnread).toEqual([]);
    }
    for (let i=0; i<2; i++) storeChip(d,"cryo_core",3);
    expect(fuseChips(d,"blast_core",3,["cryo_core","cryo_core"])).toBeNull();
  });

  it("同款副本可作材料，低品质副本不覆盖最高品质，旧库存按一枚继承", () => {
    const d = parseV3({version:3,meta:{bag:1},chipVault:{ram_shock:0,heat_core:3},chipLoadout:["ram_shock"]});
    storeChip(d,"ram_shock",0);
    storeChip(d,"ram_shock",0);
    storeChip(d,"heat_core",0);
    expect(stackOf(d,"ram_shock")).toEqual([3,0,0,0]);
    expect(chipMaterials(d,"ram_shock")).toEqual([
      {id:"ram_shock",count:2,spare:true}, {id:"heat_core",count:1,spare:true},
    ]);
    const same = fuseChips(d,"ram_shock",0,["ram_shock","ram_shock"])!;
    expect(stackOf(same,"ram_shock")).toEqual([0,1,0,0]);
    expect(utilityDamageMul(permanentKit(same))).toBe(1.03);
    const mixed = fuseChips(d,"ram_shock",0,["heat_core","ram_shock"])!;
    expect(stackOf(mixed,"ram_shock")).toEqual([1,1,0,0]);
    expect(stackOf(mixed,"heat_core")).toEqual([0,0,0,1]);
    expect(mixed.chipVault.heat_core).toBe(3);
  });

  it("九枚普通可连续合成三枚优秀再合成一枚史诗，副本合成不改变已装配品质", () => {
    let d = defaultSave();
    d.meta.bag = 1;
    d.chipLoadout = ["arc_core"];
    for (let i=0; i<9; i++) storeChip(d,"arc_core",0);
    for (let i=1; i<=3; i++) {
      d = parseV3(fuseChips(d,"arc_core",0,["arc_core","arc_core"]));
      expect(d.chipVault.arc_core).toBe(1);
      expect(d.chipStacks.arc_core).toEqual([9-i*3,i,0,0]);
    }
    expect(fuseChips(d,"arc_core",0,["arc_core","arc_core"])).toBeNull();
    expect(fuseChips(d,"arc_core",1,["arc_core","arc_core"])?.chipStacks.arc_core).toEqual([0,0,1,0]);
  });

  it("拒绝误吞已装配芯片、错品质、数量不足、未知材料与背包未解锁，不写入原状态", () => {
    const d = parseV3({version:3,meta:{bag:1},chipVault:{blast_core:1,heat_core:1,edge_core:1,arc_core:2},chipLoadout:["edge_core"]});
    const before = JSON.stringify(d);
    expect(fuseChips(d,"blast_core",1,["edge_core","heat_core"])).toBeNull();
    expect(fuseChips(d,"blast_core",1,["arc_core","heat_core"])).toBeNull();
    expect(fuseChips(d,"blast_core",1,["blast_core","heat_core"])).toBeNull();
    expect(fuseChips(d,"blast_core",1,["heat_core","heat_core"])).toBeNull();
    expect(fuseChips(d,"blast_core",1,["heat_core","__proto__" as never])).toBeNull();
    expect(fuseChips(d,"blast_core",1,["heat_core"])).toBeNull();
    expect(fuseChips({...d,meta:{}}, "blast_core",1,["edge_core","heat_core"])).toBeNull();
    expect(JSON.stringify(d)).toBe(before);
  });

  it("耗尽后旧断点不能补回，材料若有次一级副本自动保留，坏数量回退到旧品质", () => {
    const d = parseV3({version:3,meta:{bag:1},chipVault:{blast_core:1,heat_core:1,edge_core:1},
      chipStacks:{blast_core:[-1,0,0,0],heat_core:[1,1,0,0],edge_core:[3.2,0,0,0],fake:[1,1,1,1]}});
    expect(d.chipStacks).toEqual({heat_core:[1,1,0,0]});
    const next = parseV3(fuseChips(d,"blast_core",1,["heat_core","edge_core"]));
    expect(importLegacyChips(next,{chips:[],chipBag:{heat_core:1,edge_core:1}} as unknown as Run)).toBe(false);
    expect(next.chipVault).toEqual({blast_core:2,heat_core:0});
    expect(next.chipStacks.edge_core).toEqual([0,0,0,0]);
    storeChip(next,"edge_core",0);
    expect(next.chipVault.edge_core).toBe(0);
  });

  it("写入失败不消费材料，重试只合成一次", () => {
    let full = true, saved = "";
    const manager = new SaveManager({
      getItem: () => null, setItem: (_:string,s:string) => { if (full) throw Error(); saved=s; }
    } as unknown as Storage);
    const d = manager.data;
    d.meta.bag = 1;
    for (let i=0; i<3; i++) storeChip(d,"arc_core",0);
    const upgrade = () => manager.upgradeChip("arc_core",0,["arc_core","arc_core"]);
    expect(upgrade()).toBe("unsaved");
    expect(stackOf(d,"arc_core")).toEqual([3,0,0,0]);
    full = false;
    expect(upgrade()).toBe("upgraded");
    expect(upgrade()).toBe("invalid");
    expect(parseV3(JSON.parse(saved)).chipVault.arc_core).toBe(1);
  });
});
