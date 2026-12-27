import { fusionPoints } from "./fusionPower";
import { FUSION_LEVEL, ingredients, type Evolution } from "../config/weapons";
import type { Seg } from "../engine/Game";
import { syncLoadout } from "./bodyCapacity";
import { relayRate } from "./support";
import { newTail, tailStats, type TailRig } from "./tail";

/** 预览和提交共用同一组实体。跳过试用与低等级同名武器，满级重复时先取品质最高的一把，同品质取靠前的一把。 */
export function fusionParts(segs: readonly Seg[], ev: Evolution) {
  if (segs.some(s => s.weaponId === ev.to)) return;
  const [main, second, third] = ingredients(ev).map(id =>
    segs.filter(s => s.weaponId === id && !s.trial && s.weaponLv >= FUSION_LEVEL)
      .sort((a,b)=>(b.grade??0)-(a.grade??0))[0]);
  if (main && second && third) return { main, second, third };
}

/** 主炮塔会被原地改写，提前保留实际选中的三件材料和未舍入的品质点。 */
export function fusionSnapshot({main, second, third}: NonNullable<ReturnType<typeof fusionParts>>) {
  const guns = [main, second, third];
  const materials = guns.map(s => ({ id:s.weaponId!, grade:s.grade ?? 0 }));
  return { materials, points:fusionPoints(guns) };
}

export type FusionSnapshot = ReturnType<typeof fusionSnapshot>;

/** 可立即加装量还受身体上限和空挂点约束。主动购入可替换重甲，拾取不可以。 */
export function loadoutAfter(segs: readonly Seg[], slots: number, capacity: number, rig: TailRig) {
  const length = segs.length - 1;
  const head = { ...segs[0] };
  syncLoadout(segs, head);
  const used = segs.filter(s => s.weaponId).length;
  const supports = segs.filter(s => s.kind === "support").length;
  const room = Math.max(0, Math.min(slots - used, capacity - used - supports));
  const vacant = segs.filter(s => s.kind === "normal").length;
  const heavy = segs.filter(s => s.kind === "heavy").length;
  const linked = segs.flatMap((s, i) => {
    const rate = relayRate(segs, i);
    return rate > 1 && s.weaponId ? [{ index: i, weapon: s.weaponId, bonus: +(100 * (rate - 1)).toFixed(1) }] : [];
  });
  return { length, hp: head.maxHp, shield: head.shieldMax ?? 0, used, vacant, heavy, install: Math.min(room, vacant + heavy),
    linked, tail: tailStats(rig, length) };
}

export function fusionPreview(segs: readonly Seg[], ev: Evolution, slots: number, capacity: number, rig = newTail()) {
  const parts = fusionParts(segs, ev);
  if (!parts) return;
  const { main, second, third } = parts;
  const body = segs.filter(s => s !== second && s !== third)
    .map(s => s !== main ? s : { ...main, kind: "ultimate" as const, weaponId: ev.to, paralyzed: false });
  const before = loadoutAfter(segs, slots, capacity, rig);
  const after = loadoutAfter(body, slots, capacity, rig);
  return { points:fusionPoints([main, second, third]), materials: [main, second, third].map(s => ({ index: segs.indexOf(s), grade: s.grade ?? 0 })),
    before, after, hasRelay: segs.some(s => s.support === "relay") };
}
