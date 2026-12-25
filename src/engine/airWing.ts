import { isAirborne, WEAPONS, type AircraftId, type SynergyMods } from "../config/weapons";
import { TAU } from "../gameplay/math";
import type { Game, Seg } from "./Game";

export const ESCORT_ROUND = "#4ffff0";

/** 地面链条保留跟随轨迹，升空后的机身、挂架、炮口与索敌共用同一投影。 */
export function airPose(g: Game, s: Seg): Seg {
  if (!isAirborne(s.weaponId)) return s;
  const phase = g.run!.runT * 3.6 + s.id * 1.5;
  const lift = (s.weaponId === "carrier" ? 42 : 34) + (g.settings.reduceMotion ? 0 : Math.sin(phase) * 3);
  return { ...s, y: s.y - lift };
}

export function flightShadow(g: Game, base: Seg, air: Seg): void {
  const r = base.radius;
  g.fx.moveTo(base.x + r, base.y);
  for (let i = 1; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.fx.lineTo(base.x + r * Math.cos(a), base.y + r * Math.sin(a) * 0.52);
  }
  g.fx.closePath().fill({ color: 0x020714, alpha: 0.56 });
  const color = 0x54ecd5;
  for (const side of [-1, 1]) {
    const x = base.x + side * r * 0.63;
    g.fx.moveTo(x, base.y - 2).lineTo(x, air.y + 7).stroke({ color, width: 1.8, alpha: 0.34 });
    g.fx.moveTo(x - 3, base.y - 7).lineTo(x, base.y - 11).lineTo(x + 3, base.y - 7)
      .stroke({ color, width: 1.6, alpha: 0.9 });
  }
}

export function fireWing(g: Game, s: Seg, id: AircraftId, range: number, dmg: number, reach: number, syn: SynergyMods): boolean {
  const { x, y } = airPose(g, s);
  const t = g.nearest(x, y, range, id === "kestrel");
  if (!t) return false;
  const aim = s.aim = Math.atan2(t.y - y, t.x - x);
  const power = (s.mods?.variant ?? 2) - 2;
  const carrier = id === "carrier";
  const trait = carrier ? s.superTrait : undefined;
  const color = WEAPONS[id].color;
  if (id === "kestrel" || carrier) {
    const linked = id === "kestrel" && g.run!.triads.some(p => p.active && p.ev.a === id);
    for (const side of trait === "carrier_escort" ? [-3, -1, 1, 3] : [-1, 1]) {
      const offset = side * (carrier ? 8 : 5);
      g.spawnBullet(x - Math.sin(aim) * offset, y + Math.cos(aim) * offset, aim, {
        spd: 720, dmg: Math.abs(side) > 1 ? dmg * 0.65 : dmg, r: carrier ? 8 : 4, color: Math.abs(side) > 1 ? ESCORT_ROUND : color,
        superTrait: trait, alpha: 0.95, life: range / 720, src: id,
        pierce: carrier ? 4 : power, linked, arc: linked ? 1 : 0,
      });
      if (Math.abs(side) > 1) {
        g.fxs.emit("star", "over", x-Math.sin(aim)*offset+Math.cos(aim)*13, y+Math.cos(aim)*offset+Math.sin(aim)*13,
          { w0: 33, w1: 6, rot: aim, life: 0.18, color: 0x8bfffa });
      }
    }
  }
  if (id === "harrier" || carrier) {
    const radius = (carrier ? 106 : 72) * reach;
    const drop = (offset: number, r: number, blast: number, delay: number) =>
      g.zones.push({ kind: id, color, superTrait: trait, x: t.x - Math.sin(aim) * offset, y: t.y + Math.cos(aim) * offset, r, blast, t: delay, dps: 0 });
    drop(0, radius, dmg * (carrier ? 2.5 : 1), 0.42);
    if (power && !carrier) {
      for (const side of [-1, 1]) drop(side * radius * 0.6, radius * 0.65, dmg * 0.35 * power, 0.53);
    }
    if (trait === "carrier_carpet") {
      // 在投弹轴铺开两道平行的金色导航线，与敌方红色打击预警区分。
      const a = aim + Math.PI / 2;
      for (const side of [-1, 1]) {
        g.fxs.emit("beam", "under", t.x + Math.cos(aim)*side*18, t.y + Math.sin(aim)*side*18,
          { rot: a, w0: radius*0.6, w1: radius*2.1, h0: 7, h1: 3, color: 0xffd55e, life: 0.59, alpha: 0.71 });
      }
      for (const side of [-1, 1]) drop(side * radius * 0.75, radius * 0.75, dmg * 2.5 * 0.45, 0.56);
    }
  }
  if (id === "kite" || carrier) {
    const arc = trait === "carrier_chain", cage = trait === "carrier_cage";
    g.fxs.bolt(x, y, t.x, t.y, arc ? 0xb69aff : cage ? 0x69eaff : carrier ? 0xfff5b0 : 0xbac7ff, carrier ? 4.3 : 3);
    if (arc) {
      // 八路电网由首个命中点向外张开。跳跃本身仍由 chain 按实际命中的目标绘制。
      for (let i = 0; i < 8; i++) {
        const a = aim + i * TAU / 8;
        g.fxs.emit("wbVolt", "over", t.x+Math.cos(a)*20, t.y+Math.sin(a)*20, {
          rot: a, ax: 0, w0: 16, w1: g.settings.reduceMotion ? 20 : 54, h0: 13, h1: 21,
          life: 0.33, color: i % 2 ? 0xb481ff : 0xc9e3ff, alpha: 0.92,
        });
      }
    } else if (cage) {
      const size = 2.7 * (t.r + 13);
      g.fxs.emit("wbLock", "over", t.x, t.y, {
        w0: size * (g.settings.reduceMotion ? 1 : 1.58), w1: size, life: t.boss ? 0.36 : 1.2, color: 0x71f8ff,
      });
      g.fxs.emit("wbLock", "under", t.x, t.y, {
        rot: TAU / 12, vr: g.settings.reduceMotion ? 0 : -1, w0: size * 0.7, w1: size*1.2, life: 0.42, color: 0x36acff,
      });
    }
    g.hurtEnemy(t, dmg, { src: id, slow: power * 0.8, freeze: trait === "carrier_cage" ? 1.2 : 0, fromX: x, fromY: y, syn });
    g.chain(t, trait === "carrier_chain" ? 8 : carrier ? 4 : 2, dmg * (carrier ? 0.25 : 0.5), id);
  }
  return true;
}

