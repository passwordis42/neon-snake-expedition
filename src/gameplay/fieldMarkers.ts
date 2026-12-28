import { ALTAR } from "./altar";
import { TRAIT_RADIUS, eligibleGuns } from "./traitStation";
import { bayLabel } from "./repairBay";
import { CHIPS } from "../config/chips";
import { RARITY } from "../config/perks";
import { POCKETS } from "../config/campaign";
import { RIFT } from "./pocketFlow";
import { VISUAL } from "../config/r15";
import { EVENT_RULES } from "../config/r4";
import type { Game } from "../engine/Game";
import type { ScreenBox } from "./camera";

const labels = {
  sideCoins: ["侧路金币", "#ffdc66", 18],
  magnet: ["全场磁铁", "#ffe177", VISUAL.magnetWidth / 2],
  apple: ["回血苹果", "#66ffac", VISUAL.appleWidth / 2],
  crate: ["武器箱", "#ffda36", VISUAL.crateWidth / 2],
  drop: [`装备空投 · 停留${EVENT_RULES.dropHold}秒`, "#80fff1", 36],
  supply: ["补给站", "#7dff9a", 61],
  trait: ["特性站", "#dfb2ff", TRAIT_RADIUS],
  repair: ["修复站", "#7dff9a", 36],
  relic: ["芯片", "#e4b3ff", VISUAL.relicWidth / 2],
  portal: ["异界入口", "#8beaff", RIFT.radius],
  altar: ["神秘祭坛", "#ffcf54", ALTAR.radius],
  capacitor: ["靠近蓄电", "#8af6ff", 42],
  frostpillar: ["靠近清弹", "#c1f3ff", 42],
} as const;

type Kind = keyof typeof labels;
type Point = { x: number; y: number };
interface Target extends Point {
  kind: Kind;
  text: string;
  color?: string;
  distance: number;
}

export interface FieldMarker extends Point {
  kind: Kind;
  text: string;
  color: string;
  above: boolean;
  width: number;
  height: number;
  pinX: number;
  scale: number;
  alpha: number;
}

type Scene = Pick<Game, "run" | "state" | "phase" | "pickups" | "altars" | "portals" | "liveEvent" | "gizmos" |
  "station" | "traitPad" | "repairPad" | "cam" | "camPad" | "zoom" | "viewW" | "viewH" | "settings" | "bullets" | "strikes" | "enemies">;

/** 只标实际可触发的物件。黑市地标只表示路线，金币与经验等密集掉落不显示文字。 */
function visibleTargets(g: Scene, head: Point): Target[] {
  const items: Target[] = [];
  function add(kind: Kind, p: Point, title: string = labels[kind][0], color?: string) {
    if (Math.abs(p.x - g.cam.x) * g.zoom > g.viewW / 2 || Math.abs(p.y - g.cam.y) * g.zoom > g.viewH / 2) return;
    const distance = Math.hypot(p.x - head.x, p.y - head.y);
    if ((kind === "capacitor" || kind === "frostpillar") && distance > 245) return;
    if (kind === "crate" && items.some((t) => t.kind === kind && t.x === p.x && t.y === p.y)) return;
    items.push({ x: p.x, y: p.y, kind, text: title, color, distance });
  }
  const side = g.run?.wave===0 && g.pickups.find(p=>p.sideCoin && !p.pull);
  if(side)add("sideCoins",side);
  for (const p of g.pickups) {
    if (p.kind === "apple" || p.kind === "magnet") add(p.kind, p);
    else if (p.kind === "crate" || p.kind === "relic") {
      add(p.kind, p, p.chip ? RARITY[p.chip.grade].name + " · " + CHIPS[p.chip.id].name : undefined, p.chip && RARITY[p.chip.grade].color);
    }
  }
  if (g.phase === "rest" || g.phase === "return") add("supply", g.station, g.run?.pendingRift ? "盘踞进入" + POCKETS[g.run.pendingRift].name : "开始下一波");
  if (g.traitPad && g.run) {
    const ready=eligibleGuns(g.run).length>0;
    add("trait", g.traitPad, ready ? "特性站 · 进入升级" : "特性点已存 · 待合体", ready ? undefined : "#bba8cf");
  }
  if (g.repairPad && g.run) add("repair", g.repairPad, bayLabel(g.run, g.repairPad));
  if (g.liveEvent?.id === "orbital_drop" && !g.liveEvent.done && !g.liveEvent.failed) add("drop", g.liveEvent);
  for (const portal of g.portals) if (portal.life > 0) add("portal", portal, POCKETS[portal.type].name + " · 盘踞进入");
  for (const altar of g.altars) if (altar.life > 0) add("altar", altar);
  for (const m of g.gizmos) {
    if (m.phase === "idle" && m.cd <= 0 && (m.kind === "capacitor" || m.kind === "frostpillar")) add(m.kind, m);
  }
  const priority = (k: Kind) => k === "crate" || k === "altar" ? 0 : k === "magnet" || k === "drop" || k === "supply" || k === "trait" ? 1 : k === "capacitor" || k === "frostpillar" ? 3 : 2;
  return items.sort((a, b) => priority(a.kind) - priority(b.kind) || a.distance - b.distance);
}

