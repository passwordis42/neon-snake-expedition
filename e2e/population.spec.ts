import { expect, test } from "@playwright/test";
import { CAMPAIGN } from "../src/config/campaign";
import { encounter } from "../src/config/encounters";
import { ENEMY } from "../src/config/enemies";
import { ARENA } from "../src/config/movement";
import { THREAT } from "../src/config/threat";
import type { Game } from "../src/engine/Game";
import { mulberry32 } from "../src/gameplay/r8";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("普通波和无尽波从视野外补足存活数，同样时间内多杀多掉经验，清场不补", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const cases = [
    {wave:8, interval:30, corner:false},
    {wave:8, interval:6, corner:false},
    {wave:CAMPAIGN+3, interval:10, corner:true},
  ];
  const samples = await page.evaluate(({cases, arena, rolls}) => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    const normalRoll = g.rollEnemy;
    return cases.map(({wave, interval, corner}) => {
      g.startRun();
      const r = g.run!;
      r.wave = wave;
      g.startWave();
      g.enemies = [];
      g.pickups = [];
      g.waveT = 18;
      g.eventTried = true;
      let roll = 0;
      g.spawnRng = () => rolls[roll++ % rolls.length];
      g.runRng = g.lootRng = () => .99;
      // 速杀和慢杀使用相同的普通爬虫，避免精英或不同兵种的经验差异。无尽保留原敌池。
      g.rollEnemy = corner ? normalRoll : () => "grunt";
      const hw = g.viewW / (2*g.zoom), hh = g.viewH / (2*g.zoom);
      if (corner) {
        Object.assign(g.cam, {x:hw, y:hh});
        Object.assign(r.segs[0], {x:arena.margin+15, y:arena.margin+15});
      } else {
        Object.assign(g.cam, {x:arena.width/2, y:arena.height/2});
        Object.assign(r.segs[0], g.cam);
      }
      const alive = () => g.enemies.filter(e => !e.dead && !e.boss);
      const seen = new Set<number>();
      const counts: number[] = [];
      const invalid: string[] = [];
      function step() {
        g.updateWave(1/60);
        const live = alive();
        counts.push(live.length);
        for (const e of live) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          const dx = Math.max(0, Math.abs(e.x-g.cam.x)-hw);
          const dy = Math.max(0, Math.abs(e.y-g.cam.y)-hh);
          if (!(Math.hypot(dx,dy) >= e.r && e.x >= e.r && e.x <= arena.width-e.r &&
            e.y >= e.r && e.y <= arena.height-e.r)) invalid.push(e.type+"@"+e.x+","+e.y);
        }
      }
      step();
      const kills = r.kills;
      for (let frame=0; frame<120; frame++) {
        if (frame % interval === 0) {
          // 一次空出两席，保留死亡对象直至下一帧，确保按存活数而非数组长度判断。
          for (const e of alive().filter(e=>corner || e.type==="grunt").slice(0,2)) g.killEnemy(e);
        }
        step();
        g.enemies = alive();
      }
      const gems = g.pickups.filter(p => p.kind === "gem");
      const result = {
        wave, invalid, counts:[...new Set(counts)], spawned:seen.size, kills:r.kills-kills,
        gems:gems.length, xp:gems.reduce((sum,p) => sum+p.v, 0),
      };
      g.waveT = g.waveDur - .001;
      g.updateWave(1/60);
      for (const e of alive().slice(0,2)) g.killEnemy(e);
      g.updateWave(.5);
      return {...result, phase:g.phase, remaining:alive().length};
    });
  }, {cases, arena:ARENA, rolls:Array.from({length:1024},mulberry32(945))});

  for (const sample of samples) {
    const target = encounter(sample.wave).max;
    expect(sample.counts).toEqual([target]);
    expect(sample.invalid).toEqual([]);
    expect(sample.spawned).toBe(target + sample.kills);
    expect(sample.gems).toBe(sample.kills);
    expect(sample.phase).toBe("cleanup");
    expect(sample.remaining).toBe(target-2);
  }
  const [slow, fast] = samples;
  const each = ENEMY.grunt.xp * THREAT.xpPerKill;
  expect(slow).toMatchObject({kills:8, gems:8, xp:8*each});
  expect(fast).toMatchObject({kills:40, gems:40, xp:40*each});
  expect(fast.xp).toBeGreaterThan(slow.xp);
});
