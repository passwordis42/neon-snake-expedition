import { POCKETS, type PocketId } from "../config/campaign";
import type { PocketSession } from "./r15";
import type { RepairPad } from "./repairBay";

export const RIFT = { radius: 62, hold: 0.65, pickup: 5, combat: 60, retreat: 3 } as const;
export type RiftPortal = { x: number; y: number; type: PocketId; life: number; hold?: number };
export type PocketRun = PocketSession & {
  repairPad?: RepairPad | null;
  timeLeft: number;
  retreat?: "boss" | "foes";
  returnT?: number;
};

export const POCKET_GOAL: Record<PocketId, string> = {
  treasure: "搜集金币与武器箱",
  trial: "击退精英敌潮",
  orchard: "采集苹果回血",
  cursed: "击败深渊首领",
};

/** 只有真正停在圈内盘踞才积累进度。经过、冲刺、破盾和松手都不能误入。 */
export function riftHold(previous: number, inside: boolean, holding: boolean, dt: number): number {
  if (!inside || !holding) return 0;
  return previous + dt + 1e-6 >= RIFT.hold ? RIFT.hold : previous + dt;
}

export function riftAction(id?: PocketId): string {
  return id ? "进入" + POCKETS[id].name : "开始下一波";
}

/** 短计时管增援。最后一只首领提前阵亡时立即转清场，不派下一批。 */
export function pocketDeadline(p: PocketRun, dt: number): boolean {
  return p.won || Math.min(p.t, p.timeLeft) <= dt + 1e-6;
}

/** 从落地起累计战斗与清场时间。进入拾取期后不再消耗战斗时限。 */
export function tickPocketClock(p: PocketRun, dt: number): boolean {
  if (p.returnT !== undefined) return false;
  p.timeLeft = p.timeLeft <= dt + 1e-6 ? 0 : p.timeLeft - dt;
  return p.timeLeft === 0;
}

/** 清场当帧不扣拾取时间。清场被打断时也不能带着旧的倒计时离开。 */
export function tickPocketReturn(p: PocketRun, clear: boolean, dt: number): boolean {
  if (!clear) delete p.returnT;
  else if (p.returnT === undefined) p.returnT = p.retreat ? RIFT.retreat : RIFT.pickup;
  else p.returnT = p.returnT <= dt + 1e-6 ? 0 : p.returnT - dt;
  return p.returnT === 0;
}

export function pocketDestination(p: PocketRun): string {
  return p.source === "combat" ? "返回原波" : "开始下一波";
}
