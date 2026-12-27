import { showGameDialog, closeGameDialog } from "../ui/gameDialog";
import { drawTurret } from "../assets/procedural";
import { findEvolution, WEAPONS, type Evolution, type WeaponId } from "../config/weapons";
import type { Game } from "./Game";
import { guardDialogClick } from "./input";
import "../styles/assembly.css";
import { RARITY } from "../config/perks";
import { fusionParts, fusionSnapshot, type FusionSnapshot } from "../gameplay/weaponFusion";
import { fusionCounter, fusionShowHtml } from "../ui/fusionShow";
import { fusionPreviewHtml } from "../ui/fusionPreview";

const TAU = Math.PI * 2;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

/** 自动提议和主动合体共用拼装过程。只有演出完成或跳过后才消耗材料。 */
export class Assembly {
  private dialog?: HTMLDialogElement;
  private done?: () => void;
  private commit?: () => void;
  private draw?: (progress: number) => void;
  private elapsed = 0;
  private duration = 0;
  private still = false;
  suspended = false;

  get active() { return !!this.dialog; }

  private create() {
    const dialog = document.createElement("dialog");
    dialog.className = "assembly";
    guardDialogClick(dialog);
    dialog.setAttribute("aria-labelledby", "assembly-heading");
    dialog.oncancel = e => { e.preventDefault(); this.skip(); };
    document.body.append(dialog);
    this.dialog = dialog;
    return dialog;
  }

  offer(g: Game, choices: WeaponId[], done?: () => void) {
    if (this.active || !g.run || !choices.length) return;
    const weapons = g.equippedWeapons();
    const recipes = choices.flatMap(id => findEvolution(weapons, id) ?? []);
    if (!recipes.length) { done?.(); return; }
    this.done = done;
    const dialog = this.create();
    const icon = (id: WeaponId) => `<canvas width="100" height="100" data-part="${id}"></canvas>${WEAPONS[id].name}`;
    dialog.innerHTML = `<h2 id="assembly-heading">合体为超级武器？</h2>
      <p>三节合一，释放两个主武器位。品质点数相加，按比例提升基础伤害，9 点翻倍。改装与变种不继承。</p>
      ${recipes.map(ev => fusionPreviewHtml(g, ev, icon)).join("")}
      <button class="alt" autofocus>暂不合体</button>`;
    dialog.querySelectorAll<HTMLCanvasElement>("canvas").forEach(el => {
      const id = el.dataset.part as WeaponId;
      el.getContext("2d")!.drawImage(g.registry.image("turrets/" + id) || drawTurret(id), 0, 0, 100, 100);
    });
    dialog.querySelectorAll<HTMLButtonElement>("[data-fuse]").forEach(el => {
      el.onclick = () => this.play(g, el.dataset.fuse as WeaponId);
    });
    dialog.querySelector<HTMLButtonElement>(".alt")!.onclick = () => this.skip();
    showGameDialog(dialog);
    dialog.scrollTop = 0;
  }

  play(g: Game, id: WeaponId) {
    if (this.commit || !g.run) return;
    const ev = findEvolution(g.equippedWeapons(), id);
    if (!ev) return;
    const parts = fusionParts(g.run.segs, ev);
    if (!parts) return;
    const snap = fusionSnapshot(parts);
    const dialog = this.dialog ?? this.create();
    dialog.classList.add("assembling");
    dialog.style.setProperty("--tone", WEAPONS[id].color);
    dialog.innerHTML = fusionShowHtml(id, snap);
    const skip = dialog.querySelector("button")!;
    skip.onclick = () => this.skip();
    showGameDialog(dialog);
    dialog.scrollTop = 0;
    skip.focus({preventScroll:true});
    this.commit = () => g.confirmEvolve(id);
    this.elapsed = 0;
    this.still = g.settings.reduceMotion;
    this.duration = this.still ? 1.5 : 3.2;
    const art = animate(g, ev, snap, dialog.querySelector("canvas")!.getContext("2d")!);
    const tally = fusionCounter(dialog, snap);
    this.draw = t => { art(t); tally(t); };
    this.step(0);
  }

