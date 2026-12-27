import type { Seg } from "../engine/Game";
import { HEAD_MARK } from "../config/r15";
import { clamp } from "./math";
import type { CameraPad, ScreenBox } from "./camera";

export const VITALS = { width: 98, height: 26, low: .35, fade: .45 } as const;
type Head = Pick<Seg,"hp"|"maxHp"|"shield"|"shieldMax"|"shieldDelay">;

/** 独立于存档和伤害判定。蓝盾完全吸收的命中也会启动 shieldDelay。 */
export class VitalVisibility {
  private head?: Head;
  private hp = 0;
  private expires = -Infinity;
  private directHit = -Infinity;
  private strength = 0;

  alpha(h: Head, time: number): number {
    if (h !== this.head) {
      this.head = h;
      this.hp = h.hp;
      this.expires = this.directHit = -Infinity;
    }
    // 燃血冲刺等直接消耗生命的效果不会重置护盾回充。
    if (h.hp < this.hp && !h.shieldDelay) this.directHit = time + 2.5;
    this.hp = h.hp;
    const bright = h.hp < h.maxHp * VITALS.low || (h.shieldDelay ?? 0) > 0 || time < this.directHit;
    if (bright || (h.shield ?? 0) < (h.shieldMax ?? 0)) {
      this.strength = bright ? 1 : .78;
      this.expires = time + VITALS.fade;
    }
    return this.strength * clamp((this.expires - time) / VITALS.fade, 0, 1);
  }
}

/** 先在屏幕坐标中避开方向箭头、面板与操作区，再将整块双条定位回世界。 */
export function vitalsBox(x:number, y:number, zoom:number, w:number, h:number, pad: CameraPad,
  hud: readonly ScreenBox[], broken:boolean) {
  const scale = w < 680 || h <= 480 ? .88 : 1;
  const width = VITALS.width * scale, height = VITALS.height * scale;
  const distance = (broken ? 62 : HEAD_MARK.tip) * zoom + 5;
  const left = clamp(Math.round(x - width/2), 3, w - width - 3);
  const right = left + width;
  const above = Math.round(y - distance - height);
  const below = Math.round(y + distance);
  const penalty = (top:number) => {
    const bottom = top + height;
    if (top < 3 || bottom > h - 3) return 100;
    let score = top < (pad.top ?? 0) || bottom > h - pad.bottom ||
      (bottom > h-160 && (left < pad.left || right > w-pad.right)) ? 1 : 0;
    for (const b of hud) {
      if (left < b.right+2 && right > b.left-2 && top < b.bottom+2 && bottom > b.top-2) score += 2;
    }
    return score;
  };
  const top = penalty(above) <= penalty(below) ? above : below;
  return {left, right, top, bottom: top+height, scale};
}
