import { CORE_HEAD } from "./chipIcons";
import { weaponGlyph } from "./weaponArt";

export type NeonIconId =
  | 'core-head'
  | 'seg-normal'
  | 'seg-guard'
  | 'armor-shield'
  | 'score-crystal'
  | 'repair-apple'
  | 'gold-coin'
  | 'snake-soul'
  | 'paralyzed'
  | 'repair-wrench'
  | 'fusion-3to1'
  | 'wp-pulse'
  | 'wp-shotgun'
  | 'wp-laser'
  | 'wp-missile'
  | 'wp-tesla'
  | 'wp-flamethrower'
  | 'wp-frost'
  | 'wp-sawblade'
  | 'wp-mine'
  | 'wp-sniper'
  | 'wp-boomerang'
  | 'wp-poison'
  | 'wp-plasma'
  | 'wp-swift'
  | 'wp-sawwing'
  | 'wp-maul'
  | 'wp-valkyrie'
  | 'wp-kestrel'
  | 'wp-harrier'
  | 'wp-kite'
  | 'wp-carrier'
  | 'wp-shockwave'
  | 'evo-gatling'
  | 'evo-dragon'
  | 'evo-zero'
  | 'evo-cluster'
  | 'evo-stormblade'
  | 'evo-starbreaker'
  | 'evo-sunwheel'
  | 'evo-arcrail'
  | 'evo-acidrain'
  | 'evo-plague'
  | 'res-superconduct'
  | 'res-detonate'
  | 'res-overload'
  | 'snake-neon'
  | 'snake-lava'
  | 'snake-thunder'
  | 'snake-frost'
  | 'snake-gold'
  | 'ctrl-pause'
  | 'ctrl-sound-on'
  | 'ctrl-sound-off'
  | 'ctrl-radar';