  step(elapsed: number) {
    if (this.suspended || document.hidden || !this.draw) return;
    this.elapsed += elapsed;
    if (!this.still || elapsed === 0) this.draw(this.still ? 1 : unit(this.elapsed / this.duration));
    if (this.elapsed >= this.duration) this.skip();
  }

  skip() {
    const { commit, done } = this;
    this.abort();
    commit?.();
    done?.();
  }

  abort() {
    this.suspended = false;
    closeGameDialog(this.dialog);
    this.dialog?.remove();
    this.dialog = this.commit = this.done = this.draw = undefined;
  }
}

function animate(g: Game, ev: Evolution, snap: FusionSnapshot, ctx: CanvasRenderingContext2D) {
  const parts = snap.materials.map(m => m.id);
  const tone = WEAPONS[ev.to].color;
  const images = [...parts,ev.to].map(id => g.registry.image("turrets/" + id) || drawTurret(id));
  ctx.setTransform(2, 0, 0, 2, 520, 270);
  return (t: number) => {
    ctx.clearRect(-260, -135, 520, 270);
    const gather = ease((t - 0.24) / 0.30);
    const lock = ease((t - 0.46) / 0.22);
    const burst = unit((t - 0.63) / 0.37);
    const ring = (r: number, a: number, span: number, width: number, color: string) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + span);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    ctx.save();
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 135);
    glow.addColorStop(0, tone);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.18 + 0.44 * gather;
    ctx.fillRect(-135, -135, 270, 270);
    ctx.restore();
    for (let i = 0; i < 48; i++) {
      const a = i * TAU / 48 + t;
      ring(113, a, 0.04, i % 4 ? 2 : 7, tone);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + TAU * gather;
      const color = RARITY[snap.materials[i].grade].color;
      ring(98 - 46 * gather + 36 * lock, a, 1.74, 3, lock ? tone : color);
      if (gather < 1) {
        ctx.save();
        ctx.translate((i - 1) * 155 * (1 - gather) + Math.cos(a) * Math.sin(gather * Math.PI) * 105,
          Math.sin(a) * Math.sin(gather * Math.PI) * 87);
        ctx.rotate(gather * Math.PI);
        ctx.shadowBlur = 18;
        ctx.shadowColor = color;
        ctx.globalAlpha = 1 - ease((gather - 0.66) / 0.34);
        // 材料外环与下方品质条同色，随对应炮塔一起汇入中心。
        ring(53, -.64, 1.28, 3, color);
        ring(53, Math.PI-.64, 1.28, 3, color);
        ctx.drawImage(images[i], -46, -46, 92, 92);
        ctx.restore();
      }
      // 将目标炮塔切成三片，沿不同导轨压入中心。
      if (t >= 0.46) {
        ctx.save();
        const distance = (1 - lock) * 160;
        ctx.translate(Math.cos(a) * distance, Math.sin(a) * distance);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 170, a - TAU / 6 - 0.01, a + TAU / 6 + 0.01);
        ctx.clip();
        const size = 160 + Math.sin(Math.PI * ease(burst * 2)) * 26;
        ctx.drawImage(images[3], -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }
    if (burst) {
      ctx.save();
      ctx.globalAlpha = (1 - burst) ** 2;
      ctx.globalCompositeOperation = "lighter";
      ring(25 + 180 * burst, 0, TAU, 20 - 18 * burst, "#c6fcff");
      for (let i = 0; i < 36; i++) {
        ctx.rotate(TAU / 36);
        ctx.fillStyle = i % 2 ? tone : "#fff";
        ctx.fillRect(30 + burst * (180 + i % 5 * 40), 0, 38, 2);
      }
      ctx.restore();
    }
  };
}
