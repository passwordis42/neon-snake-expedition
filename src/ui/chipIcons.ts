import type { ChipId } from "../config/chips";
import type { BranchDef } from "../config/branches";

const SVG = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">${inner}</svg>`;

export const CHIP_ICONS: Record<ChipId, string> = {
  ram_volley: SVG(`<polygon points="8 3 16 3 21 8 21 16 16 21 8 21 3 16 3 8"/><path d="M7 12h10M12 7v10"/>`),
  ram_breaker: SVG(`<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>`),
  ram_siphon: SVG(`<polygon points="8 3 16 3 21 8 21 16 16 21 8 21 3 16 3 8"/><path d="M12 8v8M8 12h8"/>`),
  ram_shock: SVG(`<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>`),
  last_stand: SVG(`<polygon points="12 3 21 20 3 20"/><path d="M12 9v5M12 17h.01"/>`),
  heavy_shield: SVG(`<polygon points="12 2 20 5 20 13 12 22 4 13 4 5"/><path d="M12 8v7"/>`),
  auto_nanobot: SVG(`<rect x="5" y="7" width="14" height="10"/><path d="M9 7V4h6v3M8 12h8"/>`),
  explode_normal: SVG(`<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>`),
  quick_reboot: SVG(`<path d="M4 12a8 8 0 1 0 3-6"/><path d="M4 4v5h5"/>`),
  subgun_pierce: SVG(`<path d="M3 12h14"/><path d="M14 8l6 4-6 4"/>`),
  early_fuse: SVG(`<rect x="3" y="4" width="5" height="5"/><rect x="3" y="15" width="5" height="5"/><polygon points="14 7 21 12 14 17"/>`),
  overclock_amp: SVG(`<path d="M4 16l5-8 4 5 7-9"/><path d="M4 20h16"/>`),
  tail_blade: SVG(`<path d="M4 18c6-2 8-8 8-14 4 6 6 10 8 14"/><path d="M6 14l4 2"/>`),
  bounty_magnet: SVG(`<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 4h4v5H6zM14 4h4v5h-4z"/>`),
  dash_emp: SVG(`<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>`),
  apple_surge: SVG(`<polygon points="8 7 16 7 20 11 18 19 6 19 4 11"/><path d="M12 7V3h4"/>`),
  synergy_boost: SVG(`<circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/>`),
  ult_refund: SVG(`<polygon points="12 2 15 9 22 9.5 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9.5 9 9"/>`),
};

export const BRANCH_ICONS: Record<BranchDef["icon"], string> = {
  pierce: SVG(`<path d="M3 12h14"/><path d="M14 8l6 4-6 4"/>`),
  split: SVG(`<path d="M4 12h7"/><path d="M11 12l8-6M11 12l8 6"/>`),
  range: SVG(`<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>`),
  crit: SVG(`<circle cx="12" cy="12" r="7"/><path d="M12 5v4M12 15v4M5 12h4M15 12h4"/>`),
  rapid: SVG(`<path d="M4 8h10l3 4-3 4H4z"/><path d="M18 8v8"/>`),
  power: SVG(`<polygon points="12 3 20 8 20 16 12 21 4 16 4 8"/>`),
  aoe: SVG(`<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>`),
  slow: SVG(`<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>`),
  burn: SVG(`<polygon points="12 3 18 10 18 16 14 21 10 21 6 16 6 10"/>`),
};

function paint(svg: string, size: number): string {
  return svg
    .replace("<svg ", `<svg class="ico" aria-hidden="true" `)
    .replace(/width="24"/, `width="${size}"`)
    .replace(/height="24"/, `height="${size}"`);
}

export function chipIcon(id: ChipId, size = 18): string {
  return paint(CHIP_ICONS[id], size);
}

export function branchIcon(kind: BranchDef["icon"], size = 18): string {
  return paint(BRANCH_ICONS[kind], size);
}
