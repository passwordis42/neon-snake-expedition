import fs from "node:fs";
import path from "node:path";

const root = path.resolve("public/assets");
const out = [];

function walk(dir, prefix = "") {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (fs.statSync(full).isDirectory()) walk(full, rel);
    else if (/\.(png|webp)$/i.test(name)) out.push(rel.replaceAll("\\", "/"));
  }
}

walk(root);
const v2Slots = [
  "enemies/grunt", "enemies/runner", "enemies/shooter", "enemies/splitter", "enemies/mini",
  "enemies/tank", "enemies/bomber", "enemies/ghost", "enemies/charger", "enemies/summoner",
  "enemies/sniperE", "enemies/worm", "enemies/goldbug", "enemies/shielder", "enemies/medicDrone",
  "pickups/apple", "pickups/xp", "pickups/coin", "pickups/crate", "pickups/relic", "pickups/portal",
  "tiles/ch1_neon", "tiles/ch2_lava", "tiles/ch3_void", "tiles/ch4_waste",
  "hazards/barricade", "hazards/boost_pad", "hazards/lava_vent", "hazards/warp_gate",
  "hazards/emp_tower", "hazards/supply_station",
  "segments/tail_thruster", "segments/seg_joint", "segments/tail_neon", "segments/tail_lava",
  "segments/tail_thunder", "segments/tail_frost", "segments/tail_gold",
  "enemies/elite_commander",
  "bosses_p2/boss_beetle_p2", "bosses_p2/boss_furnace_p2", "bosses_p2/boss_void_p2",
  "bosses_p2/boss_mech_python_p2", "bosses_p2/boss_abyss_eye_p2",
  "boss_parts/part_turret", "boss_parts/part_core", "boss_parts/part_shield_gen", "boss_parts/part_wreck",
  "bg/hangar_hero",
  "vfx/hit_spark", "vfx/explosion_ring", "vfx/coil_burst", "vfx/dash_trail", "vfx/shield_dome", "vfx/heal_pulse",
  "props/orbital_drop", "props/black_market",
  "boss_cutins/cutin_boss_beetle", "boss_cutins/cutin_boss_furnace", "boss_cutins/cutin_boss_void",
  "boss_cutins/cutin_boss_mech_python", "boss_cutins/cutin_boss_abyss_eye",
  "auras/aura_frenzy", "auras/aura_split", "auras/aura_fortress", "auras/aura_vamp",
  "decals/decal_ch1_neon", "decals/decal_ch2_lava", "decals/decal_ch3_void", "decals/decal_ch4_waste",
  "projectiles/proj_missile", "projectiles/proj_blade", "projectiles/proj_plasma",
  "bg/title_emblem",
  "portraits/portrait_neon", "portraits/portrait_lava", "portraits/portrait_thunder",
  "portraits/portrait_frost", "portraits/portrait_gold",
  "vfx_hi/boss_warning_emblem", "vfx_hi/emp_shock", "vfx_hi/fusion_burst", "vfx_hi/overclock_wave",
  "medals/rank_s", "medals/rank_a", "medals/rank_b", "medals/medal_heat10", "medals/medal_endless",
  "medals/ach_basic", "medals/ach_build", "medals/ach_skill", "medals/ach_endgame", "medals/ach_endless",
  "zones/zone_combat", "zones/zone_elite", "zones/zone_supply", "zones/zone_mystery",
  "bg/victory_banner", "bg/defeat_banner",
  "props/mech_capacitor", "props/mech_thermal_vent", "props/mech_cryo_pylon", "props/mech_gravity_anchor",
  "medals/medal_daily",
  "vfx/mut_emp_field", "vfx/mut_mirror_shield", "vfx/mut_split_core", "vfx/mut_berserk_overdrive",
  "medals/medal_bounty", "cutins/evo_overdrive_banner",
  "medals/proto_standard", "medals/proto_coil", "medals/proto_firepower", "medals/proto_tactical",
  "vfx/boss_weakpoint_reticle",
];
for (const slot of v2Slots) {
  const webp = slot + ".webp";
  const png = slot + ".png";
  const webpV8 = "webp/" + webp;
  const pngV8 = "webp/" + png;
  if (fs.existsSync(path.join(root, webp)) && !out.includes(webp)) out.push(webp);
  else if (fs.existsSync(path.join(root, webpV8)) && !out.includes(webpV8)) out.push(webpV8);
  else if (fs.existsSync(path.join(root, png)) && !out.includes(png)) out.push(png);
  else if (fs.existsSync(path.join(root, pngV8)) && !out.includes(pngV8)) out.push(pngV8);
}
out.sort();
fs.writeFileSync(path.join(root, "present.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`present assets: ${out.length}`);
console.log(`v2 slots ready: ${v2Slots.filter((s) => out.includes(s + ".webp") || out.includes(s + ".png") || out.includes("webp/" + s + ".webp") || out.includes("webp/" + s + ".png")).length}/${v2Slots.length}`);
