import { expect, test, type Page } from "@playwright/test";
import { COMBAT } from "../src/engine/combatSound";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

type Playback = {
  ctx: AudioContext;
  combat: AudioBuffer;
  effects: AudioBuffer;
  effectsBus: GainNode;
  offense: GainNode;
  score: GainNode;
  sfxVoices: number;
};

async function open(page:Page, isMobile:boolean, fallback = false) {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
  if (isMobile) await page.touchscreen.tap(2,2);
  else await page.mouse.click(2,2);
  await page.waitForFunction(fallback=>{
    const a=window.__NS.game.audio as unknown as Playback;
    return a.ctx?.state==="running" && a.effects instanceof AudioBuffer &&
      (fallback || a.combat instanceof AudioBuffer);
  },fallback);
}

test("实战开火、命中和破盾都有反馈，受伤时只短暂压低攻击音效",async({page,isMobile})=>{
  await open(page,isMobile);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    g.terrain.walls=[];
    g.enemies=[];
    g.settings.touchAutoAttack=true;
    g.lootRng=()=>.99;
  });
  // 等开场提示音结束，避免把界面音误认成枪声。
  await page.waitForFunction(()=>(window.__NS.game.audio as unknown as Playback).sfxVoices===0);
  const out=await page.evaluate(async()=>{
    const g=window.__NS.game, a=g.audio as unknown as Playback;
    const [head,gun]=g.run!.segs;
    const enemy=Object.assign(g.spawnEnemy("grunt")!,{x:gun.x+90,y:gun.y,armT:0,hp:900});
    for(const s of g.run!.segs) s.cd=s===gun?0:5;
    const meter=a.ctx.createAnalyser();
    meter.fftSize=8192;
    a.offense.connect(meter);
    const wave=new Float32Array(meter.fftSize);
    const initial=a.offense.gain.value, effects=a.effectsBus.gain.value, music=a.score.gain.value;
    g.updateWeapons(1/60);
    const fire=a.sfxVoices;
    g.hurtEnemy(enemy,8,{src:"blaster"});
    const hit=a.sfxVoices;
    const hp=head.hp;
    head.invuln=0;
    head.shield=5;
    g.hurtSeg(head,15);
    const shield=a.sfxVoices;
    head.invuln=0;
    g.hurtSeg(head,15);
    const hull=a.sfxVoices;
    let low=initial, peak=0, nextShot=.1;
    const start=a.ctx.currentTime, deadline=performance.now()+3000;
    while(a.ctx.currentTime-start<1 && performance.now()<deadline) {
      await new Promise(resolve=>setTimeout(resolve,8));
      // 静默时浏览器会停止计算该总线的增益。用实弹连射覆盖衰减和恢复两段。
      const elapsed=a.ctx.currentTime-start;
      if(elapsed>=nextShot) {
        gun.cd=0;
        g.updateWeapons(1/60);
        nextShot=elapsed+.1;
      }
      meter.getFloatTimeDomainData(wave);
      for(const sample of wave) peak=Math.max(peak,Math.abs(sample));
      low=Math.min(low,a.offense.gain.value);
    }
    a.offense.disconnect(meter);
    return {fire,hit,shield,hull,damaged:head.hp<hp && !head.shield,peak,
      low:low/initial,end:a.offense.gain.value/initial,
      effects:a.effectsBus.gain.value-effects,music:a.score.gain.value-music};
  });
  expect(out.fire).toBe(1);
  expect(out.hit).toBeGreaterThan(out.fire);
  expect(out.shield).toBeGreaterThan(out.hit);
  expect(out.hull).toBeGreaterThan(out.shield);
  expect(out.damaged).toBe(true);
  expect(out.peak).toBeGreaterThan(.001);
  expect(out.low).toBeLessThan(.99);
  expect(out.end).toBeCloseTo(1,1);
  expect(out.effects).toBeCloseTo(0);
  expect(out.music).toBeCloseTo(0);
});

test("静音可恢复，普通命中不吞暴击，连续暴击合并且混战不超声部上限",async({page,isMobile})=>{
  await open(page,isMobile);
  const out=await page.evaluate(()=>{
    const audio=window.__NS.game.audio, a=audio as unknown as Playback;
    audio.setBgmOn(false);
    const before=a.sfxVoices;
    audio.setEnabled(false);
    audio.dash();
    audio.hurt();
    const muted=a.sfxVoices-before;
    audio.setEnabled(true);
    audio.shoot("blaster");
    const fire=a.sfxVoices-before;
    audio.hit("spark",false);
    const normal=a.sfxVoices;
    audio.hit("spark",true);
    const crit=a.sfxVoices;
    audio.hit("spark",true);
    const twice=a.sfxVoices;
    for(let i=0;i<60;i++) {
      audio.shoot("shotgun");
      audio.explode(110);
      audio.partBreak();
      audio.ult();
    }
    const full=a.sfxVoices;
    audio.shieldHit(true);
    audio.hurt();
    return {muted,fire,normal,crit,twice,full,voices:a.sfxVoices,bgm:audio.bgmOn};
  });
  expect(out.muted).toBe(0);
  expect(out.bgm).toBe(false);
  expect(out.fire).toBe(1);
  expect(out.crit).toBeGreaterThan(out.normal);
  expect(out.twice).toBe(out.crit);
  expect(out.full).toBeGreaterThanOrEqual(21);
  expect(out.voices-out.full).toBe(2);
  expect(out.voices).toBeLessThanOrEqual(26);
});

test("每段战斗音效都从有效起音开始，设置试听按序播放四种反馈",async({page,isMobile})=>{
  await open(page,isMobile);
  const invalid=await page.evaluate(bank=>{
    const a=window.__NS.game.audio as unknown as Playback;
    const buffer=a.combat, data=buffer.getChannelData(0);
    return Object.entries(bank).filter(([, [start,duration]])=>{
      if (start+duration>buffer.duration) return true;
      const from=Math.round(start*buffer.sampleRate);
      const attack=data.subarray(from,from+Math.round(.012*buffer.sampleRate));
      return !attack.some(x=>Math.abs(x)>.08);
    });
  },COMBAT);
  expect(invalid).toEqual([]);
  await page.locator('.menu-panel [data-act="settings"]').click();
  await page.waitForFunction(()=>(window.__NS.game.audio as unknown as Playback).sfxVoices===0);
  const preview=page.locator('[data-act="sampleSfx"]');
  if(isMobile) await preview.tap();
  else await preview.click();
  await page.waitForFunction(()=>(window.__NS.game.audio as unknown as Playback).sfxVoices===4);
  await page.waitForFunction(()=>(window.__NS.game.audio as unknown as Playback).sfxVoices===0);
});

test("战斗音效包下载失败后仍有机械音，重复触摸不会持续重试",async({page,isMobile})=>{
  let loads=0;
  await page.route("**/audio/combat.mp3",route=>{loads++;return route.fulfill({status:503,body:""});});
  await open(page,isMobile,true);
  const result=await page.evaluate(()=>{
    const audio=window.__NS.game.audio,a=audio as unknown as Playback, before=a.sfxVoices;
    for(let i=0;i<8;i++) audio.unlock();
    audio.shoot("blaster");
    audio.bodyHit();
    return {fallback:!a.combat,voices:a.sfxVoices-before};
  });
  expect(result).toEqual({fallback:true,voices:2});
  expect(loads).toBe(1);
});