/** 以屏幕像素做排布，再换回世界坐标。文字与小三角保持恒定屏幕尺寸，尖端对准物件。 */
export function planFieldMarkers(g: Scene, hud: readonly ScreenBox[] = []): FieldMarker[] {
  const head = g.run?.segs[0];
  if (!head || !g.run || (g.state !== "play" && g.state !== "pause")) return [];
  const { viewW: w, viewH: h, zoom: z, cam, camPad } = g;
  const narrow = w < 680 || h <= 480;
  const scale = narrow ? 0.87 : 1;
  const occupied: ScreenBox[] = [...hud];
  const result: FieldMarker[] = [];
  const targets = visibleTargets(g, head);
  const sx = (p: Point) => (p.x - cam.x) * z + w / 2;
  const sy = (p: Point) => (p.y - cam.y) * z + h / 2;
  // 首领部件和补给会成堆掉落苹果。优先标最近的一颗，避免遮住相邻的弹道。
  const apples: Point[] = [];
  let full = 0, fullApples = 0;
  nextTarget: for (const p of targets) {
    const apple = p.kind === "apple";
    const primary = p.kind === "crate" || p.kind === "altar" || apple;
    if (apple && apples.some(o => Math.hypot(o.x - p.x, o.y - p.y) * z < 40 * scale)) continue;
    const [, color, radius] = labels[p.kind];
    const x = sx(p), y = sy(p);
    const bob = primary && !g.settings.reduceMotion ? 2 * Math.sin(g.run.runT * 3.4) : 0;
    const gap = radius * z + 5;
    const canLabel = full < (narrow ? 3 : 6) && (!apple || fullApples < (narrow ? 1 : 2));
    // 密集掉落的远端保留小箭头，优先留字给武器箱与最近的目标。
    for (const compact of canLabel ? [false, true] : [true]) {
      const width = compact ? 19 : apple || p.kind === "altar" ? 92 : primary ? 79 : 18 + p.text.length * 13;
      const height = compact ? (apple ? 24 : 13) : primary ? 35 : 30;
      // 竖屏第一只武器箱紧贴右侧。标牌可往内偏，箭头留在箱子上方。
      // 只取左、中、右三个锚点，避免镜头移动时反复烘焙贴图。
      const half = width * scale / 2;
      let pinX = width / 2;
      if (primary && !compact) {
        if (x - half < 2) pinX = 12;
        else if (x + half > w - 2) pinX = width - 12;
      }
      const tipX = compact ? Math.max(half + 2, Math.min(x, w - half - 2)) : x;
      const left = tipX - pinX * scale, right = left + width * scale;
      if (left < 2 || right > w - 2) continue;
      for (const above of [true, false]) {
        const sign = above ? -1 : 1;
        const tip = y + sign * gap;
        const top = tip - (above ? height * scale : 0) - 2;
        const bottom = tip + (above ? 0 : height * scale) + 2;
        if (top < 4 || bottom > h - Math.max(4, camPad.bottom)) continue;
        if (bottom > h - 160 && (left < camPad.left || right > w - camPad.right)) continue;
        if (occupied.some((b) => left < b.right + 3 && right > b.left - 3 && top < b.bottom + 3 && bottom > b.top - 3)) continue;
        const covers = (o: Point, r: number) => sx(o) > left - r * z && sx(o) < right + r * z && sy(o) + r * z > top && sy(o) - r * z < bottom;
        if (covers(head, 32) || targets.some((o) => o !== p && covers(o, labels[o.kind][2] * 0.75))) continue;
        // 危险物在移动时降低标记透明度，避免标签随每颗子弹来回翻转。
        const danger = g.bullets.some((b) => b.enemy && covers(b, b.r + 3)) ||
          g.strikes.some((s) => s.delay <= 0 && covers(s, s.r)) ||
          g.enemies.some((e) => !e.dead && covers(e, e.r));
        occupied.push({ left, right, top, bottom });
        result.push({ kind: p.kind, text: compact ? "" : p.text, color: p.color ?? color, above, width, height, pinX,
          x: p.x + (tipX - x) / z, y: p.y + sign * (gap + bob) / z, scale: scale / z, alpha: danger ? 0.32 : 1 });
        if (apple) {
          apples.push(p);
          if (!compact) fullApples++;
        }
        if (!compact) full++;
        continue nextTarget;
      }
    }
  }
  return result;
}
