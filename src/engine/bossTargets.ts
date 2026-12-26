import type { Enemy } from "./Game";

export function touchedCore(boss: Enemy, parts: Enemy[], hit: (p: Enemy) => boolean) {
  if (!boss.boss || boss.kind !== 0 || !boss.p2 || !(boss.stunT && boss.stunT > 0)) return;
  return parts.find(p => p.part === "core" && p.parentId === boss.id && !p.dead && hit(p));
}

// 暴露核心是首领的弱点判定区，不能再当成第二个敌人。可拆的装甲仍能单独受击。
export function* attackTargets(enemies: Enemy[], parts: Enemy[], hit: (e: Enemy) => boolean) {
  for (const target of enemies) {
    if (target.dead) continue;
    const core = touchedCore(target, parts, hit);
    if (core || hit(target)) yield { target, core };
  }
  for (const target of parts) {
    if (target.dead || target.broken || target.part === "wreck" || target.part === "core" || !hit(target)) continue;
    yield { target, core: undefined };
  }
}
