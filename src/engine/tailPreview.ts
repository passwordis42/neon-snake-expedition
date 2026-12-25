import type { Game, Run, Seg } from "./Game";
import { newTail, type TailId } from "../gameplay/tail";
import { resetTail, tickTail } from "./tailBlade";

type Point = { x: number; y: number };
const COUNT = 12;

/** 靶场借用一条没有炮台的长蛇。退出时原样归还炮台、装甲、特性和配件。 */
export class TailPreview {
  private original?: Pick<Run, "segs" | "tail">;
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

  equip(r: Run, id: TailId, wave: number): void {
    r.tail = newTail(20, { id, wave });
  }

  /** 每节保持同样的关节距离。向后传递一个完整波长，让尾节在两侧真实反向。 */
  pose(r: Run, anchor: Point): void {
    let x = anchor.x - 106, y = anchor.y;
    Object.assign(r.segs[0], { x, y, ang: Math.PI, aim: Math.PI });
    for (let i = 1; i <= COUNT; i++) {
      const a = (0.5 + 0.48 * i / COUNT) * Math.sin(3.5 * r.runT - 2 * Math.PI * i / COUNT);
      x += Math.cos(a) * 26;
      y += Math.sin(a) * 26;
      Object.assign(r.segs[i], { x, y, ang: a + Math.PI, aim: a + Math.PI });
    }
  }

  update(g: Game, anchor: Point, dt: number): void {
    this.pose(g.run!, anchor);
    tickTail(g, dt);
  }

  target(anchor: Point, distance: number): Point {
    return { x: anchor.x + (distance ? Math.min(390, 160 + distance) : 259), y: anchor.y };
  }
}
