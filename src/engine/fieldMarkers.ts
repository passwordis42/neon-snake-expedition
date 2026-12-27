import { Container, Sprite, Texture } from "pixi.js";
import { planFieldMarkers, type FieldMarker } from "../gameplay/fieldMarkers";
import type { ScreenBox } from "../gameplay/camera";
import type { Game } from "./Game";

/** 切角标牌和指向物件的箭头共用一张小贴图，每种内容、方向各烘焙一次。 */
function labelTexture(m: FieldMarker): Texture {
  const canvas = document.createElement("canvas");
  const { width: w, height: h, color, text, pinX } = m;
  canvas.width = w * 3;
  canvas.height = h * 3;
  const c = canvas.getContext("2d")!;
  c.scale(3, 3);
  const medical = m.kind === "apple";
  const primary = m.kind === "crate" || m.kind === "altar" || medical;
  const ink = "#081020";
  const mid = w / 2;
  const arrow = primary ? 10 : 8;
  const base = text || medical ? h - arrow : 2;
  c.save();
  if (!m.above) {
    c.translate(0, h);
    c.scale(1, -1);
  }
  c.beginPath();
  c.moveTo(pinX - 8, base - 1);
  c.lineTo(pinX, h - 1);
  c.lineTo(pinX + 8, base - 1);
  c.closePath();
  c.lineWidth = 2;
  c.strokeStyle = ink;
  c.stroke();
  c.fillStyle = color;
  c.fill();
  if (text) {
    c.beginPath();
    c.moveTo(1, 6);
    c.lineTo(6, 1);
    c.lineTo(w - 1, 1);
    c.lineTo(w - 1, base - 5);
    c.lineTo(w - 6, base);
    c.lineTo(1, base);
    c.closePath();
    c.fillStyle = primary ? color : "#081020ed";
    c.fill();
    c.lineWidth = primary ? 2 : 1.3;
    c.strokeStyle = primary ? ink : color;
    c.stroke();
  }
  c.restore();
  const cy = m.above ? (base + 1) / 2 : h - (base + 1) / 2;
  if (medical) {
    const cx = text ? 14 : mid;
    c.fillStyle = "#06352c";
    c.beginPath();
    c.arc(cx, cy, 8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = "#ffffff";
    c.fillRect(cx - 1.6, cy - 5, 3.2, 10);
    c.fillRect(cx - 5, cy - 1.6, 10, 3.2);
  }
  if (text) {
    if (m.kind === "altar") {
      c.fillStyle = ink;
      c.beginPath();
      for (let i=0; i<8; i++) {
        const a=i*Math.PI/4, r=i%2===0 ? 9 : 4;
        c.lineTo(14+Math.cos(a)*r,cy+Math.sin(a)*r);
      }
      c.closePath();
      c.fill();
    }
    if (m.kind === "crate") {
      c.fillStyle = ink;
      c.beginPath();
      c.arc(14, cy, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = color;
      c.fillRect(12.8, cy - 5.4, 2.4, 6.8);
      c.fillRect(12.8, cy + 3, 2.4, 2.4);
    }
    c.fillStyle = primary ? ink : color;
    c.font = `800 ${primary ? 15 : 13}px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, mid + (primary ? 9 : 0), cy + 0.6);
  }
  return Texture.from(canvas);
}

export class FieldMarkers {
  readonly root = new Container();
  private readonly sprites: Sprite[] = [];
  private readonly textures = new Map<string, Texture>();

  private hudBoxes: DOMRect[] = [];
  private observer?: ResizeObserver;
  get hudBounds(): readonly ScreenBox[] { return this.hudBoxes; }

  /** HUD 骨架常驻。只在面板尺寸或窗口变化时重测，不在逐帧绘制时查询布局。 */
  watchHud(root: HTMLElement): void {
    this.observer?.disconnect();
    if (typeof ResizeObserver === "undefined") return;
    const panels = [...root.querySelectorAll(".hud-tl, .hud-tc, .hud-tr, .hud-bc, #ultBtn, #tailBtn")];
    const coil = document.getElementById("coilBtn");
    if (coil) panels.push(coil);
    this.observer = new ResizeObserver(() => {
      this.hudBoxes = panels.map((el) => el.getBoundingClientRect()).filter((b) => b.width && b.height);
    });
    this.observer.observe(root);
    for (const el of panels) this.observer.observe(el);
  }

  sync(g: Game, vitals?: ScreenBox): void {
    const markers = planFieldMarkers(g, vitals ? [...this.hudBoxes, vitals] : this.hudBoxes);
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      const key = `${m.kind}/${m.text}/${m.above}/${m.pinX}`;
      let texture = this.textures.get(key);
      if (!texture) {
        texture = labelTexture(m);
        this.textures.set(key, texture);
      }
      let sprite = this.sprites[i];
      if (!sprite) {
        sprite = new Sprite(texture);
        this.sprites.push(sprite);
        this.root.addChild(sprite);
      }
      sprite.texture = texture;
      sprite.label = m.kind;
      sprite.anchor.set(m.pinX / m.width, m.above ? 1 : 0);
      sprite.position.set(m.x, m.y);
      sprite.scale.set(m.scale / 3);
      sprite.alpha = m.alpha;
      sprite.visible = true;
    }
    for (let i = markers.length; i < this.sprites.length; i++) this.sprites[i].visible = false;
  }
}
