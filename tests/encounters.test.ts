import { describe, expect, it } from "vitest";
import { CAMPAIGN, isBossWave } from "../src/config/campaign";
import { ENEMY, enemyPool } from "../src/config/enemies";
import { canSpawnFoe, encounter, isRanged } from "../src/config/encounters";
import { DIRECTOR } from "../src/config/threat";
import { createDirector, deployment, pickSquad, squadSpots } from "../src/gameplay/director";
import { pickEvent } from "../src/gameplay/r4";
import { createBounty } from "../src/gameplay/r11";
import { mulberry32 } from "../src/gameplay/r8";

describe("逐波敌群", () => {
  it("高架城每波只教一个新动作，首领战收回远程随从", () => {
    const routes = Array.from({ length: 5 }, (_, wave) => encounter(wave));
    expect(routes.map(r => r.max)).toEqual([6, 8, 10, 12, 4]);
    expect(routes.map(r => r.ranged)).toEqual([0, 0, 1, 1, 0]);
    expect(routes.map(r => Object.keys(r.foes).sort())).toEqual([
      ["grunt"], ["grunt", "runner"], ["grunt", "runner", "shooter"],
      ["grunt", "runner", "shooter", "splitter"], ["grunt", "runner"],
    ]);
  });

  it("战役覆盖全部战斗类型，小队不能越过当波名单，无尽不突破末章上限", () => {
    const seen = new Set<string>();
    const rng = mulberry32(761);
    for (let wave = 0; wave < CAMPAIGN + 20; wave++) {
      const route = encounter(wave);
      const types = enemyPool(wave).map(([type]) => type);
      expect(types.length).toBeLessThanOrEqual(7);
      expect(route.max).toBeLessThanOrEqual(24);
      expect(route.ranged).toBeLessThanOrEqual(3);
      if (isBossWave(wave)) expect(types.some(isRanged)).toBe(false);
      for (const type of types) {
        expect(ENEMY[type]).toBeDefined();
        if (wave < CAMPAIGN) seen.add(type);
      }
      let last = "";
      for (let n = 0; n < 20; n++) {
        const squad = pickSquad(wave, last, rng);
        expect(squad.members.every(([type]) => types.includes(type))).toBe(true);
        last = squad.id;
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(ENEMY).filter(t => !["mini", "goldbug"].includes(t)).sort());
  });

  it("散兵、召唤和远程共用限额，死亡即时腾位，不挤占首领本体", () => {
    const enemies = [{ type: "boss", dead: false, boss: true }];
    const spawn = (type: string) => enemies.push({ type, dead: false, boss: false });
    expect(canSpawnFoe(1, "shooter", enemies)).toBe(false);
    spawn("shooter");
    expect(canSpawnFoe(2, "sniperE", enemies)).toBe(false);
    spawn("mortar");
    spawn("sniperE");
    expect(canSpawnFoe(18, "shooter", enemies)).toBe(false);
    enemies[1].dead = true;
    expect(canSpawnFoe(18, "mortar", enemies)).toBe(true);
    spawn("mini");
    expect(canSpawnFoe(4, "mini", enemies)).toBe(true);
    spawn("mini");
    expect(canSpawnFoe(4, "grunt", enemies)).toBe(false);
  });

  it("限额已满时不抽刷怪事件，缺少弹道的关卡不会抽到擦弹合约", () => {
    const last = () => 0.99;
    expect(pickEvent(last, 5, 4)).not.toBe("medic_convoy");
    expect(pickEvent(last, 6, 3)).toBe("medic_convoy");
    expect(pickEvent(last, 6, 2)).not.toBe("medic_convoy");
    for (let i = 0; i < 10; i++) {
      expect(["bounty_hunter", "medic_convoy"]).not.toContain(pickEvent(() => i / 10, 10, 0));
    }
    for (const wave of [1, 2, 3, 5, 6, 7, 10, 13, 17]) expect(createBounty(wave, last).id).not.toBe("graze_dancer");
    expect(createBounty(8, last).id).toBe("graze_dancer");
  });

  it("首波教学不叠加小队，缓和期完全停止投放，队伍留下至少半圈空档", () => {
    const director = createDirector();
    const peaks: number[] = [];
    let relief = 0;
    for (let i = 1; i <= 38 * 4; i++) {
      const t = i / 4;
      const beat = deployment(director, 0, t, 0.25);
      if (beat.squad) peaks.push(t);
      if (t < 6 || Math.abs(t - 14) < 2) expect(beat.rate).toBe(0);
      if (director.beat === "relief") {
        relief += 0.25;
        expect(beat.rate).toBe(0);
      }
    }
    expect(peaks).toEqual([29]);
    expect(relief).toBeGreaterThanOrEqual(DIRECTOR.beats.relief.dur);
    for (const form of ["ring", "pincer", "wedge", "line"] as const) {
      const angles = squadSpots(form, 5, 0, mulberry32(1)).map(p => p.a);
      expect(Math.max(...angles) - Math.min(...angles)).toBeLessThan(Math.PI);
    }
  });
});
