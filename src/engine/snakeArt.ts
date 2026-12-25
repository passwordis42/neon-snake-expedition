import { drawHead, drawHull, drawTurret } from "../assets/procedural";
import { SNAKES } from "../config/snakes";
import { supportArt } from "../ui/supportArt";
import type { Game, Seg } from "./Game";
import { MOUNTS } from "./weaponView";

export interface Pose { x: number; y: number; angle: number }

const tailId = { neon: "neon", ember: "lava", volt: "thunder", frost: "frost", midas: "gold" };

/** 以相邻两节的间距为单位，复用战场的机体、炮塔轴座和推进器。 */
export function snakeArt(g: Game, segs: readonly (Pick<Seg, "kind"> & Partial<Seg>)[] = g.run!.segs) {
  const char = g.run?.char ?? g.save.data.char;
  const color = SNAKES[char].color;
  const joint = g.registry.image("segments/seg_joint");
  const thruster = g.registry.image("segments/tail_" + tailId[char]) || g.registry.image("segments/tail_thruster");
  const parts = segs.map(s => {
    const kind = s.kind === "support" ? "normal" : s.kind;
    const plate = kind === "head"
      ? g.registry.image("heads/" + char) || drawHead(char)
      : g.registry.image("hulls/" + kind) || drawHull(kind);
    const size = { head: 1.35, normal: 0.82, heavy: 0.94, weapon: 0.92, ultimate: 1.05 }[kind];
    const turret = s.weaponId ? g.registry.image("turrets/" + s.weaponId) || drawTurret(s.weaponId) : null;
    const mount = s.weaponId ? MOUNTS[s.weaponId] : null;
    const unit = s.support && supportArt(s.support);
    return (ctx: CanvasRenderingContext2D, p: Pose, pitch: number) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.scale(pitch, pitch);
      if (s.paralyzed) ctx.globalAlpha *= 0.48;
      ctx.drawImage(plate, -size/2, -size/2, size, size);
      if (turret && mount) {
        const w = mount.size / 45 * (s.twin ? 0.7 : 1);
        for (const side of s.twin ? [-10, 10] : [0]) {
          ctx.drawImage(turret, mount.forward / 45 - w / 2, side / 45 - w / 2, w, w);
        }
      }
      if (unit) {
        ctx.rotate(-p.angle);
        ctx.drawImage(unit, -0.38, -0.38, 0.76, 0.76);
      }
      ctx.restore();
    };
  });

  function spine(ctx: CanvasRenderingContext2D, points: Pose[], pitch: number) {
    ctx.save();
    const tail = points[points.length - 1];
    {
      ctx.save();
      ctx.translate(tail.x, tail.y);
      ctx.rotate(tail.angle);
      if (thruster) ctx.drawImage(thruster,-0.83*pitch,-0.28*pitch,0.65*pitch,0.56*pitch);
      ctx.scale(pitch,pitch);
      ctx.fillStyle = color;
      ctx.strokeStyle = "#071121";
      ctx.lineWidth = 0.035;
      const edge = new Path2D("M-.99 0L-.72 -.24L-.44 -.22L-.67 0L-.44 .22L-.72 .24Z");
      ctx.fill(edge);
      ctx.stroke(edge);
      ctx.fillStyle = "#e6ffff";
      ctx.fill(new Path2D("M-.95 0L-.7 -.17L-.79 0L-.7 .17Z"));
      ctx.restore();
    }
    // 弯折处用两端切线约束关节曲线。相邻行折返时关节自然绕过武器名。
    const path = new Path2D();
    path.moveTo(points[0].x,points[0].y);
    points.slice(1).forEach((b,i) => {
      const a = points[i];
      if (Math.abs(b.y-a.y) > pitch*1.2) {
        const dx = Math.sign(-Math.cos(a.angle))*pitch*0.98;
        path.bezierCurveTo(a.x+dx,a.y+pitch*0.55,b.x+dx,b.y-pitch*0.55,b.x,b.y);
      } else path.lineTo(b.x,b.y);
    });
    const line = (weight: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = pitch * weight;
      ctx.stroke(path);
    };
    line(0.38, "#263646");
    line(0.32, "#0a1321");
    line(0.065, color);
    ctx.setLineDash([pitch * 0.026, pitch * 0.085]);
    line(0.33, "#536373");
    if (joint) points.slice(1).forEach((b,i) => {
      const a = points[i];
      const length = Math.hypot(b.x-a.x, b.y-a.y);
      if (length > pitch*1.35) return;
      ctx.save();
      ctx.translate((a.x+b.x)/2, (a.y+b.y)/2);
      ctx.rotate(Math.atan2(a.y-b.y, a.x-b.x));
      ctx.drawImage(joint, -length*0.36, -pitch*0.24, length*0.72, pitch*0.48);
      ctx.restore();
    });
    ctx.restore();
  }
  return { parts, spine, color };
}

export type SnakeArt = ReturnType<typeof snakeArt>;
