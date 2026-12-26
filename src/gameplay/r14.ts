/** R14：捷报队列、暂停状态机、防双触、战报与 Boss 演出纯函数 */

import { BOSSES } from "../config/campaign";
import { PROTOCOLS, type ProtocolId } from "../config/r12";
import {
  BOSS_P2_HINT,
  FIRST_TOAST_COPY,
  PROTOCOL_BRIEF,
  R14_TOAST,
  SNAKE_ROLE,
  type CombatToastKind,
  type FirstToastKind,
} from "../config/r14";
import { SNAKES, type SnakeId } from "../config/snakes";
import { topWeaponShares, weaponShareName } from "./r12";
import { WEAPONS } from "../config/weapons";

export type FirstToastFlags = Record<FirstToastKind, boolean>;

export interface CombatToast {
  kind: CombatToastKind;
  text: string;
  remain: number;
  duration: number;
}

export interface CombatToastQueue {
  current: CombatToast | null;
  pending: CombatToast[];
}

export interface ActionGate {
  lastAt: number;
  locked: boolean;
}

export interface PauseSnapshot {
  state: string;
  overlayOpen: boolean;
  pausedByHide: boolean;
}

export interface BattleReportInput {
  mode: "normal" | "endless" | "daily";
  seed?: string;
  snake: SnakeId;
  protocol: ProtocolId;
  heat: number;
  wave: number;
  score: number;
  rank: string;
  dmgByWeapon: Record<string, number>;
  damageSummary?: string;
  crateReport?: string;
  maxCombo: number;
  graze: number;
  bounty: number;
}

const EMOJI_RE = /\p{Extended_Pictographic}/u;

export function snakeRoleOf(id: SnakeId): string {
  return SNAKE_ROLE[id] || SNAKE_ROLE.neon;
}

export function protocolBriefOf(id: ProtocolId | string | null | undefined): string {
  if (id === "rush" || id === "firepower" || id === "tactical" || id === "standard") return PROTOCOL_BRIEF[id];
  return PROTOCOL_BRIEF.standard;
}

export function createFirstToastFlags(): FirstToastFlags {
  return Object.fromEntries(Object.keys(FIRST_TOAST_COPY).map((k) => [k, false])) as FirstToastFlags;
}

export function takeFirstToast(flags: FirstToastFlags, kind: FirstToastKind): { show: boolean; flags: FirstToastFlags; text: string } {
  if (flags[kind]) return { show: false, flags, text: FIRST_TOAST_COPY[kind] };
  return { show: true, flags: { ...flags, [kind]: true }, text: FIRST_TOAST_COPY[kind] };
}

export function createToastQueue(): CombatToastQueue {
  return { current: null, pending: [] };
}

export function toastDuration(kind: CombatToastKind): number {
  if (kind === "bossWarn") return R14_TOAST.warnSec;
  if (kind === "bossP2") return R14_TOAST.p2Sec;
  return R14_TOAST.firstSec;
}

function warningToast(kind: CombatToastKind): boolean {
  return kind === "bossWarn" || kind === "bossP2" || kind === "coilBreak";
}

export function enqueueCombatToast(queue: CombatToastQueue, kind: CombatToastKind, text: string): CombatToastQueue {
  const item: CombatToast = { kind, text, remain: toastDuration(kind), duration: toastDuration(kind) };
  if (!queue.current) return { current: item, pending: queue.pending.slice() };
  // 预警必须在攻击发生前展示。被打断的操作说明稍后继续，过期预警不重播。
  if (warningToast(kind)) {
    const interrupted = warningToast(queue.current.kind) ? [] : [queue.current];
    return { current: item, pending: [...interrupted, ...queue.pending] };
  }
  return { current: queue.current, pending: [...queue.pending, item] };
}

export function tickCombatToast(queue: CombatToastQueue, dt: number): CombatToastQueue {
  if (!queue.current) {
    if (!queue.pending.length) return queue;
    const [next, ...rest] = queue.pending;
    return tickCombatToast({ current: next, pending: rest }, dt);
  }
  const remain = queue.current.remain - dt;
  if (remain > 0) return { current: { ...queue.current, remain }, pending: queue.pending.slice() };
  if (!queue.pending.length) return { current: null, pending: [] };
  const [next, ...rest] = queue.pending;
  return { current: next, pending: rest };
}

export function bossWarnText(kind: number): string {
  const name = BOSSES[kind]?.name || "首领";
  return `WARNING · ${name}`;
}

