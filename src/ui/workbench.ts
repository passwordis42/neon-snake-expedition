import { computeSynergy, slotBand, WEAPONS } from "../config/weapons";
import { modSummary } from "../gameplay/weaponMods";
import { snakeArt } from "../engine/snakeArt";
import { PRESETS, PRESET_IDS } from "../config/r4";
import type { ChipId } from "../config/chips";
import { detonateBonus, superconductMul } from "../gameplay/chips";
import { r34Icon } from "./r34";
import type { Game, Seg } from "../engine/Game";
import { supportDescription, amplifierPower, type SupportId, canMount, relayRate, SUPPORT, SUPPORT_IDS } from "../gameplay/support";
import { unitIcon } from "./supportArt";
export { unitIcon };

export function segmentName(s: Seg): string {
  if (s.support) return SUPPORT[s.support].name;
  if (s.weaponId) return WEAPONS[s.weaponId].name;
  return s.kind === "head" ? "蛇头" : s.kind === "heavy" ? "重甲护卫" : "普通节";
}

function health(s: Seg) {
  return `耐久 ${Math.max(0,Math.ceil(s.hp))}/${s.maxHp}，护盾 ${Math.max(0,Math.ceil(s.shield ?? 0))}/${s.shieldMax ?? 0}`;
}

function synergy(segs: Seg[], i: number, chips: readonly ChipId[]) {
  const s = segs[i];
  if (!s.weaponId || s.paralyzed) return "";
  const mods = computeSynergy(i,s.weaponId,segs[i-1]?.weaponId ?? null,segs[i+1]?.weaponId ?? null);
  return [
    relayRate(segs,i) > 1 && `攻速 +${Math.round(relayRate(segs,i)*100)-100}%`,
    amplifierPower(segs,i) > 1 && `伤害 +${Math.round(amplifierPower(segs,i)*100)-100}%`,
    mods.superconduct && `超导 +${Math.round((superconductMul(chips)-1)*100)}%`,
    mods.detonate && `爆燃 +${detonateBonus(chips)}`,
    mods.overload && `同频 +${Math.round(mods.overload*100)}%`,
  ].filter(Boolean).join(" · ");
}

function slotHtml(segs: Seg[], s: Seg, i: number, selected: number) {
  const text = s.support ? "辅助" : s.trial ? "试装" : s.weaponId ? (s.twin ? "双挂 · " : "") + "Lv." + s.weaponLv : "";
  const color = s.support ? SUPPORT[s.support].color : s.weaponId ? WEAPONS[s.weaponId].color : "#b4b9d0";
  const name = segmentName(s);
  const part = i ? `第 ${i} 节` : "固定";
  const description = `${part} ${name} ${text} · ${health(s)}${s.paralyzed ? " · 离线" : ""}`;
  const damage = s.hp < s.maxHp;
  return `<button class="shop-seg station-slot ${slotBand(i)}${relayRate(segs,i) > 1 ? " boosted" : ""}${selected === i ? " sel" : ""}${s.paralyzed ? " para" : ""}" style="--tone:${color}" title="${description}" aria-label="${description}"
      ${i ? `draggable="true" data-act="selSeg" data-idx="${i}" data-arg="${i}" aria-pressed="${selected === i}"` : "disabled"}>
      <canvas class="bench-sprite" data-unit="${s.support || ""}" data-weapon="${s.weaponId || ""}" data-kind="${s.kind}" width="192" height="192"></canvas>
      <span class="bench-index">${i ? String(i).padStart(2,"0") : "核心"}</span>
      <span class="slot-durability" role="img" aria-label="${health(s)}">
        ${s.paralyzed ? "<strong>离线</strong>" : damage ? `<i style="width:${Math.max(0,100*s.hp/s.maxHp)}%"></i>` : ""}
      </span>
      <span class="bench-caption">${s.kind === "normal" ? "" : `<b>${name}</b>${text}`}</span>
    </button>`;
}

