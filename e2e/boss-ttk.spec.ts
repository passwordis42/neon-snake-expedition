import { expect, test } from "@playwright/test";
import { EVOS, ingredients } from "../src/config/weapons";
import { superTraits } from "../src/gameplay/superTraits";
import type { Game } from "../src/engine/Game";

declare const process: { env: { NS_BOSS_TTK?: string; NS_BALANCE_PAIR?: string } };
declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

// NS_BOSS_TTK=1 npx playwright test boss-ttk --project=desktop
// 独立浏览器存档，固定转向、自动瞄准。死亡与超时单列，分位数只统计实际击杀。
test("第五波真实首领 · 十二套材料、普通合体、传奇合体、第一特性", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop" || process.env.NS_BOSS_TTK !== "1");
  test.setTimeout(420000);
  const modes = process.env.NS_BALANCE_PAIR === "1" ? ["base","fusion"] : ["base","fusion","parts","trait"];
  const rows = [];
  // 新武器重新载入同一个空档，不让上一把的战场计时、击杀进度或掉落干扰下一把。
  await page.addInitScript(() => localStorage.clear());
  for (const ev of EVOS) {
    await page.goto("/");
    await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
    const data = await page.evaluate(({id, parts, trait, modes}) => {
      const g = window.__NS.game;
      g.app.ticker.stop();
      g.renderWorld = () => {};
      const results = [];
      for (const mode of modes) {
        const kills: number[] = [], interruptions: string[] = [];
        let deaths = 0, timeouts = 0;
        for (let index = 0; index < 5; index++) {
          let seed = 713 + index;
          Math.random = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
          g.startRun();
          const run = g.run!;
          const [head, mount, ...rest] = run.segs;
          run.segs = [head, ...parts.map((weaponId,i) => ({
            ...mount, id:run.uid++, x:mount.x-36*i, weaponId, weaponLv:10, kind:"weapon" as const,
            grade:mode === "base" ? 0 as const : 3 as const, mods:{damage:70,rate:20,range:0},
          })), ...rest];
          run.triads = [];
          g.syncBody();
          g.checkEvolve();
          if (mode !== "parts") {
            g.confirmEvolve(id);
            if (run.segs[1].weaponId !== id) throw Error("未合体 " + id);
            if (run.segs[1].fusionPoints !== (mode === "base" ? 0 : 9) || run.segs[1].superTrait) throw Error("合体品质或特性不符 " + id);
            if (mode === "trait") run.segs[1].superTrait = trait;
          }
          // 合体演出消耗的随机数不应改变首领出生、援军和投放序列的起点。
          seed = 713 + index;
          g.time = 0;
          g.timedCrateRng = () => .99;
          run.wave = 4;
          g.startWave();
          g.skipBossCutin();
          g.lootRng = () => .99;
          // 只固定瞄准方式，不装配有额外伤害的自动攻击芯片。
          g.settings.touchAutoAttack = true;
          if (typeof g.autoAttackEnabled === "function") g.autoAttackEnabled = () => true;
          else g.touchAutoAttack = () => true; // 对照 v9.37 的火控入口
          const boss = g.enemies.find(e => e.boss)!;
          // 保持约 145 单位半径绕行，不主动冲刺、盘踞、放大招或使用尾技。
          g.input.desiredHeading = () => {
            const dx = head.x-boss.x, dy = head.y-boss.y;
            return Math.atan2(dy,dx) + Math.PI/2 + Math.atan((Math.hypot(dx,dy)-145)/85);
          };
          for (let frame = 1; frame <= 60*30; frame++) {
            g.time += 1/30;
            g.updatePlay(1/30);
            if (g.state === "dying") { deaths++; break; }
            if (boss.dead) { kills.push(+(frame/30).toFixed(2)); break; }
            if (g.state === "ui" && document.querySelector(".xp-reward")) g.dispatchAct("lvSkip","");
            if (g.state !== "play") { interruptions.push(g.state); break; }
            if (frame === 60*30) timeouts++;
          }
        }
        const sorted = [...kills].sort((a,b) => a-b);
        const n = sorted.length;
        const median = n ? +((sorted[(n-1)>>1]+sorted[n>>1])/2).toFixed(2) : null;
        const p90 = n ? sorted[Math.ceil(n*.9)-1] : null;
        results.push({id,mode,median,p90,deaths,timeouts,interruptions,kills});
      }
      return results;
    }, {modes,id:ev.to,parts:ingredients(ev),trait:superTraits(ev.to)[0].id});
    rows.push(...data);
    console.log(JSON.stringify(data));
  }
  await info.attach("boss-ttk.json", {body:JSON.stringify(rows),contentType:"application/json"});
  expect(rows).toHaveLength(EVOS.length * modes.length);
  for (const row of rows) {
    expect(row.interruptions,row.id).toEqual([]);
    expect(row.deaths + row.timeouts + row.kills.length).toBe(5);
    if (row.mode === "base" || row.mode === "fusion") expect(row.kills.length, row.id).toBeGreaterThan(0);
  }
});
