import { hasTrait } from "../gameplay/superTraits";
import { ULT_CHARGE } from "../config/ultCharge";
import { acidSalvo, launchSaws, railVolley } from "./triadWeapons";
import { CLUSTER, DRAGON_VOLLEY, PLAGUE_BOSS_HIT } from "../config/ultimate";
import { gunCredit } from "../gameplay/damageLedger";
import { aimedTarget, impactPoint, type Sight } from "./fireControl";
import { fireStorm } from "./stormDragon";
import { iceBeams } from "./iceCluster";
export { scatterCluster } from "./iceCluster";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { feelOf } from "../config/juice";
import { dist, TAU } from "../gameplay/math";
import { collectSpore, lightRails, novaSatellite } from "./starPlague";
import type { Enemy, Game, Seg } from "./Game";

/** 两种毒环共享侵蚀。只有超级武器感染的目标能在死亡时留下毒雾。 */
export function toxicRing(g: Game, s: Seg, radius: number, dmg: number, src: "shockwave" | "plague", knock: number): void {
  const zones = g.zones, credit = gunCredit(s);
  const superRing = src === "plague";
  const trait = superRing ? s.superTrait : undefined;
  g.shockwaveFx(s.x, s.y, radius, feelOf("plague"), true);
  const still = g.settings.reduceMotion;
  const n = Math.round((superRing ? 12 : 6) * g.fxs.density);
  const color = hasTrait(trait, "plague_shield") ? 0x56edff : hasTrait(trait, "plague_charge") ? 0xffd163
    : hasTrait(trait, "plague_stack") ? 0xe79aff : hasTrait(trait, "plague_slow") ? 0x5dff94 : 0xb6ff62;
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n;
    const dx = Math.cos(a) * radius, dy = Math.sin(a) * radius;
    g.fxs.emit(hasTrait(trait, "plague_slow") ? "sporeWeb" : trait ? "sporeCell" : "bubble", "over",
      s.x + (still ? dx*0.77 : 0), s.y + (still ? dy*0.77 : 0), {
      vx: still ? 0 : dx*2, vy: still ? 0 : dy*2, rot: a + Math.PI/2, vr: still ? 0 : 2,
      w0: still ? 22 : 9, w1: superRing ? 30 : 15, life: 0.48, color,
    });
    // 紫绿双孢子一前一后射出，即使首轮清场也能看出是二次感染。
    if (hasTrait(trait, "plague_stack")) {
      g.fxs.emit("sporeCell", "over", s.x + (still ? dx*0.64 : 0), s.y + (still ? dy*0.64 : 0), {
        vx: still ? 0 : dx*1.82, vy: still ? 0 : dy*1.82, rot: a, vr: still ? 0 : -2,
        w0: 13, w1: 19, life: 0.49, delay: still ? 0 : 0.07, color: 0xb6ff62,
      });
    }
  }
  let hits = 0;
  let doubled = false;
  for (const e of g.enemies) {
    if (e.dead || dist(e.x, e.y, s.x, s.y) > radius + e.r) continue;
    hits++;
    if (superRing) collectSpore(g, s, e, hits);
    if (superRing || e.infection?.src !== "plague") {
      const reinfected = hasTrait(trait, "plague_stack") && e.infection && e.infection.t > 0;
      e.plagueStack = hasTrait(trait, "plague_stack") ? (reinfected ? 2 : 1) : undefined;
      if (reinfected) doubled = true;
      e.infection = { src, credit, t: 3, dps: dmg * (reinfected ? 1 : superRing ? 0.5 : 0.22) };
    }
    g.hurtEnemy(e, superRing && e.boss ? dmg * PLAGUE_BOSS_HIT : dmg, { src, credit, fromX: s.x, fromY: s.y, slow: hasTrait(trait, "plague_slow") && !e.boss ? 2 : 0 });
    if (zones !== g.zones) return; // 击杀首领后已换场，旧场的毒雾不可带入新场。
    // 本次施加菌丝以后才放大毒伤，Boss 不受行动限制也能获得易伤。
    if (hasTrait(trait, "plague_slow") && !e.dead) e.plagueSlowT = 2;
    g.knockEnemy(e, Math.atan2(e.y - s.y, e.x - s.x), knock);
  }
  if (doubled) g.fxs.emit("ring", "under", s.x, s.y, {
    w0: still ? radius*1.6 : 18, w1: radius*1.9, color, life: 0.5, delay: 0.11, alpha: 0.72,
  });
  if (hasTrait(trait, "plague_cloud")) {
    g.zones.push({ kind: "plague", credit, superTrait: trait, x: s.x, y: s.y, t: 2, r: radius * 0.55, dps: dmg * 0.35, color: "#b6ff62" });
  }
  if (g.run && hasTrait(trait, "plague_charge") && hits >= 3) {
    g.run.ult = Math.min(100, g.run.ult + ULT_CHARGE.spore);
    g.fxs.ring(s.x, s.y, 0xffd460, radius, 10, 0.45);
  }
  if (g.run && hasTrait(trait, "plague_shield") && hits) {
    const h = g.run.segs[0];
    const max = h.shieldMax ?? 0;
    h.shield = Math.min(max, (h.shield ?? 0) + max * Math.min(hits, 4) * 0.02);
    g.fxs.ring(h.x, h.y, 0x66eeff, 72, 20, 0.35);
  }
}

