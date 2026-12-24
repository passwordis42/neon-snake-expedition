/**
 * 批量跑机器人试玩。用法：
 *   node scripts/playtest/run.mjs --url http://127.0.0.1:4173 --policy roam --seeds 12 [--waves 10] [--wave 起始波] [--jobs 3] [--opt '{"normals":10}']
 * policy: roam 不找掩体；cover 会用掩体和山洞；camp 一直躲在洞里；hop 报警就换洞。
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i < 0 ? d : process.argv[i + 1];
};
const url = arg("url", "http://127.0.0.1:4173");
const policy = arg("policy", "roam");
const seeds = Number(arg("seeds", 8));
const from = Number(arg("from", 1));
const jobs = Number(arg("jobs", 3));
const extra = JSON.parse(arg("opt", "{}"));
if (arg("waves")) extra.waves = Number(arg("waves"));
if (arg("wave")) extra.wave = Number(arg("wave"));
const bot = path.join(path.dirname(fileURLToPath(import.meta.url)), "bot.js");

const browser = await chromium.launch();
const queue = Array.from({ length: seeds }, (_, i) => from + i);
const rows = [];
async function worker() {
  for (let s = queue.shift(); s !== undefined; s = queue.shift()) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => console.error("pageerror", s, e.message));
    await page.goto(url);
    await page.waitForFunction(() => !!window.__NS && window.__NS.combatAssetsReady(), null, { timeout: 60000 });
    await page.addScriptTag({ path: bot });
    rows.push(await page.evaluate((o) => window.__bot.play(o), { seed: s, policy, ...extra }));
    await page.close();
  }
}
await Promise.all(Array.from({ length: jobs }, worker));
await browser.close();

rows.sort((a, b) => a.seed - b.seed);
const mean = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
const median = (f) => rows.map(f).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const src = {};
for (const r of rows) for (const [k, v] of Object.entries(r.src)) src[k] = (src[k] || 0) + v;
const total = mean((r) => r.head + r.body);
const mins = mean((r) => r.sec / 60);
const sum = {
  policy,
  n: rows.length,
  bodyShare: +(mean((r) => r.body) / total).toFixed(3),
  bodyHitShare: +(mean((r) => r.hits.body) / mean((r) => r.hits.body + r.hits.head)).toFixed(3),
  dmgPerMin: { head: +(mean((r) => r.head) / mins).toFixed(1), body: +(mean((r) => r.body) / mins).toFixed(1) },
  lostPerMin: +(mean((r) => r.lost) / mins).toFixed(2),
  downPerMin: +(mean((r) => r.down) / mins).toFixed(2),
  wavesMean: +mean((r) => r.cleared).toFixed(2),
  wavesMedian: median((r) => r.cleared),
  killsPerMin: +(mean((r) => r.kills || 0) / mins).toFixed(1),
  secMean: Math.round(mean((r) => r.sec)),
  secMedian: median((r) => r.sec),
  deaths: rows.filter((r) => r.dead).length,
  caveShare: +(mean((r) => r.caveSec) / mean((r) => r.sec)).toFixed(3),
  stuckSnakeSec: +mean((r) => r.stuckSnake).toFixed(1),
  stuckFoeShare: +(mean((r) => r.stuckFoe) / mean((r) => r.foeSec)).toFixed(4),
  maxSegs: Math.max(...rows.map((r) => r.maxSegs)),
  src: Object.fromEntries(Object.entries(src).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, Math.round(v / rows.length)])),
};
console.log(JSON.stringify(sum, null, 1));
for (const r of rows) console.log(`seed ${r.seed}: 清波 ${r.cleared} · ${r.sec}s · 头 ${Math.round(r.head)} 身 ${Math.round(r.body)} · 断 ${r.lost} 瘫 ${r.down} · ${r.segs} 节 · ${r.dead ? "死于 " + r.killer : "存活"}`);
const file = arg("out");
if (file) fs.writeFileSync(file, JSON.stringify({ sum, rows }, null, 1));
