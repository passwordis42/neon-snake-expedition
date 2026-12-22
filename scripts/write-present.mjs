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
  "segments/tail_thruster", "segments/seg_joint",
];
for (const slot of v2Slots) {
  const webp = slot + ".webp";
  const png = slot + ".png";
  if (fs.existsSync(path.join(root, webp)) && !out.includes(webp)) out.push(webp);
  else if (fs.existsSync(path.join(root, png)) && !out.includes(png)) out.push(png);
}
out.sort();
fs.writeFileSync(path.join(root, "present.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`present assets: ${out.length}`);
console.log(`v2 slots ready: ${v2Slots.filter((s) => out.includes(s + ".webp") || out.includes(s + ".png")).length}/${v2Slots.length}`);