/** 长蛇按机库宽度弯折，按钮命中区、机体贴图和连接关节共用同一组坐标。 */
export function paintFormation(g: Game) {
  const root = document.getElementById("shopSegs");
  if (!root?.clientWidth || !g.run) return;
  const buttons = root.querySelectorAll<HTMLButtonElement>(".station-slot");
  const n = buttons.length;
  if (!n || n !== g.run.segs.length) return;
  const art = snakeArt(g);
  const width = root.clientWidth;
  let cols = Math.min(n, Math.max(2, Math.floor(width / (width < 480 ? 68 : 86))));
  if (cols > 3 && n % cols === 1 && Math.ceil(n / (cols-1)) === Math.ceil(n / cols)) cols--;
  const rows = Math.ceil(n / cols);
  const pitch = Math.min(115, width / (cols + 1.08));
  const rowHeight = pitch + 68;
  const height = Math.ceil(rows * rowHeight + pitch * 0.44);
  const start = (width - (cols - 1) * pitch) / 2;
  const points = Array.from(buttons, (_,i) => {
    const row = Math.floor(i / cols);
    const col = row % 2 ? cols - 1 - (i % cols) : i % cols;
    const curve = Math.sin(2*Math.PI * (col / cols - 0.09));
    return { x: start + pitch*col, y: pitch * (0.72 + curve*0.2) + row*rowHeight + 23, angle: 0 };
  });
  points.forEach((p,i) => {
    const a = points[Math.max(0,i-1)];
    const b = points[Math.min(n-1,i+1)];
    p.angle = Math.atan2((a.y-b.y) * (Math.abs(a.y-b.y) > pitch ? 0.5 : 1), a.x-b.x);
  });
  root.style.setProperty("--pitch", pitch + "px");
  root.style.setProperty("--hue", art.color);
  root.style.height = height + "px";
  const field = root.querySelector<HTMLCanvasElement>(".bench-spine")!;
  const ratio = Math.min(2, devicePixelRatio);
  field.width = Math.ceil(width * ratio);
  field.height = Math.ceil(height * ratio);
  const ctx = field.getContext("2d")!;
  ctx.scale(ratio,ratio);
  art.spine(ctx, points, pitch);
  buttons.forEach((button,i) => {
    const p = points[i];
    button.style.left = p.x + "px";
    button.style.top = p.y + "px";
    const canvas = button.querySelector("canvas")!;
    const layer = canvas.getContext("2d")!;
    layer.clearRect(0,0,canvas.width,canvas.height);
    art.parts[i](layer, { x: canvas.width/2, y: canvas.height/2, angle: p.angle }, canvas.width/1.5);
  });
}

export function workshopHtml(segs: Seg[], selected: number, best: number, gold: number, limited: boolean, chips: readonly ChipId[], levels: Partial<Record<SupportId, number>> = {}) {
  const unlocked = SUPPORT_IDS.filter(id => best >= SUPPORT[id].wave);
  const next = SUPPORT_IDS.find(id => !unlocked.includes(id));
  const cards = unlocked.map(id => {
    const mod = SUPPORT[id];
    const mount = segs.findIndex(s => s.support === id);
    const action = mount >= 0 ? `已装在第 ${mount} 节${segs[mount].paralyzed ? " · 离线" : ""}` : limited ? "本日购买已达上限" :
      `${gold < mod.price ? "还差 " + (mod.price - gold) : "安装 " + mod.price} 金币`;
    return `<div class="unit-offer" style="--tone:${mod.color}">
        <canvas class="shop-ico" data-unit="${id}" width="96" height="96"></canvas>
        <div><b>${mod.name} Lv.${levels[id] ?? 1}</b><p>${supportDescription(id,levels[id])}</p></div>
        <button data-act="installUnit" data-arg="${id}" ${canMount(segs,id,best,gold,limited) ? "" : "disabled"}>${action}</button>
      </div>`;
  }).join("");
  const relay = segs.find(s => s.support === "relay");
  const linked = segs.flatMap((s,i) => relayRate(segs,i) > 1 ? [`第 ${i} 节 ${segmentName(s)}`] : []);
  const linkText = relay ? `<div class="relay-links">${unitIcon("relay",16)} ${relay.paralyzed ? "火控加速器离线，请在维修页修复" : linked.length ? linked.join("、") + ` · 攻速 +${30+5*((relay.supportLevel ?? 1)-1)}%` : "将火控加速器放在两把武器中间"}</div>` : "";
  const slot = segs[selected];
  const lastWeapon = slot?.weaponId && !slot.trial && segs.filter(s => s.weaponId).length === 1;
  const hint = slot ? `已选第 ${selected} 节 · ${segmentName(slot)} · 再点一节交换` : "点击蛇身移动武器，再点另一节交换位置";
  const info = slot ? [health(slot), modSummary(slot), synergy(segs,selected,chips), lastWeapon && "需保留一把主武器"].filter(Boolean).join(" · ") : "";
  return `<section class="station-formation">
      <div class="bench-hint" role="status">${hint}<small>${slot ? "点原位取消" : "尾刃固定 · 可拖动换位"}</small></div>
      <div class="station-grid" id="shopSegs">
        <canvas class="bench-spine" aria-hidden="true"></canvas>
        ${segs.map((s,i) => slotHtml(segs,s,i,selected)).join("")}
      </div>
      ${info ? `<div class="bench-info">${info}</div>` : ""}
      ${linkText}
      <details class="preset-details">
        <summary>预设阵型与站位加成</summary>
        <div class="preset-row">${PRESET_IDS.map(id => `<button class="alt preset-btn" data-act="preset" data-arg="${id}">${r34Icon(PRESETS[id].icon,16)} ${PRESETS[id].name}</button>`).join("")}</div>
        <div class="shop-bands">
          <span class="band-tag front">前段 1–3 · 近战/散射 +15%</span>
          <span class="band-tag mid">中段 4–7 · 冷却 -10% · 双侧共鸣</span>
          <span class="band-tag rear">尾段 8+ · 射程 +20% · 后排伤害 +18%</span>
        </div>
      </details>
    </section>
    <section class="station-support">
      <div class="bench-label">辅助装备 <span>每件占 1 节，不占主武器位</span></div>
      <div class="unit-offers">${cards}</div>
      <div class="bench-note">每种限装一件。可指定普通节，未选时优先改装空闲普通节，没有空位则装在尾部。${next ? "通过第 " + SUPPORT[next].wave + " 波解锁下一件辅助装备。" : ""}</div>
    </section>`;
}
