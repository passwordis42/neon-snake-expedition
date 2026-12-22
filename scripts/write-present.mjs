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
fs.writeFileSync(path.join(root, "present.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`present assets: ${out.length}`);
