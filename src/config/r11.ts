import { ULT_CHARGE } from "./ultCharge";
/** R11：精英突变、高危赏金、擦弹极限闪避与战斗演出 */

import type { EliteAffix } from "./r3";

export type R11MutatorId = "magnetic_field" | "mirror_shield" | "split_core" | "overdrive_frenzy";

export type TraitFamily = "frenzy" | "split" | "shield" | "field";

export type UnifiedTraitId = EliteAffix | R11MutatorId;

export type BountyContractId = "ram_kill_5" | "elite_hunter" | "gizmo_master" | "graze_dancer";

export const R11_MUTATORS: Record<
  R11MutatorId,
  { id: R11MutatorId; name: string; family: TraitFamily; color: string; badge: string }
> = {
  magnetic_field: { id: "magnetic_field", name: "磁暴力场", family: "field", color: "#7c5cff", badge: "磁" },
  mirror_shield: { id: "mirror_shield", name: "镜面护盾", family: "shield", color: "#67e8f9", badge: "镜" },
  split_core: { id: "split_core", name: "分裂核心", family: "split", color: "#fbbf24", badge: "裂" },
  overdrive_frenzy: { id: "overdrive_frenzy", name: "狂暴过载", family: "frenzy", color: "#fb7185", badge: "狂" },
};

export const R11_MUTATOR_IDS: R11MutatorId[] = ["magnetic_field", "mirror_shield", "split_core", "overdrive_frenzy"];

export const R3_FAMILY: Record<EliteAffix, TraitFamily> = {
  elite_frenzy: "frenzy",
  elite_split: "split",
  elite_shield: "shield",
  elite_gravity: "field",
};

export const MAGNETIC_FIELD = {
  radius: 130,
  duration: 2.5,
  slow: 0.25,
} as const;

export const MIRROR_SHIELD = {
  frontDr: 0.3,
  breakMul: 1.6,
  frontArc: (120 * Math.PI) / 180,
} as const;

export const SPLIT_CORE = {
  count: 2,
  hpMul: 0.38,
  spdMul: 1.55,
  radiusMul: 0.62,
} as const;

export const OVERDRIVE = {
  hpRatio: 0.35,
  spdMul: 1.25,
  critAdd: 0.2,
} as const;

export const TRAIT_CAP = {
  normal: 1,
  heat7: 2,
} as const;

export const BOUNTY = {
  duration: 20,
  chapterWaveMin: 2,
  chapterWaveMax: 4,
  goldMin: 6,
  goldMax: 10,
  soulMin: 15,
  soulMax: 25,
  ramKills: 5,
  eliteKills: 2,
  gizmoFires: 2,
  grazes: 4,
} as const;

export const BOUNTY_POOL: { id: BountyContractId; name: string; goal: number }[] = [
  { id: "ram_kill_5", name: "冲撞歼灭", goal: BOUNTY.ramKills },
  { id: "elite_hunter", name: "精英猎杀", goal: BOUNTY.eliteKills },
  { id: "gizmo_master", name: "机关大师", goal: BOUNTY.gizmoFires },
  { id: "graze_dancer", name: "擦弹舞者", goal: BOUNTY.grazes },
];

export const GRAZE = {
  edgeDist: 28,
  cooldown: 0.6,
  dashCdCut: 0.35,
  ultGain: ULT_CHARGE.graze,
  waveUltCap: ULT_CHARGE.grazeCap,
} as const;

export const FUSION_SHOW = {
  duration: 1.35,
  vignette: 0.42,
} as const;

export const DASH_GHOST = {
  layers: 3,
  life: 0.28,
} as const;
