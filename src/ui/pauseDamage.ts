import { RARITY } from "../config/perks";
import { WEAPONS } from "../config/weapons";
import type { Game } from "../engine/Game";
import { pauseBreakdown } from "../gameplay/damageLedger";
import { svgIcon, weaponIcon } from "./icons";
import { tailIcon } from "./tailIcon";
import "../styles/pauseDamage.css";

type Row = ReturnType<typeof pauseBreakdown>["rows"][number];
const sourceIcons: Record<NonNullable<Row["source"]>,string> = {
  subgun:"seg-normal", ram:"dash", strike:"coil", heat_core:"res-detonate",
  trail:"snake-neon", lava:"snake-lava", thunder:"res-overload", other:"ult",
};
const number = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });
const amount = (n: number) => n > 0 && n < 0.05 ? "&lt;0.1" : number.format(n);
const text = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function damageRow(row: Row) {
  const { kind, name, slot, weapon, tail, grade, level, damage, percent, note } = row;
  const rarity = grade === undefined ? undefined : RARITY[grade];
  const ultimate = weapon && WEAPONS[weapon]?.evo;
  const icon = weapon ? weaponIcon(weapon, 42) : tail ? tailIcon(tail)
    : svgIcon(row.source ? sourceIcons[row.source] : "seg-normal", 38);
  const meta = [
    kind === "weapon" && slot !== undefined && `第 ${slot} 节`,
    kind === "weapon" && (ultimate ? "超级" : rarity?.name),
    kind === "weapon" && !ultimate && level && "Lv." + level,
    note,
  ].filter(Boolean).join(" · ");
  const ratio = percent === 0 && damage > 0 ? "&lt;0.1" : percent.toFixed(1);
  return `<li class="damage-row" data-damage-kind="${kind}"${slot === undefined ? "" : ` data-damage-slot="${slot}"`}>
    <span class="damage-art" aria-hidden="true" style="--grade:${ultimate ? "var(--acid)" : rarity?.color || "var(--tone)"}">${icon}</span>
    <div class="damage-origin"><b>${text(name)}</b>${meta ? `<small>${text(meta)}</small>` : ""}</div>
    <div class="damage-meter" aria-hidden="true"><i style="width:${percent}%"></i></div>
    <span class="damage-amount">${amount(damage)}</span>
    <strong class="damage-percent">${ratio}%</strong>
  </li>`;
}

/** 暂停时读一次统计快照，列表独立滚动，返回键始终可见。 */
export function pauseDamage(g: Game): string {
  const { total, rows } = pauseBreakdown(g.run!);
  return `<section class="panel damage-panel" aria-labelledby="damageHeading">
    <header class="damage-header">
      <h2 id="damageHeading">伤害统计</h2>
      <button type="button" class="alt" data-act="damageBack">返回暂停</button>
    </header>
    <div class="damage-overview">
      <div>本局累计有效伤害 <strong class="damage-total">${amount(total)}</strong></div>
      <small>${total ? "计入敌人本体与部件，扣除溢出伤害" : "尚未造成伤害"}</small>
    </div>
    <div class="damage-columns" aria-hidden="true"><span>伤害来源</span><span>有效伤害</span><span>占比</span></div>
    <ul class="damage-scroll" aria-label="各来源有效伤害及占总伤害比例" tabindex="0">
      ${rows.map(damageRow).join("")}
    </ul>
  </section>`;
}
