import { BASE_WEAPON_IDS, type WeaponId } from "../config/weapons";
import { arsenalFor, weaponProgress } from "../gameplay/arsenal";
import type { SaveData } from "../save/migrate";

export function arsenalNoticeHtml(save: SaveData, available = arsenalFor(save)) {
  const missing = weaponProgress(save).filter(row => !available.includes(row.id));
  const ready = missing.filter(row => row.value >= row.goal).length;
  const next = missing.find(row => row.value < row.goal);
  const note = ready ? `可研发 ${ready} 件 · 每件 1 点`
    : next ? `下一目标 · ${next.label} ${next.value}/${next.goal}` : "基础武器已全部解锁";
  return `<div class="sub arsenal-notice"><b>武器库 ${available.length}/${BASE_WEAPON_IDS.length} · 武器点 ${save.weaponPoints}</b><span>${note}</span></div>`;
}

/** 未达标时只展示研发条件。达标后的型号只在局外研发界面公开。 */
export function arsenalGoalsHtml(save: SaveData) {
  const pending = weaponProgress(save).filter(m => m.value < m.goal && !save.unlockedWeapons.includes(m.id));
  if (!pending.length) return "";
  return `<details class="arsenal-goals"><summary>查看全部解锁目标 · 未达标 ${pending.length} 件</summary>
    <div class="arsenal-goal-list">${pending.map((m) => `<div>
      <b>${m.label}</b><em>${m.value}/${m.goal}</em>
      <progress value="${m.value}" max="${m.goal}" aria-label="${m.label}"></progress>
      ${m.hint ? `<small>${m.hint}</small>` : ""}
    </div>`).join("")}</div>
  </details>`;
}
