// R3-R5 Sets, Tactical Skills Q/E, Elite Affixes, Routes, Events, Heat & Presets (24 SVGs, 24x24, 2px stroke, 0 Emoji)
export type R34IconId =
  | 'set_kinetic'
  | 'set_melee'
  | 'set_elemental'
  | 'set_pierce'
  | 'set_blast'
  | 'skill_overclock_q'
  | 'skill_shield_pulse_e'
  | 'affix_frenzy'
  | 'affix_split'
  | 'affix_shield'
  | 'affix_gravity'
  | 'route_elite'
  | 'route_repair'
  | 'route_blackmarket'
  | 'route_rift'
  | 'event_airdrop'
  | 'event_overload'
  | 'event_bounty'
  | 'event_emp_storm'
  | 'event_repair_swarm'
  | 'heat_flame'
  | 'preset_vanguard'
  | 'preset_balanced'
  | 'preset_sniper'
;

export const R34_ICONS: Record<R34IconId, string> = {
  'set_kinetic': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M3 7h10l3 2-3 2H3z" fill="currentColor" fill-opacity="0.22"/><path d="M5 13h12l4 2-4 2H5z" fill="currentColor" fill-opacity="0.22"/><line x1="17" y1="9" x2="21" y2="9"/></svg>`,
  'set_melee': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 20 6 20 13 12 22 4 13 4 6" fill="currentColor" fill-opacity="0.18"/><path d="M8 15l8-8M14 7h2v2"/></svg>`,
  'set_elemental': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 3 15 8 9 8" fill="currentColor" fill-opacity="0.28"/><polygon points="5 15 8 20 2 20" fill="currentColor" fill-opacity="0.28"/><polygon points="19 15 22 20 16 20" fill="currentColor" fill-opacity="0.28"/><path d="M12 8v4l-5 3M12 12l5 3"/></svg>`,
  'set_pierce': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><line x1="2" y1="12" x2="21" y2="12"/><polygon points="16 7 22 12 16 17" fill="currentColor" fill-opacity="0.25"/><line x1="7" y1="5" x2="7" y2="19" stroke-dasharray="3 2"/><line x1="12" y1="5" x2="12" y2="19" stroke-dasharray="3 2"/></svg>`,
  'set_blast': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 14.5 8 21 6 16.5 11.5 22 16 15 16 12 22 9 16 2 16 7.5 11.5 3 6 9.5 8" fill="currentColor" fill-opacity="0.22"/><circle cx="12" cy="12" r="2.2"/></svg>`,
  'skill_overclock_q': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="4 17 12 3 20 17" fill="currentColor" fill-opacity="0.18"/><path d="M13 8l-3 5h4l-2 5"/><line x1="3" y1="21" x2="21" y2="21"/></svg>`,
  'skill_shield_pulse_e': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 20 5 20 13 12 22 4 13 4 5" fill="currentColor" fill-opacity="0.2"/><path d="M8 12h8M12 8v8"/><circle cx="12" cy="12" r="9" stroke-dasharray="3 3" stroke-opacity="0.6"/></svg>`,
  'affix_frenzy': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 17l5-10 3 5 4-8 4 13z" fill="currentColor" fill-opacity="0.25"/><line x1="3" y1="20" x2="21" y2="20"/></svg>`,
  'affix_split': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><line x1="3" y1="12" x2="11" y2="12"/><path d="M11 12l8-6M11 12h9M11 12l8 6"/><polygon points="18 4 21 6 19 9" fill="currentColor"/><polygon points="19 10 22 12 19 14" fill="currentColor"/><polygon points="18 15 21 18 19 20" fill="currentColor"/></svg>`,
  'affix_shield': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 3 19 7 19 17 12 21 5 17 5 7" fill="currentColor" fill-opacity="0.22"/><polygon points="12 7 15.5 9 15.5 15 12 17 8.5 15 8.5 9"/></svg>`,
  'affix_gravity': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.35"/><circle cx="12" cy="12" r="8" stroke-dasharray="4 3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`,
  'route_elite': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 21 8 18 20 6 20 3 8" fill="currentColor" fill-opacity="0.2"/><path d="M8 10l2.5 2L8 14M16 10l-2.5 2L16 14M9 17h6"/></svg>`,
  'route_repair': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><rect x="4" y="5" width="16" height="14" fill="currentColor" fill-opacity="0.16"/><path d="M12 8v8M8 12h8M7 5V3h10v2"/></svg>`,
  'route_blackmarket': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="6 4 18 4 21 9 12 21 3 9" fill="currentColor" fill-opacity="0.2"/><line x1="3" y1="9" x2="21" y2="9"/><path d="M9 9l3 12 3-12"/></svg>`,
  'route_rift': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 18 12 12 22 6 12" fill="currentColor" fill-opacity="0.24"/><path d="M12 6v12M8 12h8"/><circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/></svg>`,
  'event_airdrop': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><path d="M4 9a8 8 0 0 1 16 0z" fill="currentColor" fill-opacity="0.2"/><path d="M6 9l6 6 6-6"/><rect x="8" y="15" width="8" height="6" fill="currentColor" fill-opacity="0.25"/></svg>`,
  'event_overload': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="13 2 4 14 11 14 10 22 20 10 13 10" fill="currentColor" fill-opacity="0.25"/></svg>`,
  'event_bounty': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><circle cx="12" cy="12" r="7" fill="currentColor" fill-opacity="0.14"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>`,
  'event_emp_storm': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><circle cx="12" cy="12" r="9" stroke-dasharray="4 2"/><path d="M4 4l4 4M20 4l-4 4M4 20l4-4M20 20l-4-4"/><polygon points="12 8 15 12 12 16 9 12" fill="currentColor" fill-opacity="0.3"/></svg>`,
  'event_repair_swarm': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="7 4 11 4 13 7 11 10 7 10 5 7" fill="currentColor" fill-opacity="0.22"/><polygon points="13 14 17 14 19 17 17 20 13 20 11 17" fill="currentColor" fill-opacity="0.22"/><path d="M15 6h5M17.5 3.5v5M5 17h4"/></svg>`,
  'heat_flame': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="12 2 18 9 17 17 12 22 7 17 6 9" fill="currentColor" fill-opacity="0.22"/><polygon points="12 9 15 13 12 18 9 13" fill="currentColor" fill-opacity="0.4"/></svg>`,
  'preset_vanguard': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><polygon points="4 6 12 6 16 12 12 18 4 18 8 12" fill="currentColor" fill-opacity="0.24"/><path d="M14 6l6 6-6 6"/></svg>`,
  'preset_balanced': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><rect x="3" y="9" width="4" height="6" fill="currentColor" fill-opacity="0.25"/><rect x="10" y="7" width="4" height="10" fill="currentColor" fill-opacity="0.25"/><rect x="17" y="9" width="4" height="6" fill="currentColor" fill-opacity="0.25"/></svg>`,
  'preset_sniper': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"><line x1="3" y1="12" x2="15" y2="12"/><circle cx="17" cy="12" r="4" fill="currentColor" fill-opacity="0.2"/><path d="M17 5v3M17 16v3"/></svg>`,
};
