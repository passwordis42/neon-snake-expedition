// 从项目根目录执行。每行一个独立样本，仅用于同口径比较，不代表真人通过率。
// CHROMIUM_PATH=/path/to/chrome node scripts/playtest/active.mjs http://127.0.0.1:4173/ 3 opening,endless,weak,3-1,3-4,4-1,4-4
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve("package.json"))("@playwright/test");
const url = new URL(process.argv[2] ?? "http://127.0.0.1:4173/");
const count = Number(process.argv[3] ?? 3);
const waves = {opening:0, endless:20, weak:20, "3-1":10, "3-4":13, "4-1":15, "4-4":18};
const cases = process.argv[4]?.split(",") ?? Object.keys(waves);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !Number.isSafeInteger(count) || count < 1 ||
    !cases.every(item => Object.hasOwn(waves, item))) throw Error("请指定本地试玩地址、样本数和有效场景");

const bot = readFileSync("scripts/playtest/bot.js", "utf8");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined, args:["--disable-webgl", "--disable-gpu"],
});
try {
  const page = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
  await page.addInitScript(() => localStorage.clear());
  await page.addInitScript({content:bot});
  for (const scenario of cases) for (let index = 0; index < count; index++) {
    // 每个样本重载，防止上一局升级、动画和地图状态泄露到下一局。
    await page.goto(url.href);
    await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
    const wave = waves[scenario];
    const row = await page.evaluate(({scenario, wave, seed}) => {
      const g = window.__NS.game;
      g.app.ticker.stop();
      g.save.resetProgress();
      g.renderWorld = () => {};
      g.audio.setEnabled(false);
      g.time = 0;
      let random = seed;
      Math.random = () => ((random = (Math.imul(random,1664525) + 1013904223) >>> 0) / 4294967296);
      // 常规远征从启动时钟派生定时箱随机种子，只在开局阶段固定该时钟。
      const now = Date.now;
      Date.now = () => 1767225600000 + seed;
      const d = g.save.data;
      d.char = "neon";
      d.heat = 0;
      if (scenario !== "opening") {
        d.stats.wins = 1;
        d.stats.bestWave = 20;
        d.meta = scenario === "weak"
          ? {hp:1, slots:2, armory:1, dmg:1, armor:1, rapidFeed:1}
          : {hp:3, slots:8, armory:4, dmg:3, armor:2, rapidFeed:3, bodyHealth:2, bodyShield:2};
        if (scenario !== "weak") {
          d.unlockedWeapons = ["laser", "frost"];
          d.evos.zero = true;
          if (wave >= 15 && wave < 20) d.unlockedWeapons.push("flamer", "missile");
        }
      }
      if (wave === 20) {
        // 机库直入只走正式入口，不补发武器、能量和属性。
        g.startEndlessHome();
        g.flight.skip();
      } else {
        g.startRun();
        const r = g.run;
        if (wave) {
          // 独立战斗快照，三章两件终极、四章三件终极。仅设定入场面板，游戏自行结算承伤与掉落。
          r.wave = wave;
          g.buildArena(Math.floor(wave / 5));
          while (r.segs.length < 9) if (!g.addNormal()) throw Error("挂架不足");
          const slots = wave < 15 ? ["stormgun","zero"] : ["stormgun","zero","dragon"];
          slots.forEach((weaponId, i) => {
            const s = r.segs[i+1], hp = 110 + (s.bodyDefense?.hp || 0);
            Object.assign(s, {kind:"ultimate", weaponId, weaponLv:1, fusionPoints:3, hp, maxHp:hp,
              hpLag:hp, armor:2, radius:22, cd:.3, grade:undefined, copies:undefined});
          });
          r.level = 1 + wave * 3;
          r.perks.allDamage = wave * 4;
          r.perks.allRate = wave * 2;
          delete r.openingDraft;
          g.checkEvolve();
          g.syncBody();
        }
        g.startWave();
      }
      Date.now = now;
      const r = g.run, head = r.segs[0];
      if (r.wave !== wave || r.char !== "neon" || r.heat || !g.autoAttackEnabled()) throw Error("入场条件不符");
      const weapons = () => r.segs.filter(s=>s.weaponId).map(s=>[s.weaponId,s.weaponLv,s.fusionPoints || 0]);
      const start = {hp:head.hp, shield:head.shield, body:r.segs.length-1, level:r.level, ult:r.ult,
        perks:{...r.perks}, guns:weapons(), duration:g.waveDur};
      const st = {heading:0, inCave:false};
      g.input.desiredHeading = () => st.heading;
      const dt = 1/30;
      let time = 0, cards = 0, ults = 0, dash = 0, minHp = 1, clearAt = null, firstCard = null;
      let firstKill = null, firstGun = null, stop = "";
      while (head.hp > 0 && time < 180 && r.wave === wave && !r.reward && cards < 100) {
        if (g.state === "cutin") { g.cutin = null; g.hideCutinDom(); g.state = "play"; }
        if (g.state !== "play") {
          if (g.state === "ui" && document.querySelector(".xp-reward") && g.lvOpts.length) {
            firstCard ??= time;
            g.claimReward(0,false);
            cards++;
            continue;
          }
          stop = g.state + " " + document.querySelector("#overlay")?.innerText.slice(0,60);
          break;
        }
        if (r.ult >= 100 && g.canUseUlt()) {
          const count = g.enemies.filter(e=>!e.dead).length;
          if (count >= 10 || (head.shield < 2 && count >= 3)) { g.tryUlt(); ults++; continue; }
        }
        if (Math.round(time / dt) % 3 === 0) {
          st.inCave = !!g.tactics?.cave;
          window.__bot.steer(g, st, "roam");
        }
        if ((time % 4.7) < .44 && r.energy > 40) g.input.dashing = true;
        time += dt;
        g.time += dt;
        g.updatePlay(dt);
        if (g.dashHeld) dash += dt;
        if (r.kills > 0) firstKill ??= time;
        if (g.pickupT !== undefined) clearAt ??= time;
        if (firstGun === null && r.segs.filter(s=>s.weaponId).length > start.guns.length) firstGun = time;
        minHp = Math.min(minHp, Math.max(0, head.hp / head.maxHp));
      }
      const round = x => x === null ? null : +x.toFixed(2);
      return {scenario, seed, wave:wave+1, start, cleared:r.wave > wave || !!r.reward, dead:head.hp <= 0,
        seconds:round(time), clearAt:round(clearAt), firstKill:round(firstKill), firstCard:round(firstCard), firstGun:round(firstGun),
        kills:r.kills, cards, ults, dash:round(dash), minHp:round(minHp), hp:Math.max(0, Math.round(head.hp)),
        guns:weapons(), stop:stop || (time>=180?"timeout":"")};
    }, {scenario,wave,seed:94600 + wave + index * 113});
    console.log(JSON.stringify(row));
  }
} finally {
  await browser.close();
}
