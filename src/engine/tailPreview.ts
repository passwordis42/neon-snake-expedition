import type { Game, Run, Seg } from "./Game";
import { newTail, tailStats, type TailId, type TailRig } from "../gameplay/tail";
import { resetTail, tickTail } from "./tailBlade";

type Point = { x: number; y: number };
const COUNT = 12;

/** 靶场借用一条没有炮台的长蛇。退出时原样归还炮台、装甲、特性和配件。 */
export class TailPreview {
  constructor(private readonly allowed: readonly TailId[]) {}
  private original?: Pick<Run, "segs" | "tail">;
  readonly headX = -162;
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
      ...tail, id: -100 - i, kind: "normal", weaponId: null, grade: undefined, copies: undefined,
      superTrait: undefined, fusionPoints: undefined, mods: undefined,
    }));
    r.segs = [{ ...r.segs[0] }, ...body];
  }

  equip(r: Run, id: TailId, mode: string, speed: number, reach=0, arc=0): void {
    r.tail = newTail(this.allowed, { id, wave:Number(mode), speed, reach, arc });
  }

  /** 保持同一朝向，便于对比主动攻击与接触伤害。 */
  pose(r: Run, anchor: Point): void {
    const x = anchor.x + this.headX, y = anchor.y;
    Object.assign(r.segs[0], { x, y, ang: Math.PI, aim: Math.PI });
    for (let i = 1; i <= COUNT; i++) {
      Object.assign(r.segs[i], { x:x+26*i, y, ang:Math.PI, aim:Math.PI });
    }
  }

  update(g: Game, anchor: Point, dt: number): void {
    this.pose(g.run!, anchor);
    tickTail(g, dt);
  }

  target(anchor: Point, distance: number, rig: TailRig): Point {
    const x = this.headX+26*COUNT;
    // 装剑气时随当前武器长度调整靶位，避免静止刀锋碰到靶心持续刷伤害。
    const stats = tailStats(rig, COUNT);
    const auto = rig.wave ? Math.min(390, x + stats.reach + stats.radius + 55) : x+76;
    return { x: anchor.x + (distance ? Math.min(390, x+distance) : auto), y: anchor.y };
  }
}
