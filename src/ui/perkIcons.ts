const SVG = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">${inner}</svg>`;

const ICONS: Record<string, string> = {
  reservoir: SVG(`<path d="M12 2l9 4v6l-3 6-6 4-6-4-3-6V6zM7 9h10M7 13h10M10 17h4"/>`),
  recharge: SVG(`<path d="M12 2l9 4v6l-3 6-6 4-6-4-3-6V6zM13 6l-5 6h7l-5 6"/>`),
  medicTwin: SVG(`<path d="M2 6h3l2 4h3l2-4h3M7 5v4M5 7h4M9 14h3l2 4h4l2-4h2M16 13v4M14 15h4"/>`),
  repairYield: SVG(`<path d="M4 8l4-5h8l4 5v8l-4 5H8l-4-5zM12 7v10M7 12h10"/>`),
  salvage: SVG(`<path d="M4 4l5 5m11-5-5 5M4 20l5-5m11 5-5-5M12 7l5 5-5 5-5-5z"/>`),
  safety: SVG(`<path d="M2 12h6l3-6 3 12 3-6h5M5 5l-2 2v2M19 19l2-2v-2"/>`),
  power: SVG(`<polygon points="12 3 20 8 20 16 12 21 4 16 4 8"/>`),
  chill: SVG(`<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M20 13l-4 1 1 4M17 6l-1 4 4 1M7 18l1-4-4-1"/>`),
  rapid: SVG(`<path d="M4 8h10l3 4-3 4H4z"/><path d="M18 8v8"/>`),
  orbit: SVG(`<circle cx="12" cy="12" r="9"/><path d="M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3"/>`),
  eagle: SVG(`<circle cx="12" cy="12" r="7"/><path d="M12 5v4M12 15v4M5 12h4M15 12h4"/>`),
  tough: SVG(`<polygon points="12 2 20 5 20 13 12 22 4 13 4 5"/>`),
  regen: SVG(`<path d="M12 8v8M8 12h8"/><circle cx="12" cy="12" r="8"/>`),
  armor: SVG(`<polygon points="12 2 20 5 20 13 12 22 4 13 4 5"/><path d="M12 8v7"/>`),
  magnet: SVG(`<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 4h4v5H6zM14 4h4v5h-4z"/>`),
  agile: SVG(`<path d="M3 12h11"/><path d="M12 6l8 6-8 6"/>`),
  crit: SVG(`<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>`),
  scholar: SVG(`<polygon points="12 3 21 8 12 13 3 8"/><path d="M6 10v6c3 2 9 2 12 0v-6"/>`),
  greedy: SVG(`<polygon points="8 3 16 3 21 8 21 16 16 21 8 21 3 16 3 8"/><polygon points="12 7 16 12 12 17 8 12"/>`),
  harvest: SVG(`<polygon points="8 7 16 7 20 11 18 19 6 19 4 11"/><path d="M12 7V3h4"/>`),
  pierce: SVG(`<path d="M3 12h14"/><path d="M14 8l6 4-6 4"/>`),
  blast: SVG(`<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>`),
  vamp: SVG(`<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z"/>`),
  thorns: SVG(`<path d="M12 3v18M5 8l7 4 7-4M5 16l7-4 7 4"/>`),
  ram: SVG(`<polygon points="4 12 12 4 20 12 12 20"/>`),
  longbody: SVG(`<rect x="3" y="9" width="5" height="6"/><rect x="10" y="9" width="5" height="6"/><rect x="17" y="9" width="4" height="6"/>`),
  fasthand: SVG(`<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>`),
  toxic: SVG(`<path d="M9 3h6v4l5 10-2 4H6l-2-4 5-10V3z"/>`),
  multi: SVG(`<path d="M4 12h7"/><path d="M11 12l8-6M11 12l8 6"/>`),
  slot: SVG(`<rect x="4" y="4" width="16" height="16"/><path d="M12 8v8M8 12h8"/>`),
  dashInv: SVG(`<path d="M3 12h11"/><path d="M12 6l8 6-8 6"/><path d="M4 6v12"/>`),
  overheat: SVG(`<polygon points="12 3 18 10 18 16 14 21 10 21 6 16 6 10"/>`),
  ultpower: SVG(`<polygon points="12 2 15 9 22 9.5 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9.5 9 9"/>`),
  phoenix: SVG(`<path d="M12 20c6-4 8-8 6-13-3 2-4 2-6 0-2 2-3 2-6 0-2 5 0 9 6 13z"/>`),
  overlord: SVG(`<polygon points="4 16 8 6 12 12 16 6 20 16"/>`),
  ammo: SVG(`<rect x="8" y="3" width="8" height="18"/><path d="M8 8h8M8 13h8"/>`),
  nine: SVG(`<circle cx="12" cy="12" r="8"/><path d="M12 8v5"/>`),
  midas: SVG(`<polygon points="12 3 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9"/>`),
  thunder: SVG(`<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>`),
  drone: SVG(`<circle cx="12" cy="12" r="3"/><path d="M4 8h4M16 8h4M4 16h4M16 16h4"/>`),
};

function paint(svg: string, size: number): string {
  return svg
    .replace("<svg ", `<svg class="ico" aria-hidden="true" `)
    .replace(/width="24"/, `width="${size}"`)
    .replace(/height="24"/, `height="${size}"`);
}

export function perkIcon(id: string, size = 28): string {
  return paint(ICONS[id] || ICONS.power, size);
}

const PACT = SVG(`<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><circle cx="12" cy="12" r="2.6"/>`);

export function pactIcon(size = 28): string {
  return paint(PACT, size);
}