function starBeam(g: Game, s: Seg, lock: Enemy | null, range: number, dmg: number, reach: number, sight: Sight | null) {
  const target = lock ?? impactPoint(s,sight,s.aim,range);
  const { x, y, aim, superTrait: trait } = s;
  const zones = g.zones, credit = gunCredit(s);
  g.fxs.ring(target.x, target.y, 0xff82ed, 120 * reach, 12, 0.24);
  for (const sign of [-1, 1]) {
    const dx = x - Math.sin(aim) * sign * 32;
    const dy = y + Math.cos(aim) * sign * 32;
    if (hasTrait(trait, "star_parallel")) {
      g.beam(dx, dy, aim, range, 12 * reach, dmg * 0.35, 0, { src: "starbreaker", credit });
      if (zones !== g.zones) return;
      lightRails(g, dx, dy, aim, range);
    } else g.fxs.beam(dx, dy, aim, range, 5, 0xbf71ff, 0.34);
  }
  g.beam(x, y, aim, range, 27 * reach, dmg, 0, { src: "starbreaker", credit });
  if (zones !== g.zones) return;
  g.explode(target.x, target.y, 118 * reach, dmg * 0.35, "starbreaker", credit);
  if (zones !== g.zones) return;
  if (hasTrait(trait, "star_remnant")) {
    g.zones.push({ kind: "starbreaker", credit, x: target.x, y: target.y, r: 118 * reach, t: 2, dps: dmg * 0.35, color: "#e89dff" });
  }
  if (hasTrait(trait, "star_pull")) {
    const radius = 260 * reach;
    if (!g.settings.reduceMotion) g.fxs.ring(target.x, target.y, 0xc878ff, radius, 10, 0.4);
    // 固定在首次命中位置，主目标死亡或移动不影响这次坍缩。
    g.zones.push({ kind: "starbreaker", credit, superTrait: trait, x: target.x, y: target.y, r: 128 * reach,
      t: 0.4, dps: 0, blast: dmg * 0.6, color: "#c878ff" });
    for (const e of g.enemies) {
      const d = dist(e.x, e.y, target.x, target.y);
      if (e.dead || e.boss || d > radius) continue;
      // 坍缩替代光柱和爆炸的向外击退，近处敌人也必须朝爆心运动。
      e.kx = e.ky = 0;
      if (d > 0) g.knockEnemy(e, Math.atan2(target.y - e.y, target.x - e.x), Math.min(900, d * 7));
    }
  }
  if (hasTrait(trait, "star_mark") && lock) {
    if (!lock.dead) lock.starMarkT = 1.5;
    g.fxs.ring(target.x, target.y, 0xff5da2, 70, target.r, 0.4);
    g.fxs.emit("novaLock", "over", target.x, target.y, {
      w0: target.r * 2.7 + (g.settings.reduceMotion ? 30 : 100), w1: target.r * 2.7 + 29,
      color: 0xff67b4, life: 0.36, delay: lock.dead ? 0.1 : 0,
    });
  }
  if (hasTrait(trait, "star_satellite")) {
    const exclude = new Set(lock ? [lock.id] : []);
    for (let i = 0; i < 2; i++) {
      const other = g.nearest(target.x, target.y, 310 * reach, false, exclude);
      if (!other) break;
      exclude.add(other.id);
      g.fxs.bolt(target.x, target.y, other.x, other.y, 0xff82ed, 3);
      novaSatellite(g, target.x, target.y, other, reach);
      g.explode(other.x, other.y, 86 * reach, dmg * 0.4, "starbreaker", credit);
      if (zones !== g.zones) return;
    }
  }
}

