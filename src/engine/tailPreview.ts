import type { Game, Run, Seg } from "./Game";
import { newTail, TAIL_IDS, type TailId } from "../gameplay/tail";
import { resetTail, tickTail } from "./tailBlade";

type Point = { x: number; y: number };
const COUNT = 12;

/** 靶场借用一条没有炮台的长蛇。退出时原样归还炮台、装甲、特性和配件。 */
export class TailPreview {
  private original?: Pick<Run, "segs" | "tail">;
  attacking = false;
  get headX() { return this.attacking ? -162 : -106; }
  get active() { return !!this.original; }

  toggle(r: Run): void {
    resetTail(r);
    if (this.original) {
      Object.assign(r, this.original);
      this.original = undefined;
      return;
    }
    this.original = { segs: r.segs, tail: r.tail };
    const tail = r.segs.at(-1)!;
    const body = Array.from({ length: COUNT }, (_, i): Seg => ({
      ...tail, id: -100 - i, kind: "normal", weaponId: null, superTrait: undefined, mods: undefined,
    }));
    r.segs = [{ ...r.segs[0] }, ...body];
  }

  equip(r: Run, id: TailId, mode: string, speed: number, reach=0, arc=0): void {
    this.attacking = mode === "active";
    r.tail = newTail(TAIL_IDS, { id, wave:this.attacking ? 0 : Number(mode), speed, reach, arc });
  }

  /** 每节保持同样的关节距离。向后传递一个完整波长，让尾节在两侧真实反向。 */
  pose(r: Run, anchor: Point): void {
    let x = anchor.x + this.headX, y = anchor.y;
    Object.assign(r.segs[0], { x, y, ang: Math.PI, aim: Math.PI });
    for (let i = 1; i <= COUNT; i++) {
      const a = this.attacking ? 0 : (0.5 + 0.48 * i / COUNT) * Math.sin(3.5 * r.runT - 2 * Math.PI * i / COUNT);
      x += Math.cos(a) * 26;
      y += Math.sin(a) * 26;
      Object.assign(r.segs[i], { x, y, ang: a + Math.PI, aim: a + Math.PI });
    }
  }

  update(g: Game, anchor: Point, dt: number): void {
    this.pose(g.run!, anchor);
    tickTail(g, dt, this.attacking || !!g.run!.tail?.wave);
  }

  target(anchor: Point, distance: number, wave: number): Point {
    const x = this.attacking ? this.headX+26*COUNT : 160;
    // 剑气靶放到最长枪尖之外，避免接触伤害掩盖远程技能读数。
    const auto = this.attacking ? x+76 : wave ? 342 : 259;
    return { x: anchor.x + (distance ? Math.min(390, x+distance) : auto), y: anchor.y };
  }
}