export const NEON_ICONS: Record<NeonIconId, string> = {
  'core-head': CORE_HEAD,
  'seg-normal': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="6 4 18 4 21 8 21 16 18 20 6 20 3 16 3 8" fill="currentColor" fill-opacity="0.14"/><polygon points="6 4 18 4 21 8 21 16 18 20 6 20 3 16 3 8"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  'seg-guard': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="5 3 19 3 22 7 22 17 19 21 5 21 2 17 2 7" fill="currentColor" fill-opacity="0.18"/><polygon points="5 3 19 3 22 7 22 17 19 21 5 21 2 17 2 7"/><polygon points="8 7 16 7 18 12 16 17 8 17 6 12"/></svg>`,
  'armor-shield': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 20 5 20 13 12 22 4 13 4 5" fill="currentColor" fill-opacity="0.16"/><polygon points="12 2 20 5 20 13 12 22 4 13 4 5"/><path d="M12 7v9M8.5 11h7"/></svg>`,
  'score-crystal': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 19 9 12 22 5 9" fill="currentColor" fill-opacity="0.18"/><polygon points="12 2 19 9 12 22 5 9"/><path d="M5 9h14M12 2l2 7-2 13"/></svg>`,
  'repair-apple': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="8 7 16 7 20 11 18 19 14 21 10 21 6 19 4 11" fill="currentColor" fill-opacity="0.18"/><polygon points="8 7 16 7 20 11 18 19 14 21 10 21 6 19 4 11"/><path d="M12 7V3h4M12 11v6M9 14h6"/></svg>`,
  'gold-coin': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="8 3 16 3 21 8 21 16 16 21 8 21 3 16 3 8" fill="currentColor" fill-opacity="0.18"/><polygon points="8 3 16 3 21 8 21 16 16 21 8 21 3 16 3 8"/><polygon points="12 7 16 12 12 17 8 12"/></svg>`,
  'snake-soul': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9" fill="currentColor" fill-opacity="0.2"/><polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9"/></svg>`,
  'paralyzed': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 3 22 20 2 20" fill="currentColor" fill-opacity="0.2"/><polygon points="12 3 22 20 2 20"/><path d="M13 8l-3 5h4l-2 4"/></svg>`,
  'repair-wrench': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M14.5 4.5a4.5 4.5 0 0 0-5.4 5.9L4 15.5 8.5 20l5.1-5.1a4.5 4.5 0 0 0 5.9-5.4l-2.8 2.8-2.8-2.8 2.8-2.8z" fill="currentColor" fill-opacity="0.16"/><path d="M14.5 4.5a4.5 4.5 0 0 0-5.4 5.9L4 15.5 8.5 20l5.1-5.1a4.5 4.5 0 0 0 5.9-5.4l-2.8 2.8-2.8-2.8 2.8-2.8z"/></svg>`,
  'fusion-3to1': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><rect x="3" y="4" width="5" height="5"/><rect x="3" y="15" width="5" height="5"/><rect x="9" y="9.5" width="4" height="5"/><path d="M8 6.5h4l3 3.5M8 17.5h4l3-3.5"/><polygon points="16 7 21 12 16 17" fill="currentColor" fill-opacity="0.24"/><polygon points="16 7 21 12 16 17"/></svg>`,
  'wp-pulse': weaponGlyph("blaster"),
  'wp-shotgun': weaponGlyph("shotgun"),
  'wp-laser': weaponGlyph("laser"),
  'wp-missile': weaponGlyph("missile"),
  'wp-tesla': weaponGlyph("tesla"),
  'wp-flamethrower': weaponGlyph("flamer"),
  'wp-frost': weaponGlyph("frost"),
  'wp-sawblade': weaponGlyph("blade"),
  'wp-mine': weaponGlyph("mine"),
  'wp-sniper': weaponGlyph("sniper"),
  'wp-boomerang': weaponGlyph("boomerang"),
  'wp-poison': weaponGlyph("poison"),
  'wp-plasma': weaponGlyph("plasma"),
  'wp-swift': weaponGlyph("swift"),
  'wp-sawwing': weaponGlyph("sawwing"),
  'wp-maul': weaponGlyph("maul"),
  'wp-valkyrie': weaponGlyph("valkyrie"),
  'wp-kestrel': weaponGlyph("kestrel"),
  'wp-harrier': weaponGlyph("harrier"),
  'wp-kite': weaponGlyph("kite"),
  'wp-carrier': weaponGlyph("carrier"),
  'wp-shockwave': weaponGlyph("shockwave"),
  'evo-gatling': weaponGlyph("stormgun"),
  'evo-dragon': weaponGlyph("dragon"),
  'evo-zero': weaponGlyph("zero"),
  'evo-cluster': weaponGlyph("cluster"),
  'evo-stormblade': weaponGlyph("thousand"),
  'evo-starbreaker': weaponGlyph("starbreaker"),
  'evo-sunwheel': weaponGlyph("sunwheel"),
  'evo-arcrail': weaponGlyph("arcrail"),
  'evo-acidrain': weaponGlyph("acidrain"),
  'evo-plague': weaponGlyph("plague"),
  'res-superconduct': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 12h5l3-6 2 12 3-6h5"/><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>`,
  'res-detonate': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 15 8 22 9 17 14 19 21 12 17 5 21 7 14 2 9 9 8" fill="currentColor" fill-opacity="0.24"/><polygon points="12 2 15 8 22 9 17 14 19 21 12 17 5 21 7 14 2 9 9 8"/></svg>`,
  'res-overload': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="3 8 11 8 13 12 11 16 3 16" fill="currentColor" fill-opacity="0.2"/><polygon points="3 8 11 8 13 12 11 16 3 16"/><polygon points="13 8 21 8 21 16 13 16 11 12" fill="currentColor" fill-opacity="0.2"/><polygon points="13 8 21 8 21 16 13 16 11 12"/></svg>`,
  'snake-neon': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 21 8 18 20 12 22 6 20 3 8" fill="currentColor" fill-opacity="0.18"/><polygon points="12 2 21 8 18 20 12 22 6 20 3 8"/><path d="M7 10l4 2-4 2M17 10l-4 2 4 2"/></svg>`,
  'snake-lava': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 21 7 20 18 12 22 4 18 3 7" fill="currentColor" fill-opacity="0.2"/><polygon points="12 2 21 7 20 18 12 22 4 18 3 7"/><path d="M8 9l4 4 4-4M9 16h6"/></svg>`,
  'snake-thunder': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 21 9 17 21 7 21 3 9" fill="currentColor" fill-opacity="0.18"/><polygon points="12 2 21 9 17 21 7 21 3 9"/><path d="M13 6l-4 6h4l-2 6"/></svg>`,
  'snake-frost': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 20 6 20 18 12 22 4 18 4 6" fill="currentColor" fill-opacity="0.18"/><polygon points="12 2 20 6 20 18 12 22 4 18 4 6"/><path d="M12 6v12M7 9l10 6M17 9L7 15"/></svg>`,
  'snake-gold': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="3 18 5 7 10 11 12 4 14 11 19 7 21 18" fill="currentColor" fill-opacity="0.22"/><polygon points="3 18 5 7 10 11 12 4 14 11 19 7 21 18"/><line x1="4" y1="21" x2="20" y2="21"/></svg>`,
  'ctrl-pause': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  'ctrl-sound-on': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19" fill="currentColor" fill-opacity="0.18"/><polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/></svg>`,
  'ctrl-sound-off': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/><path d="M16 9l6 6M22 9l-6 6"/></svg>`,
  'ctrl-radar': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/></svg>`,
};
