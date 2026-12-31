// Run from the repository root: node scripts/playtest/boss-dodge.mjs http://127.0.0.1:4173
// Paired 4-5 encounters. This fixes the loadout, not its chance of appearing in a campaign.
import { chromium } from "@playwright/test";
import { buildSync } from "esbuild";
import { resolve } from "node:path";

const url = new URL(process.argv[2] || "http://127.0.0.1:4173");
if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || !["http:", "https:"].includes(url.protocol)) {
  throw Error("Expected a local game URL");
}
const seeds = [713, 714, 715, 716, 717];
const rules = buildSync({
  stdin: {
    contents: `
      import { META } from "./src/config/meta";
      import { researchWeapon } from "./src/gameplay/arsenal";
      import { grantMod } from "./src/gameplay/armament";
      import { traitChoices } from "./src/gameplay/traitStation";
      import { syncTraitLoadout } from "./src/gameplay/superTraits";
      import { traitCapacity } from "./src/gameplay/chipKit";
      import { rollRewards, applyReward } from "./src/gameplay/rewards";
      window.rules = { META, researchWeapon, grantMod, traitChoices, syncTraitLoadout, traitCapacity, rollRewards, applyReward };
    `, resolveDir: process.cwd(), loader: "ts",
  }, bundle: true, write: false, format: "iife", platform: "browser",
}).outputFiles[0].text;

