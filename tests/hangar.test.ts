import { describe, expect, it } from "vitest";
import type { Run } from "../src/engine/Game";
import { openSockets, switchChip } from "../src/gameplay/chipKit";
import {
  SIGNATURE, importLegacyChips, loadKit, missingSignature, permanentKit, saveKit, upgradeSupport,
} from "../src/gameplay/hangar";
import { SUPPORT_IDS } from "../src/gameplay/support";
import { defaultSave, parseV3 } from "../src/save/migrate";

describe("永久机库", () => {
  it("旧图鉴保底普通，断点高品质只向上合并，未解锁前只能暂存", () => {
    const d = parseV3({version:3, chipsOwned:{ cryo_core:true, fake_id:true }, chars:{ ember:true }, char:"ember"});
    const r = { chips:["heavy_shield"], chipBag:{ cryo_core:3, heat_core:1 },
      segs:[{ coreCapacity:90, shield:118, shieldMax:120 }] } as unknown as Run;
    expect(d.chipVault).toEqual({cryo_core:0});
    expect(d.char).toBe("ember");
    expect(missingSignature(d, "ember")).toBeNull();
    expect(importLegacyChips(d,r)).toBe(true);
    expect(importLegacyChips(d,r)).toBe(false);
    expect(d.chipVault).toEqual({cryo_core:3, heat_core:1, heavy_shield:0});
    loadKit(d,r);
    expect(r.segs[0].shield).toBe(90);
    expect(openSockets(r)).toBe(0);
    expect(switchChip(r,"heat_core",null)).toBe("invalid");
    expect(r.chips).toEqual([]);
    d.meta.bag = 1;
    const kit = permanentKit(d);
    expect(switchChip(kit,"heat_core",null)).toBe("applied");
    saveKit(d,kit);
    loadKit(parseV3(d), r);
    expect(r.chips).toEqual(["heat_core"]);
    expect(r.chipBag).toEqual(d.chipVault);
  });

  it("校验本地品质、槽位和物资，只装配背包内的有效芯片", () => {
    const d = parseV3({version:3, meta:{bag:1,sockets:1, luck:999,armory:-1},
      chipVault:{heat_core:3,cryo_core:2,blast_core:0,arc_core:4}, chipUnread:["heat_core","blast_core","blast_core"],
      chipLoadout:["unknown","arc_core","heat_core","heat_core","cryo_core","blast_core"],
      supportLevels:{relay:99, medic:-8,constructor:42},scrap:-99});
    expect(d.chipVault).toEqual({heat_core:3,cryo_core:2,blast_core:0});
    expect(d.chipLoadout).toEqual(["heat_core","cryo_core"]);
    expect(d.chipUnread).toEqual(["blast_core"]);
    expect([d.scrap,d.meta.luck,d.meta.armory]).toEqual([0,5,0]);
    expect(d.supportLevels).toEqual({relay:5});
  });

  it("工坊按件扣零件，通过指定波次后才可升级，满级不再扣款", () => {
    const d = defaultSave();
    d.scrap = 30 * SUPPORT_IDS.length;
    expect(upgradeSupport(d,"medic")).toBe(false);
    d.stats.bestWave = 7;
    expect(upgradeSupport(d,"__proto__")).toBe(false);
    for (const id of SUPPORT_IDS) {
      for (let rank = 2; rank <= 5; rank++) {
        expect(upgradeSupport(d,id)).toBe(true);
        expect(d.supportLevels[id]).toBe(rank);
      }
      expect(upgradeSupport(d,id)).toBe(false);
    }
    expect(d.scrap).toBe(0);
    expect(parseV3(d).supportLevels).toEqual(d.supportLevels);
  });

  it("每个非初始机体必须合成自己的超级武器", () => {
    const d = defaultSave();
    d.souls = 1e6;
    d.stats.wins = 20;
    for (const id of Object.keys(SIGNATURE) as (keyof typeof SIGNATURE)[]) {
      expect(missingSignature(d,id)).toBe(SIGNATURE[id]);
      d.evos[SIGNATURE[id]] = true;
      expect(missingSignature(d,id)).toBeNull();
    }
  });
});