export function drawAirStrike(g: Game, z: Game["zones"][number]): void {
  const size = z.kind === "carrier" ? 9 : 6;
  const y = z.y - (g.settings.reduceMotion ? 0 : 184 * z.t);
  const r = z.r * (0.2 + z.t * 1.2);
  if (z.superTrait === "carrier_carpet") {
    g.fxs.draw("wbLock", "under", z.x, z.y, 0, r*1.8, r*1.8, 0xffd83d, 0.82);
    g.fxs.draw("streak", "over", z.x, y, Math.PI / 2, g.settings.reduceMotion ? 20 : 50, 12, 0xffcc33, 0.85, 1);
    g.fxs.draw("wbPod", "body", z.x, y, Math.PI / 2, 31, 24, 0xffed91);
    return;
  }
  g.fxs.draw("ring", "under", z.x, z.y, 0, r * 2, r * 2, 0x63e9e2, 0.57);
  g.fx.moveTo(z.x, y - 18).lineTo(z.x, y).stroke({ color: 0xffcf58, alpha: 0.75, width: 3 });
  g.fx.moveTo(z.x - size, y - size).lineTo(z.x + size, y - size).lineTo(z.x, y + size).closePath()
    .fill({ color: 0xffdf77 }).stroke({ width: 1.8, color: 0x332741 });
}

/** 青色识别灯、两侧机械夹和实体雷盘只属于我方，避免与敌方的红色危险圈混淆。 */
export function drawMines(g: Game): void {
  for (const z of g.zones) {
    if (!z.kind.startsWith("mine:")) continue;
    const blink = g.settings.reduceMotion ? 0.8 : 0.72 + 0.26 * Math.sin(z.t * (z.t < 1 ? 23 : 7));
    g.sprites.put("mine" + g.sprites.idOf(z), "projectiles/mine_deployed", z.x, z.y, 0, 28, 1, true);
    g.fxs.draw("glow", "under", z.x, z.y, 0, 54, 43, 0x26ffd2, blink);
    for (const side of [-1, 1]) {
      const x = z.x + 16 * side;
      g.fx.moveTo(x - side * 5, z.y - 9).lineTo(x, z.y - 4).lineTo(x, z.y + 4).lineTo(x - side * 5, z.y + 9)
        .stroke({ color: 0x4effd7, width: 2.5, alpha: blink });
    }
  }
}