function encounter({ policy, seed }) {
  const g = window.__NS.game;
  const { META, researchWeapon, grantMod, traitChoices, syncTraitLoadout, traitCapacity, rollRewards, applyReward } = window.rules;
  function check(ok, label) {
    if (!ok) throw Error(policy + " " + seed + " — " + label);
  }
  g.app.ticker.stop();
  g.renderWorld = () => {};
  g.audio.setEnabled(false);
  check(g.save.resetProgress(), "reset");
  const d = g.save.data;
  d.meta = { slots: 4, hp: 2, dmg: 2, armory: 1, armor: 2, bodyHealth: 1, bodyShield: 1, rapidFeed: 2, headShield: 2 };
  let souls = 0;
  for (const [id, lv] of Object.entries(d.meta)) {
    const node = META.find(n => n.id === id);
    check(node && lv <= node.max, id);
    for (let i = 0; i < lv; i++) souls += node.cost(i);
  }
  check(Number.isSafeInteger(souls) && souls > 0, "meta cost");
  d.stats.bestWave = 9;
  d.weaponPoints = 2;
  check(researchWeapon(d, "frost") && researchWeapon(d, "laser"), "research");
  d.heat = 0;
  d.char = "neon";
  g.input.dashing = false;
  let state = seed;
  Math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  // The timed crate stream uses Date.now() during startRun.
  const clock = Date.now;
  Date.now = () => 1798718400000 + seed;
  try { g.startRun(); } finally { Date.now = clock; }
  const r = g.run, head = r.segs[0];
  check(g.armorySlots() === 4 && !r.chips.length && r.heat === 0, "opening");
  r.wave = r.wavesCleared = 19;
  r.bosses = 3;
  g.time = 0;
  g.buildArena(3);
  while (r.segs.length < 7) check(g.addNormal(), "mounts");

  // Idealized draft. Eight Lv.1 guns gain 9 levels each (5 × 14% + 4 × 3%).
  // Craft first, reacquire tesla for the second fusion, then fill the two vacant slots.
  const gun = id => r.segs.find(s => s.weaponId === id);
  function train(id, grade = 1) {
    if (!gun(id)) check(g.giveWeapon(id, 1, grade), "equip " + id);
    const s = gun(id);
    check(s.weaponLv === 1 && s.grade === grade, "grade " + id);
    for (let n = 0; n < 9; n++) {
      check(grantMod(s, { kind: "weapon", id, grade: 0, stat: n < 5 ? "damage" : "rate" }, false), "upgrade " + id);
    }
    check(s.weaponLv === 10 && s.mods.damage === 70 && s.mods.rate === 12, "mods " + id);
  }
  g.playFusionShowcase = () => {};
  train("blaster", 0);
  train("tesla");
  train("shotgun", 2);
  g.confirmEvolve("stormgun");
  train("laser");
  train("frost");
  train("tesla");
  g.confirmEvolve("zero");
  while (r.segs.length < 7) check(g.addNormal(), "body");
  train("boomerang");
  train("mine");
  // Fix the trait draft independently of the five combat seeds.
  r.traitSeed = 1;
  r.traitPoints = r.bosses;
  r.traits = {};
  for (const [id, trait] of [["stormgun", "storm_triple"], ["zero", "zero_cross"]]) {
    check(traitChoices(r, id).some(t => t.id === trait) && r.traitPoints > 0, "trait " + id);
    r.traits[id] = trait;
    r.traitPoints--;
    syncTraitLoadout(r, traitCapacity(r));
    check(gun(id)?.fusionPoints === 3 && gun(id).superTrait === trait, id);
  }
  for (const s of r.segs) if (s.weaponId) s.cd = 0.3;
  // 57 level-ups + 19 wave rewards + 7 station upgrades = 72 individual + 11 global.
  // Select real cards without consuming the encounter's random sequence.
  r.level = 58;
  for (const [stat, count] of [["allDamage", 6], ["allRate", 5]]) {
    let card;
    for (let i = 0; i < 200 && !card; i++) {
      card = rollRewards(r.segs, r.perks, 0, 3, false, Math.random, r.wave).find(c => c.stat === stat && c.tier === 1);
    }
    check(card, stat);
    for (let i = 0; i < count; i++) check(applyReward(r, card), "apply " + stat);
  }
  check(r.perks.allDamage === 60 && r.perks.allRate === 30, "globals");
  r.ult = 100;
  g.checkEvolve();
  g.syncBody();
  delete r.openingDraft;
  state = seed;
  g.startWave();
  g.skipBossCutin();
  g.settings.touchAutoAttack = true;
  check(g.autoAttackEnabled() && head.hp === 80 && head.shield === 50, "mobile loadout");
  const bosses = g.enemies.filter(e => e.boss);
  check(bosses.length, "spawn");
  const pool = bosses.reduce((n, e) => n + e.maxHp + (e.shieldHp || 0), 0);
  const st = { heading: 0, inCave: false };
  g.input.desiredHeading = () => {
    if (policy === "roam") return st.heading;
    const boss = bosses.find(e => !e.dead) || bosses[0];
    const dx = head.x - boss.x, dy = head.y - boss.y;
    return Math.atan2(dy, dx) + Math.PI / 2 + Math.atan((Math.hypot(dx, dy) - 145) / 85);
  };
  let frames = 0, casts = 0, result = "timeout";
  while (frames < 120 * 30) {
    if (g.state === "ui" && document.querySelector(".xp-reward") && r.pendingLv > 0) {
      const pending = r.pendingLv;
      g.finishLevelPick();
      check(r.pendingLv < pending, "reward");
      continue;
    }
    check(g.state === "play", "state " + g.state);
    if (g.canUseUlt()) {
      g.tryUlt();
      casts++;
      if (g.cutin) {
        g.cutin = null;
        g.hideCutinDom();
        g.state = "play";
      }
    }
    if (policy === "orbit") g.input.dashing = frames % 120 < 15;
    else if (frames % 3 === 0) {
      st.inCave = !!g.tactics?.cave;
      window.__bot.steer(g, st, "roam");
    }
    frames++;
    g.time += 1 / 30;
    g.updatePlay(1 / 30);
    if (g.state === "dying" || head.hp <= 0) { result = "dead"; break; }
    if (bosses.every(e => e.dead)) { result = "kill"; break; }
  }
  const left = bosses.reduce((n, e) => n + Math.max(0, e.hp) + (e.shieldHp || 0), 0);
  return { policy, seed, souls, result, casts, seconds: +(frames / 30).toFixed(2), leftPct: +(100 * left / pool).toFixed(1) };
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-gpu", "--disable-webgl"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await page.addInitScript({ path: resolve(process.cwd(), "scripts/playtest/bot.js") });
  await page.addInitScript({ content: rules });
  for (const policy of ["orbit", "roam"]) {
    const rows = [];
    for (const seed of seeds) {
      await page.goto(url.href);
      await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
      const row = await page.evaluate(encounter, { policy, seed });
      rows.push(row);
      console.log(JSON.stringify(row));
    }
    const times = rows.filter(row => row.result === "kill").map(row => row.seconds).sort((a, b) => a - b);
    const n = times.length;
    const median = n ? (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2 : null;
    console.log(JSON.stringify({ policy, kills: n, trials: rows.length, medianKillSeconds: median }));
  }
} finally {
  await browser.close();
}
