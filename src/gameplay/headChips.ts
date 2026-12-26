import { repairMultiplier } from "./survival";
/** 重甲芯片额外增加核心护盾，过载和反击只属于蛇头，换位或合成不会重置。 */
import { CHIP_RULES, hasChip, type ChipId } from "../config/chips";
import { MOVE } from "../config/movement";
import type { SegKind } from "../config/segments";

interface Head {
  kind: SegKind;
  hp: number;
  maxHp: number;
  invuln: number;
  coreCapacity?: number;
  shield?: number;
  shieldMax?: number;
  lastStandUsed?: boolean;
  overloadT?: number;
  counterCd?: number;
}

interface Status {
  perks?: Record<string,number>;
  segs: Head[];
  chips: readonly ChipId[];
  nanobotT: number;
  energy: number;
}

export function grantHeadShield(run: Status): void {
  if (!hasChip(run.chips, "heavy_shield")) return;
  const heavy = run.segs.filter(s => s.kind === "heavy").length;
  const hp = Math.min(CHIP_RULES.heavyShield, CHIP_RULES.shieldBase + heavy * CHIP_RULES.shieldPerHeavy);
  run.segs[0].shield = run.segs[0].shieldMax = (run.segs[0].coreCapacity || 0) + (run.perks?.reservoir||0) + hp;
}

export function beginHeadChipWave(run: Status): void {
  const h = run.segs[0];
  h.lastStandUsed = false;
  h.overloadT = 0;
  h.counterCd = 0;
  grantHeadShield(run);
}

export function absorbShield(h: Head, dmg: number): number {
  const used = Math.min(h.shield || 0, dmg);
  if (used > 0) h.shield = h.shield! - used;
  return dmg - used;
}

/** 只有护盾没能抵消全部伤害、确实扣血时才触发。 */
export function onHeadDamage(run: Status) {
  const { chips, segs } = run;
  const h = segs[0];
  const saved = h.hp <= 0 && !h.lastStandUsed && hasChip(chips, "last_stand");
  if (saved) {
    h.hp = 1;
    h.lastStandUsed = true;
    h.overloadT = CHIP_RULES.lastStandDur;
    h.invuln = Math.max(h.invuln, CHIP_RULES.lastStandGrace);
  }
  const counter = h.hp > 0 && (h.counterCd || 0) <= 0 && hasChip(chips, "explode_normal");
  if (counter) h.counterCd = CHIP_RULES.counterCooldown;
  const reboot = h.hp > 0 && run.energy < MOVE.energyMax && hasChip(chips, "quick_reboot");
  if (reboot) run.energy = Math.min(MOVE.energyMax, run.energy + CHIP_RULES.rebootEnergy);
  return { saved, counter, reboot };
}

export function lastStandRateOf(head: Head): number {
  return (head.overloadT || 0) > 0 ? CHIP_RULES.lastStandRate : 1;
}

/** 返回实际修复量。按每帧一次结算，与当前武器数量和开火状态无关。 */
export function tickHeadChips(run: Status, dt: number): number {
  const h = run.segs[0];
  if (h.overloadT) h.overloadT = Math.max(0, h.overloadT - dt);
  if (h.counterCd) h.counterCd = Math.max(0, h.counterCd - dt);
  if (!hasChip(run.chips, "auto_nanobot")) return 0;
  run.nanobotT -= dt;
  if (run.nanobotT > 1e-8) return 0;
  run.nanobotT += CHIP_RULES.nanobotInterval;
  if (h.hp <= 0 || h.hp >= h.maxHp) return 0;
  const heal = Math.min(CHIP_RULES.nanobotHeal*repairMultiplier(run.perks), h.maxHp - h.hp);
  h.hp += heal;
  return heal;
}
