import { BASE_WEAPON_IDS, WEAPONS, type WeaponId } from "../config/weapons";
import { arsenalFor, weaponProgress } from "../gameplay/arsenal";
import type { SaveData } from "../save/migrate";

export function arsenalNoticeHtml(save: SaveData, recent: readonly WeaponId[], available = arsenalFor(save)) {
  const next = weaponProgress(save).find((row) => row.value < row.goal);
  const notice = recent.length
    ? "永久解锁 · " + recent.map((id) => WEAPONS[id].name).join("、")
    : "武器库 " + available.length + "/" + BASE_WEAPON_IDS.length;
  return `<div class="sub arsenal-notice"><b>${notice}</b>${next ? `<span>下一目标 · ${next.label} ${next.value}/${next.goal}</span>` : "<span>基础武器已全部解锁</span>"}</div>`;
}

/** 只公开目标与进度。未解锁的装备不向 DOM 输出名称、图案、标识或配方。 */
export function arsenalGoalsHtml(save: SaveData) {
  const pending = weaponProgress(save).filter((m) => m.value < m.goal);
  if (!pending.length) return "";
  return `<details class="arsenal-goals"><summary>查看全部解锁目标 · 还差 ${pending.length} 件</summary>
    <div class="arsenal-goal-list">${pending.map((m) => `<div>
      <b>${m.label}</b><em>${m.value}/${m.goal}</em>
      <progress value="${m.value}" max="${m.goal}" aria-label="${m.label}"></progress>
      ${m.hint ? `<small>${m.hint}</small>` : ""}
    </div>`).join("")}</div>
  </details>`;
}