/** 合体炮台走独立发射逻辑。伤害倍率、冷却、停火状态仍由 Game 和普通武器统一计算。 */
export function fireSuper(g: Game, s: Seg, id: WeaponId, target: Enemy | null, range: number, dmg: number, sight: Sight | null = null): boolean {
  const { x, y, aim, superTrait: trait } = s;
  const reach = g.globalArea();
  // 同一轮齐发只锁定一次，侧向弹也沿主炮射向选敌。
  const guided = id === "cluster" || hasTrait(trait, "dragon_seek");
  const guidedId = !guided || g.range ? undefined :
    sight ? aimedTarget(g, s, aim, range, 6, 0.48, true)?.id ?? -1 : target?.id;
  const shot = { src: id, credit: gunCredit(s), dmg, color: WEAPONS[id].color, alpha: 1, superTrait: trait, guidedId };
  switch (id) {
    case "sunwheel": {
      const focus = target ?? impactPoint(s,sight,aim,range);
      launchSaws(g,s,dist(s.x,s.y,focus.x,focus.y),range,dmg,reach);
      return true;
    }
    case "arcrail":
      railVolley(g,s,range,dmg,reach);
      return true;
    case "acidrain":
      acidSalvo(g,s,target ?? impactPoint(s,sight,aim,range),dmg,reach);
      return true;
    case "stormgun":
      fireStorm(g, s, range, dmg);
      return true;
    case "dragon": {
      const fireball = {
        ...shot, spd: 410, life: range / 410, r: 12, flame: true, aoe: 48 * reach,
        homing: hasTrait(trait, "dragon_seek"), burn: hasTrait(trait, "dragon_burn") ? 3 : 0,
      };
      const n = hasTrait(trait, "dragon_fan") ? 9 : DRAGON_VOLLEY;
      for (let i = 0; i < n; i++) g.spawnBullet(x, y, aim + (i - (n - 1) / 2) * 0.125, fireball);
      if (hasTrait(trait, "dragon_back")) {
        for (const side of [-1, 0, 1]) g.spawnBullet(x, y, aim + Math.PI + side * 0.18, fireball);
      }
      return true;
    }
    case "zero":
      iceBeams(g, s, target ?? impactPoint(s,sight,aim,range), range, dmg, reach);
      return true;
    case "cluster": {
      const twin = hasTrait(trait, "cluster_twin");
      for (const angle of twin ? [-0.72, 0.72] : [0]) {
        g.spawnBullet(x, y, aim + angle, {
          ...shot, color: angle < 0 ? "#54eefe" : shot.color, spd: 375, life: Math.max(2.6, range / 375 + 0.5), r: 12, homing: true, aoe: CLUSTER.blast * reach,
          dmg: twin ? dmg * 0.7 : dmg, burn: hasTrait(trait, "cluster_fire") ? 3 : 0,
        });
      }
      return true;
    }
    case "thousand": {
      // 八方刃阵扩展的是护身阵，折返攻击始终发出六片飞刃。
      const n = 6;
      const chillOnce = hasTrait(trait, "blade_frost") ? new Set<number>() : undefined;
      const returnChill = chillOnce ? new Set<number>() : undefined;
      const tone = hasTrait(trait, "blade_frost") ? 0x70ebff : hasTrait(trait, "blade_arc") ? 0x85adff : 0xd483ff;
      if (hasTrait(trait, "blade_vortex")) {
        g.fxs.emit("wbRotor", "under", x, y, { w0: 30, w1: 165, vr: g.settings.reduceMotion ? 0 : 4, life: 0.4, color: tone });
      } else g.fxs.ring(x, y, tone, 24, range, 0.35, trait ? 0.52 : 1);
      for (let i = 0; i < n; i++) {
        g.spawnBullet(x, y, aim + (i / n) * TAU, {
          ...shot, spd: 460, r: 16 * reach, life: Math.max(2.6, range / 200 + 1), pierce: 99, boomer: true, out: range, trav: 0, returnSegId: s.id,
          freeze: hasTrait(trait, "blade_frost") ? 0.7 : 0, chillOnce, returnChill, arc: hasTrait(trait, "blade_arc") ? 2 : 0,
        });
      }
      return true;
    }
    case "starbreaker":
      starBeam(g, s, target, range, dmg, reach, sight);
      return true;
    case "plague":
      toxicRing(g, s, range, dmg, id, 180);
      return true;
    default:
      return false;
  }
}
