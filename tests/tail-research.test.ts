import { describe, it, expect } from "vitest";
import { META, supplySlots } from "../src/config/meta";
import { newTail, TAIL_IDS, TAILS } from "../src/gameplay/tail";
import { equipTail, RESEARCH_COST, RESEARCH_ORDER, researchedTails, researchTail } from "../src/gameplay/tailResearch";
import { defaultSave, migrateV2, parseV3 } from "../src/save/migrate";
import { SaveManager } from "../src/save/SaveManager";

describe("局外近战研发", () => {
  it("初始、旧版通关和仅达成波次的存档都只提供双月尾刃", () => {
    const old = { stats:{ bestWave:20, wins:2 }, souls:600, evos:{ valkyrie:true } };
    for (const d of [defaultSave(), migrateV2(old), parseV3({...old,version:3})]) {
      expect(researchedTails(d)).toEqual(["blade"]);
      expect(researchTail(d, "blade")).toBe(false);
      expect(researchTail(d, "constructor")).toBe(false);
      expect(researchTail(d, "not-a-tail")).toBe(false);
      expect(d.tailResearch).toEqual([]);
      expect(d.equippedTail).toBe("blade");
    }
  });

  it("八种可研发尾武独立检查进度和价格，不必从低级依次购买", () => {
    const paid = RESEARCH_ORDER.slice(1);
    expect(paid.map(id => TAILS[id].wave)).toEqual([5,7,9,10,12,13,15,16]);
    expect(paid.map(id => RESEARCH_COST[id])).toEqual([25,35,45,55,65,75,85,95]);
    for (const id of paid) {
      const d = defaultSave();
      const cost = RESEARCH_COST[id];
      d.stats.bestWave = TAILS[id].wave - 1;
      d.souls = cost;
      expect(researchTail(d,id)).toBe(false);
      expect(d.souls).toBe(cost);
      d.stats.bestWave++;
      d.souls--;
      expect(researchTail(d,id)).toBe(false);
      expect(d.souls).toBe(cost - 1);
      d.souls = cost*2;
      expect(researchTail(d,id)).toBe(true);
      expect(researchTail(d,id)).toBe(false);
      expect(d.souls).toBe(cost);
      expect(researchedTails(parseV3(d))).toEqual(["blade",id]);
    }
  });

  it("清理畸形、重复、未满条件的研发记录。研发不向已出发的远征添加新型号", () => {
    const d = parseV3({version:3, stats:{ bestWave:9 }, souls:50,
      tailResearch:["hook","saber","saber","blade","aegis",false,"constructor"]});
    expect(d.tailResearch).toEqual(["saber","hook"]);
    const old = newTail(researchedTails(d));
    expect(researchTail(d,"lance")).toBe(true);
    expect(newTail(researchedTails(d), old).unlocked).toEqual(old.unlocked);
    expect(d.equippedTail).toBe("blade");
    expect(equipTail(d,"lance")).toBe(true);
    expect(newTail(researchedTails(d),{id:d.equippedTail})).toMatchObject({id:"lance",unlocked:["lance"],power:0});
    expect(newTail(researchedTails(d),old)).toEqual(old);
    expect(researchedTails(parseV3({...d,tailResearch:"saber"}))).toEqual(["blade"]);
  });

  it("只有已研发尾武可以装配，非法装配回到双月尾刃；旧局收敛到当时装备并保留强化", () => {
    const d = parseV3({version:3, stats:{bestWave:9}, tailResearch:["saber","hook","aegis"],equippedTail:"hook"});
    for (const key of ["hook","lance","aegis","constructor", "bad"]) expect(equipTail(d,key)).toBe(false);
    expect(d.equippedTail).toBe("hook");
    expect(equipTail(d,"blade")).toBe(true);
    for (const equippedTail of [null, "aegis", "lance", "__proto__", ["saber"]]) {
      expect(parseV3({...d,equippedTail}).equippedTail).toBe("blade");
    }
    expect(newTail(researchedTails(d),{id:"saber",unlocked:["blade","hook","saber"],power:2,wave:1}))
      .toMatchObject({id:"saber",unlocked:["saber"],power:2,wave:1});
    expect(newTail(researchedTails(d),{id:"saber",unlocked:["blade","hook"]}).id).toBe("blade");
  });

  it("无法保存时研发不扣费，装配保持原样", () => {
    const save = new SaveManager(null);
    save.data.souls=100;
    save.data.stats.bestWave=16;
    expect(save.changeTail("researchTail","hammer")).toBe("unsaved");
    expect(save.data.souls).toBe(100);
    expect(save.changeTail("equipTail","hammer")).toBe("invalid");
    save.data.tailResearch=["hammer"];
    expect(save.changeTail("equipTail","hammer")).toBe("unsaved");
    expect(save.data.equippedTail).toBe("blade");
  });

  it("武器资料、蛇魂和补给扩容一起落盘，新游戏一起重置", () => {
    const data = new Map<string,string>();
    const storage = {
      getItem: (k:string) => data.get(k) ?? null,
      setItem: (k:string,v:string) => {data.set(k,v);},
      removeItem: (k:string) => {data.delete(k);},
    } as Storage;
    const save = new SaveManager(storage);
    save.data.souls = 555;
    save.data.stats.bestWave = 20;
    save.data.meta.supply = 2;
    for (const id of TAIL_IDS) researchTail(save.data,id);
    expect(save.changeTail("equipTail","aegis")).toBe("saved");
    const next = new SaveManager(storage);
    expect(next.data.souls).toBe(75);
    expect(next.data.equippedTail).toBe("aegis");
    expect(researchedTails(next.data)).toEqual(RESEARCH_ORDER);
    expect(supplySlots(next.meta("supply"))).toBe(5);
    expect(next.resetProgress()).toBe(true);
    const fresh = new SaveManager(storage);
    expect(fresh.hasProgress).toBe(false);
    expect(fresh.data.equippedTail).toBe("blade");
    expect(researchedTails(fresh.data)).toEqual(["blade"]);
    expect(supplySlots(fresh.meta("supply"))).toBe(3);
  });

  it("补给扩容消耗 50 和 100 蛇魂，卡位限制在 3 到 5 之间", () => {
    const node = META.find(m => m.id === "supply")!;
    expect(node.group).toBe("tactics");
    expect([node.max, node.cost(0), node.cost(1)]).toEqual([2,50,100]);
    expect([0,1,2,3,-1,Infinity,NaN,1.5].map(supplySlots)).toEqual([3,4,5,5,3,3,3,4]);
    expect(parseV3({version:3, meta:{supply:99}}).meta.supply).toBe(2);
  });
});
