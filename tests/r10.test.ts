import { describe, expect, it } from "vitest";
import { ARENA } from "../src/config/movement";
import { DAILY_CHALLENGE, DAILY_POSITIVE, DAILY_RULES, GIZMO } from "../src/config/r10";
import { loadAndMigrate, SAVE_KEY_V3 } from "../src/save/migrate";
import {
  applyDailyRecord,
  capacitorDamage,
  dailyBrief,
  dailyModsOf,
  dailyRng,
  defaultDailySave,
  gizmoClearOfAnchors,
  gravityPulls,
  hashDateSeed,
  heatVentHurtsPlayer,
  inspectChipCard,
  inspectWeaponCard,
  parseDailySave,
  pickDailyAffixes,
  placeChapterGizmos,
  runGizmoStress,
  shouldSpeedLines,
  tickCapacitor,
  tickFrostPillar,
  tickGravityAnchor,
  tickHeatVent,
  utc8DateKey,
  createGizmo,
} from "../src/gameplay/r10";
import { mulberry32 } from "../src/gameplay/r8";

class Mem {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe("R10 每日挑战、地形机关与详情速查", () => {
  it("UTC+8 日期、确定性种子与 1 正面 + 1 挑战词条无重复", () => {
    expect(utc8DateKey(Date.UTC(2026, 11, 21, 16, 0, 0))).toBe("2026-12-22");
    expect(utc8DateKey(Date.UTC(2026, 11, 21, 15, 59, 0))).toBe("2026-12-21");
    const a = dailyBrief("2026-12-22");
    const b = dailyBrief("2026-12-22");
    expect(a.seed).toBe(b.seed);
    expect(a.seed).toBe(hashDateSeed("2026-12-22"));
    expect(a.snake).toBe(b.snake);
    expect(a.affixes.map((x) => x.id)).toEqual(b.affixes.map((x) => x.id));
    expect(a.affixes[0].tone).toBe("positive");
    expect(a.affixes[1].tone).toBe("challenge");
    expect(a.affixes[0].id).not.toBe(a.affixes[1].id);
    expect(DAILY_POSITIVE).toHaveLength(4);
    expect(DAILY_CHALLENGE).toHaveLength(4);
    for (let i = 0; i < 80; i++) {
      const pair = pickDailyAffixes(dailyRng(`2026-01-${String((i % 28) + 1).padStart(2, "0")}`));
      expect(pair[0].tone).toBe("positive");
      expect(pair[1].tone).toBe("challenge");
      expect(new Set(pair.map((x) => x.id)).size).toBe(2);
    }
    const seqA = Array.from({ length: 6 }, dailyRng("2026-12-22"));
    const seqB = Array.from({ length: 6 }, dailyRng("2026-12-22"));
    expect(seqA).toEqual(seqB);
    expect(dailyRng("2026-12-22")()).not.toBe(dailyRng("2026-12-23")());
  });

  it("旧档缺 daily 字段时补默认，首通 200 蛇魂每日限领 1 次", () => {
    const storage = new Mem();
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: 40, meta: {}, chars: { neon: true }, char: "neon", sound: true, stats: {}, evos: {} }));
    const data = loadAndMigrate(storage);
    expect(data.souls).toBe(40);
    expect(data.daily.lastDate).toBe("");
    expect(data.daily.bestWave).toBe(0);
    expect(data.daily.bestScore).toBe(0);
    expect(data.daily.totalDays).toBe(0);
    expect(data.daily.history).toEqual([]);
    expect(data.daily.claimedDate).toBe("");
    const parsed = parseDailySave(undefined);
    expect(parsed).toEqual(defaultDailySave());
    const first = applyDailyRecord(defaultDailySave(), "2026-12-22", 8, 1200, 90);
    expect(first.firstClear).toBe(true);
    expect(first.refreshed).toBe(true);
    expect(first.save.claimedDate).toBe("2026-12-22");
    expect(first.save.totalDays).toBe(1);
    const again = applyDailyRecord(first.save, "2026-12-22", 6, 800, 70);
    expect(again.firstClear).toBe(false);
    expect(again.refreshed).toBe(false);
    expect(again.save.bestWave).toBe(8);
    const nextDay = applyDailyRecord(again.save, "2026-12-23", 3, 200, 40);
    expect(nextDay.firstClear).toBe(true);
    expect(nextDay.save.totalDays).toBe(2);
    expect(DAILY_RULES.firstClearSouls).toBe(200);
    expect(DAILY_RULES.heat).toBe(0);
    const mods = dailyModsOf(["coil_surge", "shop_limit"]);
    expect(mods.coilMul).toBeCloseTo(1.35);
    expect(mods.shopBuyLimit).toBe(2);
  });

  it("四章机关触发、冷却、效果状态机与出生点/补给站 360px 净空", () => {
    expect(capacitorDamage(0)).toBe(45);
    expect(capacitorDamage(3)).toBe(63);
    const cap = createGizmo(1, "capacitor", 980, 620);
    expect(tickCapacitor(cap, { dt: 0.2, near: true, coiled: false, chargedByShot: false }).fired).toBe(false);
    expect(tickCapacitor(cap, { dt: 0.1, near: false, coiled: true, chargedByShot: false }).fired).toBe(true);
    expect(cap.cd).toBe(GIZMO.capacitor.cd);
    expect(tickCapacitor(cap, { dt: 0.1, near: true, coiled: true, chargedByShot: true }).fired).toBe(false);
    cap.cd = 0;
    expect(tickCapacitor(cap, { dt: 0.1, near: false, coiled: false, chargedByShot: true }).fired).toBe(true);

    const vent = createGizmo(2, "heatvent", 2620, 620);
    vent.t = 0;
    let sawWarn = false;
    let sawErupt = false;
    for (let i = 0; i < 12 * 60; i++) {
      const st = tickHeatVent(vent, 1 / 60);
      if (st.warn) sawWarn = true;
      if (st.erupt) sawErupt = true;
    }
    expect(sawWarn).toBe(true);
    expect(sawErupt).toBe(true);
    expect(heatVentHurtsPlayer(true, 10)).toBe(false);
    expect(heatVentHurtsPlayer(false, 10)).toBe(true);
    expect(GIZMO.heatvent.cycle).toBe(12);
    expect(GIZMO.heatvent.warn).toBe(1.2);
    expect(GIZMO.heatvent.erupt).toBe(3.5);

    const frost = createGizmo(3, "frostpillar", 1800, 1880);
    expect(tickFrostPillar(frost, 0.1, false).fired).toBe(false);
    expect(tickFrostPillar(frost, 0.1, true).fired).toBe(true);
    expect(frost.cd).toBe(GIZMO.frost.cd);
    expect(tickFrostPillar(frost, 0.1, true).fired).toBe(false);
    expect(GIZMO.frost.radius).toBe(260);
    expect(GIZMO.frost.slow).toBe(0.4);

    const grav = createGizmo(4, "gravityanchor", 980, 1780);
    expect(tickGravityAnchor(grav, 0.1).pulling).toBe(true);
    expect(grav.activeT).toBeGreaterThan(2.8);
    for (let i = 0; i < 40; i++) tickGravityAnchor(grav, 0.1);
    expect(grav.phase === "cool" || grav.cd > 0).toBe(true);
    expect(gravityPulls({ boss: false }, 100)).toBe(true);
    expect(gravityPulls({ boss: true }, 100)).toBe(false);
    expect(GIZMO.gravity.cd).toBe(14);
    expect(GIZMO.gravity.dur).toBe(3);
    expect(GIZMO.gravity.radius).toBe(280);

    for (let ch = 0; ch < 4; ch++) {
      const list = placeChapterGizmos(ch, mulberry32(100 + ch));
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.length).toBeLessThanOrEqual(3);
      for (const g of list) {
        expect(gizmoClearOfAnchors(g.x, g.y)).toBe(true);
        expect(Math.hypot(g.x - ARENA.width / 2, g.y - ARENA.height / 2)).toBeGreaterThanOrEqual(360);
      }
    }
  });

  it("机关加入后 600 帧满载逻辑保持低耗时，详情卡与速度线阈值正确", () => {
    const r = runGizmoStress(600);
    expect(r.frames).toBe(600);
    expect(r.nan).toBe(false);
    expect(r.avgMs).toBeLessThan(4);
    expect(r.gizmos).toBeGreaterThanOrEqual(4);
    const gun = inspectWeaponCard({ id: "blaster", lv: 3, branch3: "blaster_pierce" });
    expect(gun.name).toBe("脉冲枪");
    expect(Number(gun.dps)).toBeGreaterThan(10);
    expect(gun.range).toBe("360");
    expect(gun.school).toBe("动能");
    expect(gun.lv3).toContain("穿甲脉冲");
    expect(gun.active).toContain("穿甲脉冲");
    expect(inspectChipCard("coil_cd").name).toBe("高速绞杀芯片");
    expect(shouldSpeedLines(4, 10, 9)).toBe(true);
    expect(shouldSpeedLines(2, 25, 24)).toBe(true);
    expect(shouldSpeedLines(2, 50, 49)).toBe(true);
    expect(shouldSpeedLines(1, 12, 11)).toBe(false);
  });
});