export function consumeBossP2Cue(already: boolean): { fire: boolean; next: boolean } {
  if (already) return { fire: false, next: true };
  return { fire: true, next: true };
}

export function bossP2Hint(): string {
  return BOSS_P2_HINT;
}

export function createActionGate(): ActionGate {
  return { lastAt: 0, locked: false };
}

export function tryAcquireGate(gate: ActionGate, now: number, windowMs = R14_TOAST.gateMs): boolean {
  if (gate.locked) return false;
  if (gate.lastAt > 0 && now - gate.lastAt < windowMs) return false;
  gate.locked = true;
  gate.lastAt = now;
  return true;
}

export function releaseGate(gate: ActionGate): void {
  gate.locked = false;
}

export function isCombatLive(snap: PauseSnapshot): boolean {
  return snap.state === "play" && !snap.overlayOpen;
}

export function autoPauseOnHide(snap: PauseSnapshot): PauseSnapshot {
  if (!isCombatLive(snap)) return { ...snap };
  return { state: "pause", overlayOpen: true, pausedByHide: true };
}

export function stayPausedOnShow(snap: PauseSnapshot): PauseSnapshot {
  if (snap.pausedByHide) return { state: "pause", overlayOpen: true, pausedByHide: true };
  return { ...snap };
}

export function resumeFromPause(snap: PauseSnapshot): PauseSnapshot {
  if (snap.state !== "pause") return { ...snap };
  return { state: "play", overlayOpen: false, pausedByHide: false };
}

export function shouldPlayBossAlarm(muted: boolean, reduceMotion: boolean): boolean {
  return !muted && !reduceMotion;
}

export function modeLabel(mode: BattleReportInput["mode"], seed?: string): string {
  if (mode === "daily") return seed ? `每日+${seed}` : "每日";
  if (mode === "endless") return "无尽";
  return "普通";
}

export function formatBattleReport(input: BattleReportInput): string {
  const top = topWeaponShares(input.dmgByWeapon, 3);
  const topText = top.length
    ? top
        .map((row) => {
          const name = weaponShareName(row.id, (id) => WEAPONS[id as keyof typeof WEAPONS]?.name);
          return `${name} ${Math.round(row.pct * 100)}%`;
        })
        .join(" / ")
    : "暂无";
  const snake = SNAKES[input.snake]?.name || input.snake;
  const protocol = PROTOCOLS[input.protocol]?.name || "标准";
  const rank = input.rank || "B";
  return [
    `模式 ${modeLabel(input.mode, input.seed)}`,
    `机甲蛇 ${snake}`,
    `核心协议 ${protocol}`,
    `Heat ${Math.max(0, Math.floor(input.heat))}`,
    `波次 ${Math.max(0, Math.floor(input.wave))}`,
    `得分 ${Math.max(0, Math.floor(input.score))}`,
    `评级 ${rank}`,
    ...(input.crateReport ? [input.crateReport] : []),
    ...(input.damageSummary ? [input.damageSummary] : []),
    `Top 3 武器占比 ${topText}`,
    `最高连击 ${Math.max(0, Math.floor(input.maxCombo))}`,
    `擦弹 ${Math.max(0, Math.floor(input.graze))}`,
    `赏金 ${Math.max(0, Math.floor(input.bounty))}`,
  ].join(" · ");
}

export function battleReportHasEmoji(text: string): boolean {
  return EMOJI_RE.test(text);
}

export function battleReportHasKeyFields(text: string): boolean {
  return (
    text.includes("模式 ") &&
    text.includes("机甲蛇 ") &&
    text.includes("核心协议 ") &&
    text.includes("Heat ") &&
    text.includes("波次 ") &&
    text.includes("评级 ") &&
    text.includes("Top 3 武器占比 ") &&
    text.includes("最高连击 ") &&
    text.includes("擦弹 ") &&
    text.includes("赏金 ")
  );
}

export async function copyPlainText(
  text: string,
  clipboard?: { writeText?: (v: string) => Promise<void> } | null,
  doc?: Document | null,
): Promise<boolean> {
  try {
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  const d = doc || (typeof document !== "undefined" ? document : null);
  if (!d) return false;
  try {
    const ta = d.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "true");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    d.body.appendChild(ta);
    ta.select();
    const ok = d.execCommand("copy");
    d.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function viewportNeedsRelayout(prevW: number, prevH: number, nextW: number, nextH: number): boolean {
  return prevW !== nextW || prevH !== nextH;
}
