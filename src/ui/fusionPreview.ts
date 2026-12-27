import type { Game } from "../engine/Game";
import { RARITY } from "../config/perks";
import { WEAPONS, type Evolution, type WeaponId } from "../config/weapons";
import { fusionLabel } from "../gameplay/fusionPower";
import { fusionPreview, type loadoutAfter } from "../gameplay/weaponFusion";

function links(state: ReturnType<typeof loadoutAfter>) {
  return state.linked.map(s => "第 " + s.index + " 节 " + WEAPONS[s.weapon].name + " +" + s.bonus + "%").join("、") || "无增益";
}

export function fusionPreviewHtml(g: Game, ev: Evolution, icon: (id: WeaponId) => string) {
  const r = g.run!;
  const slots = g.armorySlots(), info = fusionPreview(r.segs, ev, slots, g.bodySlots(), r.tail);
  if (!info) return "";
  const { before, after, materials } = info;
  const warnings = [
    before.tail.wave && !after.tail.wave && "甩尾剑气暂停，恢复到 6 节可用",
    before.tail.echo && !after.tail.echo && (before.tail.wave ? "S 形蓄能与蛇头回响" : "蛇头回响") + "暂停，恢复到 8 节可用",
  ].filter(Boolean);
  const icons = materials.map(({index, grade}) =>
    `<span>${icon(r.segs[index].weaponId!)}<small style="color:${RARITY[grade].color}">第${index}节·${RARITY[grade].name}</small><em style="color:${RARITY[grade].color}">+${grade}点</em></span>`);
  const mounts = after.install > after.vacant ? `其中 ${after.install-after.vacant} 把需替换重甲`
    : !after.install && !after.vacant ? "需先长出新节或腾出挂点" : "";
  return `<section style="--tone:${WEAPONS[ev.to].color}">
    <div class="assembly-parts">${icons.join("<i>+</i>")}<i>›</i><b>${icon(ev.to)}</b></div>
    <p>${WEAPONS[ev.to].desc}</p>
    <div class="fusion-bonus">材料品质 ${info.points} / 9　<b>基础伤害 ${fusionLabel(info.points)}</b></div>
    <div class="assembly-impact">
      <div>蛇身长度<b>${before.length} → ${after.length} 节</b></div>
      <div>生命上限<b>${before.hp} → ${after.hp}</b></div>
      <div>护盾上限<b>${before.shield} → ${after.shield}</b></div>
      <div>主武器占用<b>${before.used} → ${after.used} / ${slots}</b></div>
      <div>空挂点<b>${before.vacant} → ${after.vacant} 节</b></div>
    </div>
    <div class="assembly-mounts">合体后可立即加装 ${after.install} 把${mounts ? " · " + mounts : ""}</div>
    ${warnings.map(w => `<div class="assembly-warning">${w}</div>`).join("")}
    ${info.hasRelay ? `<div class="assembly-relay">火控加速器 · 当前 ${links(before)}<br>合体后 · ${links(after)}</div>` : ""}
    <button data-fuse="${ev.to}">确认合体 · ${WEAPONS[ev.to].name}</button>
  </section>`;
}
