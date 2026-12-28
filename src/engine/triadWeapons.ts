import { hasTrait } from "../gameplay/superTraits";
import { WEAPONS } from "../config/weapons";
import { gunCredit } from "../gameplay/damageLedger";
import { dist } from "../gameplay/math";
import type { Game, Seg } from "./Game";

type Zone = Game["zones"][number];
type Shot = Game["bullets"][number];

/** 两侧锯轮从炮口外沿起飞，在瞄点交叉，沿各自的直线继续贯穿。 */
export function launchSaws(g: Game, s: Seg, distance: number, range: number, damage: number, area: number) {
  const trait = s.superTrait;
  const back = hasTrait(trait, "sun_return");
  const shot = (offset: number, angle: number, power: number) => {
    const x = s.x - Math.sin(s.aim) * offset, y = s.y + Math.cos(s.aim) * offset;
    g.spawnBullet(x, y, angle, {
      spd: 495, dmg: damage * power, r: (hasTrait(trait, "sun_wide") ? 36 : 24) * area,
      src: "sunwheel", credit: gunCredit(s), color: WEAPONS.sunwheel.color, alpha: 1,
      life: range / 495 + (back ? range / 300 + 1 : 0), pierce: 99, burn: 2,
      superTrait: trait, split: hasTrait(trait, "sun_split") ? 3 : 0,
      boomer: back, out: range, returnSegId: s.id,
    });
  };
  for (const offset of [-20, 20]) shot(offset, s.aim - Math.atan2(offset, Math.max(90, distance)), 1);
  if (hasTrait(trait, "sun_center")) shot(0, s.aim, .65);
  if (hasTrait(trait, "sun_back")) shot(0, s.aim + Math.PI, 1);
}

export function drawSaw(g: Game, b: Shot) {
  const a = Math.atan2(b.vy, b.vx);
  const angle = g.settings.reduceMotion ? a : g.time * 13;
  const d = 2 * b.r;
  g.fxs.draw("streak", "under", b.x, b.y, a, d*1.55, d*.75, 0xff5723, .76, .9);
  g.fxs.draw("wbRotor", "over", b.x, b.y, angle, d*1.24, d*1.24, 0xff7823, 1);
  g.fxs.draw("ring", "over", b.x, b.y, 0, d*.72, d*.72, 0xffec90, .94);
  g.fxs.draw("core", "over", b.x, b.y, -angle, d*.4, d*.4, 0xfff48a, 1);
}

/** 仅主轨的最近命中点放电。副轨和横轨不递归触发。 */
export function railVolley(g: Game, s: Seg, range: number, damage: number, area: number) {
  const { aim, x, y, superTrait: trait } = s;
  const zones = g.zones;
  const opt = { src: "arcrail", credit: gunCredit(s) };
  const dx = -Math.sin(aim), dy = Math.cos(aim);
  g.beam(x,y,aim,range,15*area,damage,0,opt, hit => {
    if (g.zones !== zones) return;
    const {x, y} = hit;
    g.fxs.ring(x,y,0x4eefff,6,59*area,.23);
    g.chain(hit, hasTrait(trait, "rail_chain") ? 6 : 3, damage*.45, opt.src, trait, area, opt.credit);
    if (g.zones !== zones) return;
    if (hasTrait(trait, "rail_cross")) {
      const span = 240 * area;
      g.beam(x-dx*span,y-dy*span,aim+Math.PI/2,span*2,13*area,damage*.6,0,opt);
    }
    if (g.zones === zones && hasTrait(trait, "rail_core")) {
      g.explode(x,y,86*area,damage*.55,opt.src,opt.credit);
    }
    if (g.zones === zones && hasTrait(trait, "rail_residue")) {
      zones.push({ x, y, kind: opt.src, credit: opt.credit, t: 1.5, r: 95*area, dps: damage*.35, color: "#74cdff" });
    }
  });
  if (hasTrait(trait, "rail_parallel")) for (const side of [-1,1]) {
    if (g.zones !== zones) break;
    g.beam(x+dx*side*33*area,y+dy*side*33*area,aim,range,9*area,damage*.35,0,opt);
  }
}

/** 先投中心弹，再向两翼展开。酸池从实际落地时开始计时。 */
export function acidSalvo(g: Game, s: Seg, target: {x:number; y:number}, damage: number, area: number) {
  const trait = s.superTrait;
  const dx = Math.cos(s.aim), dy = Math.sin(s.aim);
  const stride = 122 * area;
  const drop = (side: number, depth: number) => {
    const x = target.x + (dx*depth - dy*side)*stride;
    const y = target.y + (dy*depth + dx*side)*stride;
    const middle = !side && !depth;
    const duration = .13 + dist(s.x,s.y,x,y)/960 + .075*(Math.abs(side)+Math.abs(depth));
    g.zones.push({
      kind: "acidrain", x, y, t: duration, r: area*88, credit: gunCredit(s),
      color: WEAPONS.acidrain.color, superTrait: trait,
      blast: damage * (middle ? hasTrait(trait, "acid_focus") ? 1.8 : 1 : .65),
      dps: damage * (middle ? .45 : .25), airDrop: {x:s.x, y:s.y, duration},
    });
  };
  drop(0,0);
  for (const side of [-1,1]) {
    drop(side,0);
    if (hasTrait(trait, "acid_carpet")) drop(side*2,0);
    if (hasTrait(trait, "acid_cross")) drop(0,side);
  }
}

export function landAcid(g: Game, z: Zone) {
  const zones = g.zones;
  g.explode(z.x,z.y,z.r,z.blast!,z.kind,z.credit);
  if (g.zones !== zones) return;
  z.airDrop = undefined;
  z.blast = undefined;
  z.t = hasTrait(z.superTrait, "acid_persist") ? 4 : 2;
  g.fxs.ring(z.x,z.y,0xbafa61,6,z.r,.27);
}
