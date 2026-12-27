import { RARITY } from "../config/perks";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { fusionLabel, MAX_FUSION_POINTS } from "../gameplay/fusionPower";
import type { FusionSnapshot } from "../gameplay/weaponFusion";

function materialList({ materials }: FusionSnapshot) {
  return `<div class="fusion-sources">${materials.map(m =>
    `<div style="--rarity:${RARITY[m.grade].color}"><span>${WEAPONS[m.id].name}</span><b>${RARITY[m.grade].name} +${m.grade}点</b></div>`
  ).join("")}</div>`;
}

export function fusionShowHtml(id: WeaponId, snap: FusionSnapshot) {
  const cells = snap.materials.map(m => `<i style="--rarity:${RARITY[m.grade].color}">${[0,1,2].map(n =>
    `<i class="${n < m.grade ? "charged" : ""}"></i>`).join("")}</i>`).join("");
  return `<h2 id="assembly-heading">${WEAPONS[id].name}</h2>
    <canvas width="1040" height="540" aria-hidden="true"></canvas>
    ${materialList(snap)}
    <div class="fusion-cells" aria-hidden="true">${cells}</div>
    <div class="fusion-readout">
      <span>品质威能 <b>0 / ${MAX_FUSION_POINTS}</b></span>
      <span>基础伤害 <strong><small>合成中</small></strong></span>
    </div>
    <button class="alt">跳过动画 ›</button>`;
}

export function fusionSummary(name: string, snap: FusionSnapshot) {
  return `<div><strong>超限融合 · ${name}</strong>${materialList(snap)}</div>
    <div class="fusion-total">基础伤害 <b>${fusionLabel(snap.points)}</b></div>`;
}

/** 每格按真实整数品质点计。百分数只用于展示，避免逐项四舍五入后相加。 */
export function fusionCounter(dialog: HTMLDialogElement, snap: FusionSnapshot) {
  const groups = dialog.querySelectorAll<HTMLElement>(".fusion-cells > i");
  const score = dialog.querySelector<HTMLElement>(".fusion-readout b")!;
  const total = dialog.querySelector<HTMLElement>(".fusion-readout strong")!;
  let lit = 0, sum = 0, previous = -1;
  return (t:number) => {
    while (lit < groups.length && t >= .09 + .14 * lit) {
      sum += snap.materials[lit].grade;
      score.textContent = sum + " / " + MAX_FUSION_POINTS;
      groups[lit++].classList.add("lit");
    }
    if (t < .6) return;
    const p = Math.min(1,(t - .6) / .19);
    const points = Math.floor(snap.points * p);
    if (points !== previous) {
      total.textContent = fusionLabel(points);
      previous = points;
    }
    // 最后一格落定后，数字放大一次并回到原位。减弱动态直接以 t=1 绘制。
    const pulse = Math.min(1, Math.max(0, (t - .79) / .12));
    total.style.transform = "scale(" + (1 + Math.sin(Math.PI*pulse) * .13) + ")";
  };
}
