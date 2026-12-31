import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../src/config/achievements";
import { PERF_CAPS, PORTRAIT_BY_SNAKE, V5_KEYS } from "../src/config/r5";
import { bumpAchievement, claimAchievement, claimAllAchievements, defaultAchievements, parseAchievements } from "../src/gameplay/achievements";
import { ParticlePool, mergeFloats } from "../src/gameplay/particles";
import { loadSettings, parseSettings, persistSettings } from "../src/gameplay/settings";
import { endlessBossMode, endlessShopPrice, overflowCompensation } from "../src/gameplay/r5";
import { REQUIRED_HANDDRAWN } from "../src/assets/LayeredSpriteRegistry";

describe("R5 成就、设置、粒子池与 V5 资源键", () => {
  it("16 项成就可推进且领奖幂等", () => {
    expect(ACHIEVEMENTS).toHaveLength(16);
    const map = defaultAchievements();
    bumpAchievement(map, "ram_master", 30);
    expect(map.ram_master.unlocked).toBe(true);
    const first = claimAchievement(map, "ram_master");
    expect(first).toEqual({souls: 100, evo: 1});
    expect(claimAchievement(map, "ram_master")).toBeNull();
    bumpAchievement(map, "first_win", 1);
    const all = claimAllAchievements(map);
    expect(all.ids).toContain("first_win");
    expect(all).toMatchObject({souls: 80, evo: 1});
    expect(claimAllAchievements(map).souls).toBe(0);
  });

  it("缺字段成就档可解析，设置有安全默认值", () => {
    const parsed = parseAchievements({ first_win: { progress: 1, unlocked: true, claimed: true } });
    expect(parsed.first_win.claimed).toBe(true);
    expect(parsed.tycoon.progress).toBe(0);
    expect(parseSettings({ volume: 2, shake: "nope" }).volume).toBe(1);
    expect(parseSettings({}).hitstop).toBe(true);
  });

  it("默认开启描边和武器半透明，旧版只迁移一次，保留音量和之后的独立选择", () => {
    const on = { enemyOutline: true, translucentWeapons: true };
    expect(parseSettings({})).toMatchObject(on);
    expect(parseSettings({ enemyOutline: "yes", translucentWeapons: 1 })).toMatchObject(on);
    let raw: string | null = null;
    const storage = { getItem: () => raw, setItem: (_key:string, value:string) => { raw = value; } };
    expect(loadSettings(storage)).toMatchObject(on);
    raw = JSON.stringify({volume: .3, touchAutoAttack:false, enemyOutline:false, translucentWeapons:false});
    const updated = loadSettings(storage);
    expect(updated).toMatchObject({...on, volume:.3, touchAutoAttack:false});
    persistSettings({...updated, enemyOutline:false}, storage);
    expect(loadSettings(storage)).toEqual({...updated, enemyOutline:false});
    persistSettings({...updated, translucentWeapons:false}, storage);
    expect(loadSettings(storage)).toEqual({...updated, translucentWeapons:false});
  });

  it("新旧手机设置采用受击特效，保留飘字偏好和独立的伤害数字开关", () => {
    let raw: string | null = null;
    const storage = { getItem: () => raw, setItem: (_key:string, value:string) => { raw=value; } };
    expect(loadSettings(storage, "fx").hitFeedback).toBe("fx");
    expect(loadSettings(storage).hitFeedback).toBe("numbers");
    raw = JSON.stringify({visibilityVersion:1, dmgNumbers:false});
    const mobile = loadSettings(storage, "fx");
    expect(mobile).toMatchObject({hitFeedback:"fx", dmgNumbers:false});
    persistSettings({...mobile,hitFeedback:"numbers"}, storage);
    expect(loadSettings(storage,"fx")).toMatchObject({hitFeedback:"numbers", dmgNumbers:false});
    expect(parseSettings({hitFeedback:"bad"},"fx").hitFeedback).toBe("fx");
  });

  it("旧设置默认开启手机自动攻击，明确关闭后保留手动选择", () => {
    expect(parseSettings({}).touchAutoAttack).toBe(true);
    expect(parseSettings({ touchAutoAttack: "bad" }).touchAutoAttack).toBe(true);
    expect(parseSettings({ touchAutoAttack: false }).touchAutoAttack).toBe(false);
  });

  it("粒子池容量不超过 180，跳字可合批", () => {
    const pool = new ParticlePool(999);
    expect(pool.cap).toBe(PERF_CAPS.particles);
    for (let i = 0; i < 220; i++) pool.spawn(i, 0, 0, 0, 1, 0xffffff, 2);
    expect(pool.length).toBeLessThanOrEqual(180);
    const floats: { x: number; y: number; text: string; t: number; color: string; scale: number }[] = [];
    mergeFloats(floats, 10, 10, 12, "#ffffff", 1);
    mergeFloats(floats, 12, 11, 8, "#ffe27a", 1.3);
    expect(floats).toHaveLength(1);
    expect(floats[0].text).toBe("20");
  });

  it("无尽里程碑、商店叠购与超限折算可计算", () => {
    expect(endlessBossMode(23)).toBeNull();
    expect(endlessBossMode(24)).toBe("dual");
    expect(endlessBossMode(29)).toBe("twin");
    expect(endlessShopPrice("overclock", 0)).toBeLessThan(endlessShopPrice("overclock", 3));
    expect(overflowCompensation(65, 4).hpMul).toBeGreaterThan(1);
    expect(overflowCompensation(65, 4).eliteAdd).toBeGreaterThan(0);
  });

  it("V5 资源键进入手绘必装清单", () => {
    expect(V5_KEYS).toHaveLength(10);
    expect(REQUIRED_HANDDRAWN).toEqual(expect.arrayContaining([...V5_KEYS]));
    expect(PORTRAIT_BY_SNAKE.ember).toBe("portraits/portrait_lava");
    expect(PORTRAIT_BY_SNAKE.volt).toBe("portraits/portrait_thunder");
    expect(PORTRAIT_BY_SNAKE.midas).toBe("portraits/portrait_gold");
  });
});

