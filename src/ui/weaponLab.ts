import { BASE_WEAPON_IDS, isAutonomous, WEAPONS, type WeaponId } from "../config/weapons";
import { arsenalFor, eligibleWeapons, weaponProgress } from "../gameplay/arsenal";
import type { SaveData } from "../save/migrate";
import { arsenalGoalsHtml } from "./arsenal";
import "../styles/weaponLab.css";

const tactics: Partial<Record<WeaponId,string>> = {
  blaster:"沿追兵的行进路线扫射，留出转弯的空隙。",
  shotgun:"等敌人靠近，让同一目标吃到多枚弹丸。",
  tesla:"先打最靠前的敌人，让电弧跳向后排。",
  frost:"持续瞄准同一列敌人，叠满寒霜再反冲。",
  kestrel:"让截击机追着远处的枪手打，自己盘踞等冲刺。",
  mine:"带着追兵绕弯，让它们踩进尾部留下的雷区。",
  flamer:"贴着敌群侧面移动，让火流同时烧到多排敌人。",
  blade:"把挂载节靠近敌群，盘踞时让环刃挡在外围。",
  laser:"先拉开距离，等追兵排成直线再贯穿。",
  missile:"朝密集敌群瞄准，让爆炸波及相邻目标。",
  boomerang:"沿直线投出，移动接镖，让回程再穿过敌群。",
  sniper:"绕到开阔地，优先瞄准远处的高威胁目标。",
  plasma:"对准狭窄通道，让慢速球体持续穿过敌群。",
  shockwave:"装在容易被包围的蛇节，贴近时震开敌人。",
  poison:"预判追兵路线，把毒雾铺在它们前方。",
  harrier:"把追兵引成一团，给轰炸机创造投弹机会。",
  kite:"把敌人引近彼此，让脉冲连续跳跃。",
  swift:"引导敌人排成一列，方便机翼沿途切割。",
  sawwing:"靠近耐久高的敌人，让轮锯持续贴身切割。",
  maul:"在密集敌群附近盘踞，让锤机冲进人群。",
};

function model(id: WeaponId, size = 88) {
  return `<canvas aria-hidden="true" class="shop-ico" data-weapon="${id}" width="${size}" height="${size}"></canvas>`;
}

export function weaponLab(d: SaveData, focus?: string, unlockedNow = false) {
  const known=arsenalFor(d);
  const ready=eligibleWeapons(d).filter(id=>!known.includes(id));
  const selected=[...ready,...known].find(id=>id===focus) ?? ready[0] ?? known[0];
  const w=WEAPONS[selected];
  const learned=known.includes(selected);
  const next=weaponProgress(d).find(row=>!known.includes(row.id) && row.value<row.goal);
  const grid=(ids:WeaponId[],label:string)=>`<div class="wl-grid" role="group" aria-label="${label}">${ids.map(id=>
    `<button data-act="viewWeapon" data-arg="${id}" aria-pressed="${id===selected}" style="--tone:${WEAPONS[id].color}">
      ${model(id)}<span>${WEAPONS[id].name}</span></button>`).join("")}</div>`;
  const status = unlockedNow ? "解锁成功 · 新远征可用" : learned ? "已解锁" : "待研发";
  return `<div class="weapon-lab">
    <p class="wl-intro">击败首领得 <b>1 武器点</b>，每件消耗 1 点，余点跨局保留。</p>
    <div class="wl-choices">
      <h3>可研发 <b>${ready.length}</b></h3>
      ${ready.length ? grid(ready,"选择研发型号") : `<p class="wl-next">${next ? `下一目标 · ${next.label}${next.hint?" · "+next.hint:""}` : "全部常规武器已解锁"}</p>`}
      <h3>已解锁 <b>${known.length} / ${BASE_WEAPON_IDS.length}</b></h3>
      ${grid(known,"查看已解锁型号")}
      ${arsenalGoalsHtml(d)}
    </div>
    <section class="wl-preview" style="--tone:${w.color}" aria-live="polite">
      <div class="wl-art"><div class="lab-model">${model(selected,176)}</div>
        <div><span class="lab-state">${status}</span><h3>${w.name}</h3><small>${isAutonomous(selected) ? "自主攻击 · 盘踞时继续" : "定向攻击 · 盘踞时停火"}</small></div>
      </div>
      <p>${w.desc}</p>
      ${learned ? `<button class="alt" data-act="testWeapon" data-arg="${selected}">去测试场试用</button>`
      : `<button data-act="researchWeapon" data-arg="${selected}" ${d.weaponPoints ? "" : "disabled"}>${d.weaponPoints ? "解锁 · 1 武器点" : "还需 1 武器点"}</button>`}
      <small>${unlockedNow ? "新远征可在补给站购买或从武器箱获得。" : "解锁仅影响新远征，续玩保留出发时的武器库。"}</small>
      <details class="lab-notes"><summary>实战技巧</summary><p class="wl-tip">${tactics[selected]}</p></details>
    </section>
  </div>`;
}
