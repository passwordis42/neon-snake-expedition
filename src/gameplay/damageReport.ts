import { creditBucket } from "./damageLedger";
import type { Run } from "../engine/Game";

type DamageLog = Pick<Run, "dmgAcc" | "damageLedger" | "dmgByWeapon" | "partDamage" | "overkill" | "freezeCoverage">;

/** 敌人本体与可破坏部件都计有效贡献。训练场的原始读数由独立的 RangeMeter 记录。 */
export function recordDamage(log: DamageLog, remaining: number, damage: number, source?: string, part = false, credit?:string): void {
  if (!(damage > 0 && remaining > 0) || !Number.isFinite(damage)) return;
  const applied = Math.min(remaining, damage);
  const key = source || "技能与机关";
  log.dmgAcc += applied;
  log.dmgByWeapon[key] = (log.dmgByWeapon[key] ?? 0) + applied;
  if (log.damageLedger) {
    const owner=credit ?? creditBucket(source);
    log.damageLedger[owner]=(log.damageLedger[owner]??0)+applied;
  }
  if (part) log.partDamage = (log.partDamage ?? 0) + applied;
  if (damage > applied) log.overkill = (log.overkill ?? 0) + (damage - applied);
}

export function damageSummary(log: DamageLog) {
  const total = Math.round(log.dmgAcc), parts = Math.round(log.partDamage ?? 0);
  const coverage = log.freezeCoverage ? ` · 冻结覆盖 ${log.freezeCoverage.toFixed(2)} 秒` : "";
  return `有效伤害 ${total}（本体 ${total-parts} + 部件 ${parts}） · 溢出 ${Math.round(log.overkill ?? 0)}${coverage}`;
}
