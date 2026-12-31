// 独立重置每一波，比较同一入场面板的压力与升级节奏。固定路线不代表玩家胜率。
// CHROMIUM_PATH=/path/to/chrome node scripts/playtest/progression.mjs http://127.0.0.1:4173 4 >waves.jsonl
import { chromium } from "@playwright/test";

const url = new URL(process.argv[2] ?? "http://127.0.0.1:4173");
const count = Number(process.argv[3] ?? 4);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !Number.isSafeInteger(count) || count < 1)
  throw Error("请指定本地试玩地址与每组的样本数");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--disable-webgl", "--disable-gpu"],
});
try {
  const page = await browser.newPage({ viewport: {width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  for (let seed = 0; seed < count; seed++) for (let wave = 0; wave < 20; wave++) for (const mode of ["normal","pace"]) {
    const row = await page.evaluate(({seed,wave,mode}) => {
      const g = window.__NS.game;
      g.app.ticker.stop();
      g.save.resetProgress();
      g.renderWorld = () => {};
      g.audio.setEnabled(false);
      let state = 94600 + seed * 113 + wave;
      Math.random = () => ((state = (1664525 * state + 1013904223) >>> 0) / 4294967296);
      const ch = Math.floor(wave / 5);
      // 中等进化，逐波增加武器和强化。不从上一波继承伤害或随机选卡结果。
      Object.assign(g.save.data.meta, {armory:2, slots:4, hp:3, armor:2, dmg:3, rapidFeed:2, xp:1});
      g.startRun();
      const r = g.run, h = r.segs[0];
      if (r.char !== "neon" || r.heat || !g.settings.touchAutoAttack) throw Error("新档条件不符");
      r.wave = wave;
      if (ch) g.buildArena(ch);
      r.level = 1 + wave * 3;
      for (const id of ["tesla","shotgun","boomerang","mine"].slice(0,wave)) {
        if (!g.grantTestGun(id)) throw Error("装备失败 " + id);
      }
      while (r.segs.length < 1 + Math.min(3 + wave * 2, g.bodySlots())) if (!g.addNormal()) throw Error("蛇节配置失败");
      // 只提高射击等级，不补满挂架，模拟低耐久入场。
      for (const s of r.segs) if (s.weaponId) {
        s.weaponLv = Math.min(10, 1 + Math.floor(wave * 0.8));
      }
      r.perks.allDamage = wave * 4;
      r.perks.allRate = wave * 2;
      if (wave >= 12) { g.confirmEvolve("stormgun"); if (!r.segs.some(s => s.weaponId === "stormgun")) throw Error("合体失败"); }
      g.syncBody();
      g.startWave();
      g.skipBossCutin();
      const guns = r.segs.filter(s=>s.weaponId).map(s=>s.weaponId);
      // pace 对照组只关闭承伤，便于看完整的供给和击杀上限。
      if (mode === "pace") g.hurtSeg = () => {};
      let time = 0, minHp = 1, xp = 0, cards = 0, longest = 0, lastCard = 0;
      const collect = g.collectGem.bind(g);
      const beforeGold = r.goldEarned;
      g.collectGem = value => { const n = collect(value); xp += n; return n; };
      const dt = 1/30;
      g.input.desiredHeading = () => time * 0.88 + seed * 0.72;
      const end = wave % 5 === 4 ? 90 : g.waveDur + 30;
      while (cards < 100 && time < end && h.hp > 0 && !r.reward) {
        if (g.state !== "play") {
          if (!document.querySelector(".xp-reward") || !g.lvOpts.length) break;
          g.claimReward(0, false);
          cards++;
          longest = Math.max(longest, time - lastCard);
          lastCard = time;
          continue;
        }
        time += dt;
        g.time += dt;
        g.updatePlay(dt);
        minHp = Math.min(minHp, h.hp/h.maxHp);
      }
      delete g.collectGem;
      delete g.hurtSeg;
      return {wave:wave+1,seed,mode,guns,cleared:!!r.reward,dead:h.hp<=0,seconds:+time.toFixed(1),
        kills:r.kills,xp:Math.round(xp),cards,wait:+Math.max(longest,time-lastCard).toFixed(1),
        gold:r.goldEarned-beforeGold,minHp:+minHp.toFixed(2),broken:r.partsBroken,
        end:r.reward?"reward":h.hp<=0?"dead":time>=end?"timeout":document.querySelector("#overlay")?.innerText.slice(0,32)};
    }, {seed,wave,mode});
    console.log(JSON.stringify(row));
  }
} finally {
  await browser.close();
}
