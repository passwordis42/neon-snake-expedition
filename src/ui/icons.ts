import type { SegKind } from "../config/segments";
import type { SnakeId } from "../config/snakes";
import type { WeaponId } from "../config/weapons";
import { NEON_ICONS, type NeonIconId } from "./neonIcons";

export type { NeonIconId };
export { NEON_ICONS };

const ALIAS: Record<string, NeonIconId | "lock" | "dash" | "coil" | "ult"> = {
  soul: "snake-soul",
  gold: "gold-coin",
  hp: "armor-shield",
  pause: "ctrl-pause",
  sound: "ctrl-sound-on",
  mute: "ctrl-sound-off",
  shop: "gold-coin",
  crate: "fusion-3to1",
  apple: "repair-apple",
  portal: "ctrl-radar",
  altar: "score-crystal",
  bug: "paralyzed",
  dash: "dash",
  coil: "coil",
  ult: "ult",
  weapon: "wp-pulse",
  repair: "repair-wrench",
  fuse: "fusion-3to1",
  lock: "lock",
};

const EXTRA: Record<"lock" | "dash" | "coil" | "ult", string> = {
  lock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
  coil: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d="M12 12a2 2 0 1 1 2 2 5 5 0 1 1 3-5 8 8 0 1 1-5-5"/></svg>`,
  dash: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 12h11"/><path d="M12 6l8 6-8 6"/></svg>`,
  ult: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 15 9 22 9.5 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9.5 9 9" fill="currentColor" fill-opacity="0.2"/><polygon points="12 2 15 9 22 9.5 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9.5 9 9"/></svg>`,
};

export const WEAPON_ICON: Record<WeaponId, NeonIconId> = {
  blaster: "wp-pulse",
  shotgun: "wp-shotgun",
  laser: "wp-laser",
  missile: "wp-missile",
  tesla: "wp-tesla",
  flamer: "wp-flamethrower",
  frost: "wp-frost",
  blade: "wp-sawblade",
  mine: "wp-mine",
  sniper: "wp-sniper",
  boomerang: "wp-boomerang",
  poison: "wp-poison",
  plasma: "wp-plasma",
  swift: "wp-swift",
  sawwing: "wp-sawwing",
  maul: "wp-maul",
  valkyrie: "wp-valkyrie",
  kestrel: "wp-kestrel",
  harrier: "wp-harrier",
  kite: "wp-kite",
  carrier: "wp-carrier",
  shockwave: "wp-shockwave",
  stormgun: "evo-gatling",
  dragon: "evo-dragon",
  zero: "evo-zero",
  cluster: "evo-cluster",
  thousand: "evo-stormblade",
  starbreaker: "evo-starbreaker",
  sunwheel: "evo-sunwheel",
  arcrail: "evo-arcrail",
  acidrain: "evo-acidrain",
  plague: "evo-plague",
};

export const SNAKE_ICON: Record<SnakeId, NeonIconId> = {
  neon: "snake-neon",
  ember: "snake-lava",
  volt: "snake-thunder",
  frost: "snake-frost",
  midas: "snake-gold",
};

function paint(svg: string, size: number): string {
  return svg
    .replace("<svg ", `<svg class="ico" aria-hidden="true" `)
    .replace(/width="24"/, `width="${size}"`)
    .replace(/height="24"/, `height="${size}"`);
}

export function svgIcon(name: string, size = 18): string {
  const mapped = ALIAS[name] || name;
  if (mapped === "lock" || mapped === "coil" || mapped === "dash" || mapped === "ult") return paint(EXTRA[mapped], size);
  const id = mapped as NeonIconId;
  return paint(NEON_ICONS[id] || NEON_ICONS["wp-pulse"], size);
}

export function weaponIcon(id: WeaponId, size = 18): string {
  return svgIcon(WEAPON_ICON[id], size);
}

export function snakeIcon(id: SnakeId, size = 18): string {
  return svgIcon(SNAKE_ICON[id], size);
}

export function segIcon(kind: SegKind, weaponId: WeaponId | null, size = 18): string {
  if (kind === "head") return svgIcon("core-head", size);
  if (kind === "heavy") return svgIcon("seg-guard", size);
  if (kind === "ultimate" && weaponId) return weaponIcon(weaponId, size);
  if ((kind === "weapon" || kind === "ultimate") && weaponId) return weaponIcon(weaponId, size);
  return svgIcon("seg-normal", size);
}

export function synergyIcon(kind: "superconduct" | "detonate" | "overload", size = 16): string {
  if (kind === "superconduct") return svgIcon("res-superconduct", size);
  if (kind === "detonate") return svgIcon("res-detonate", size);
  return svgIcon("res-overload", size);
}
