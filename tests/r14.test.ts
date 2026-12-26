import { describe, expect, it } from "vitest";
import { SAVE_KEY_V3, defaultSave, loadAndMigrate, parseV3 } from "../src/save/migrate";
import { SaveManager } from "../src/save/SaveManager";
import {
  autoPauseOnHide,
  battleReportHasEmoji,
  battleReportHasKeyFields,
  consumeBossP2Cue,
  createActionGate,
  createFirstToastFlags,
  createToastQueue,
  enqueueCombatToast,
  formatBattleReport,
  protocolBriefOf,
  releaseGate,
  resumeFromPause,
  stayPausedOnShow,
  takeFirstToast,
  tickCombatToast,
  tryAcquireGate,
} from "../src/gameplay/r14";
import { R14_TOAST } from "../src/config/r14";

class Mem {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe("R14 RC2 存档、暂停、防双扣、战报与 Boss 演出", () => {
  it("损坏/畸形存档平滑回退到安全默认档且数值非负", () => {
    const broken = new Mem();
    broken.setItem(SAVE_KEY_V3, "{not-json");
    expect(() => loadAndMigrate(broken)).not.toThrow();
    expect(loadAndMigrate(broken).char).toBe("neon");
    expect(loadAndMigrate(broken).souls).toBe(0);

    const empty = new Mem();
    empty.setItem(SAVE_KEY_V3, "{}");
    const emptySave = loadAndMigrate(empty);
    expect(emptySave.version).toBe(3);
    expect(emptySave.chars.neon).toBe(true);

    const missing = parseV3({ version: 3, souls: 18 });
    expect(missing.souls).toBe(18);
    expect(missing.stats.runs).toBe(0);
    expect(missing.selectedProtocol).toBe("standard");

    const dirty = parseV3({
      version: 3,
      souls: -40,
      heat: -3,
      evoPoints: Number.NaN,
      stats: { runs: -9, wins: Number.NaN, kills: -2, bestDps: Number.POSITIVE_INFINITY },
      selectedProtocol: "rush",
    });
    expect(dirty.souls).toBe(0);
    expect(dirty.heat).toBe(0);
    expect(dirty.evoPoints).toBe(0);
    expect(dirty.stats.runs).toBe(0);
    expect(dirty.stats.wins).toBe(0);
    expect(dirty.stats.kills).toBe(0);
    expect(dirty.stats.bestDps).toBe(0);
    expect(dirty.selectedProtocol).toBe("rush");

    const storage = new Mem();
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: Number.NaN, stats: { runs: -1 } }));
    const mgr = new SaveManager(storage as unknown as Storage);
    expect(mgr.data.souls).toBe(0);
    expect(mgr.data.stats.runs).toBe(0);
    expect(defaultSave().char).toBe("neon");
  });

  it("切后台自动暂停，切回保持暂停，清空输入后需手动继续", () => {
    const live = { state: "play", overlayOpen: false, pausedByHide: false };
    const paused = autoPauseOnHide(live);
    expect(paused.state).toBe("pause");
    expect(paused.pausedByHide).toBe(true);

    const modal = autoPauseOnHide({ state: "ui", overlayOpen: true, pausedByHide: false });
    expect(modal.state).toBe("ui");
    const already = autoPauseOnHide({ state: "pause", overlayOpen: true, pausedByHide: false });
    expect(already.state).toBe("pause");

    const back = stayPausedOnShow(paused);
    expect(back.state).toBe("pause");
    expect(back.pausedByHide).toBe(true);

    const resumed = resumeFromPause(back);
    expect(resumed.state).toBe("play");
    expect(resumed.pausedByHide).toBe(false);
  });

  it("商店购买与三选一在 50ms 内连点不会双扣或双选", () => {
    const gate = createActionGate();
    let gold = 80;
    const buy = (now: number) => {
      if (!tryAcquireGate(gate, now, R14_TOAST.gateMs)) return;
      if (gold >= 25) gold -= 25;
      releaseGate(gate);
    };
    buy(1000);
    buy(1020);
    buy(1040);
    expect(gold).toBe(55);
    buy(1100);
    expect(gold).toBe(30);

    const pickGate = createActionGate();
    let picks = 0;
    const pick = (now: number) => {
      if (!tryAcquireGate(pickGate, now, R14_TOAST.gateMs)) return;
      picks += 1;
      releaseGate(pickGate);
    };
    pick(2000);
    pick(2010);
    pick(2049);
    expect(picks).toBe(1);
    pick(2100);
    expect(picks).toBe(2);
  });

  it("战报纯文本含全部关键字段且零 Emoji，协议摘要与首次捷报各一次", () => {
    const text = formatBattleReport({
      mode: "daily",
      seed: "2026-12-22",
      snake: "frost",
      protocol: "rush",
      heat: 2,
      wave: 7,
      score: 1280,
      rank: "A",
      dmgByWeapon: { frost: 50, ram: 30, blade: 20 },
      maxCombo: 16,
      graze: 4,
      bounty: 1,
    });
    expect(battleReportHasEmoji(text)).toBe(false);
    expect(battleReportHasKeyFields(text)).toBe(true);
    expect(text).toContain("模式 每日+2026-12-22");
    expect(text).toContain("机甲蛇 极寒刃影");
    expect(text).toContain("核心协议 突袭");
    expect(text).toContain("Heat 2");
    expect(text).toContain("波次 7");
    expect(text).toContain("评级 A");
    expect(text).toContain("Top 3 武器占比");
    expect(text).toContain("最高连击 16");
    expect(text).toContain("擦弹 4");
    expect(text).toContain("赏金 1");
    expect(text.includes("😀")).toBe(false);

    expect(protocolBriefOf("rush")).toBe("撞击伤+60% 加速能量回复+15% · 射速-10%");
    const flags = createFirstToastFlags();
    const first = takeFirstToast(flags, "ram");
    expect(first.show).toBe(true);
    expect(first.text).toBe("冲刺撞击！撞击无视护盾");
    expect(takeFirstToast(first.flags, "ram").show).toBe(false);
    expect(takeFirstToast(first.flags, "graze").show).toBe(true);
  });

  it("Boss Phase 2 提示只触发一次，预警先播，结束后恢复操作提示", () => {
    const first = consumeBossP2Cue(false);
    expect(first.fire).toBe(true);
    expect(first.next).toBe(true);
    const second = consumeBossP2Cue(first.next);
    expect(second.fire).toBe(false);

    let q = createToastQueue();
    q = enqueueCombatToast(q, "ram", "冲刺撞击！撞击无视护盾");
    q = enqueueCombatToast(q, "bossWarn", "WARNING · 巨像甲虫");
    expect(q.current?.text).toBe("WARNING · 巨像甲虫");
    q = tickCombatToast(q, R14_TOAST.warnSec + 0.01);
    expect(q.current?.text).toBe("冲刺撞击！撞击无视护盾");
    q = tickCombatToast(q, R14_TOAST.firstSec + 0.01);
    expect(q.current).toBeNull();
  });
});
