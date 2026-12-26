import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lines=JSON.parse(readFileSync('src/config/radioLines.json','utf8'));
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
let failed = false;
for(const [width,height] of [[1280,720],[390,844],[667,375]]) {
 const mobile=width<1000;
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
 const errors=[], audioRequests=[];
 page.on('pageerror',e=>{errors.push(e.message); console.log('PAGEERROR',e.stack?.slice(0,420))});
 page.on('response',r=>{if(r.url().includes('/audio/radio/')) audioRequests.push(r.status()+' '+r.url().split('/').at(-1))});
 page.setDefaultTimeout(14500);
 const state=()=>page.evaluate(()=>{const g=window.__NS?.game, a=g?.audio, r=a?.radio;return {state:g?.state, phase:g?.phase,stage:g?.run?.wave,ctx:a?.ctx?.state,banks:r?[...r.buffers.keys()]:[], key:r?.speaking?.key,status:document.querySelector('#radioStatus')?.textContent,sub:document.querySelector('#radioCaption')?.textContent,lang:r?.lang, levels:[a?.score,a?.weapons,a?.alerts,r?.channel].map(b=>b?.gain?.value), talking:a?.talking, arrival:g?.arrival, activeFlight:g?.flight.active, now:performance.now(),queue:r?.queue?.pending?.key, timeline:window.rt}});
 const act=(a,b)=>page.locator('[data-act="'+a+'"]'+(b?'[data-arg="'+b+'"]':'')).first()[mobile?'tap':'click']();
 const hear=key=>page.waitForFunction(k=>window.__NS.game.audio.radio.speaking?.key===k,key,{timeout:12000});
 try {
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.__NS,null,{timeout:40000});
  await act('settings');
  await page.waitForSelector('#voiceVolume');
  console.log('LAYOUT',width,await page.evaluate(()=>{const s=document.querySelector('.mix-panel');return [s.clientWidth,s.scrollWidth,document.querySelector('.settings-panel').clientHeight]}));
  assert(await page.locator('.mix-panel').evaluate(s=>s.scrollWidth<=s.clientWidth+2));
  assert.equal(await page.inputValue('#musicVolume'),'30');
  assert.equal(await page.inputValue('#effectsVolume'),'85');
  assert.equal(await page.inputValue('#voiceVolume'),'90');
  await act('radioTest');
  await hear('test');
  assert.equal((await state()).status,lines.test[0]);
  await page.waitForFunction(()=>window.__NS.game.audio.radio.buffers.size===3);
  for(const lang of ['en','ja']) {
   await act('radioLang',lang);
   await hear('test');
   const snapshot=await state();
   assert.equal(snapshot.status,lines.test[lang==='en'?1:2]);
   assert.equal(snapshot.lang,lang);
   await page.waitForFunction(()=>window.__NS.game.audio.radio.buffers.size===3);
  }
  await page.waitForFunction(()=>!!window.__NS.game.audio.effects);
  // Exercise both effect buses; a disconnected, idle node can report its last rendered block.
  await page.evaluate(()=>{const a=window.__NS.game.audio;a.shoot("laser");a.wave()});
  await page.waitForTimeout(210);
  const mix=(await state()).levels;
  console.log('MIX',width,'on-air',mix,'banks',audioRequests);
  assert(Math.abs(mix[0]-.105)<.02 && Math.abs(mix[1]-.51)<.02 && Math.abs(mix[2]-.731)<.02 && Math.abs(mix[3]-.612)<.02);
  await act('radioOn');
  await page.waitForTimeout(700);
  const off=await state();
  assert(!off.key && !off.talking && off.levels[0]>.29);
  await act('radioTest');
  assert.match((await state()).status,/开启/);
  await act('radioOn');
  await act('radioRate','live');
  await act('radioText');
  await act('setBgm');
  await page.locator('#musicVolume').fill('16');
  await page.locator('#effectsVolume').fill('75');
  await page.locator('#voiceVolume').fill('92');
  await act('sampleSfx');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('neonSnakeArmed_settings')));
  assert.deepEqual([saved.musicVolume,saved.effectsVolume,saved.voiceVolume,saved.bgm,saved.radioLanguage,saved.radioDensity,saved.radioCaptions],[.16,.75,.92,false,'ja','live',false]);
  console.log('PASS',width,'auditions, gains, mute, settings');
  if(!mobile) {
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.__NS);
   await act('settings');
   assert.equal(await page.inputValue('#voiceVolume'),'92');
   assert.equal(await page.locator('[data-act=radioLang][data-arg=ja]').getAttribute('aria-pressed'),'true');
   await act('mixReset');
   await act('setBgm');
   await act('radioText');
   await act('radioRate','standard');
   await act('radioLang','zh');
   await hear('test');
   await page.waitForFunction(()=>window.__NS.game.audio.radio.buffers.size===3);
   await act('settingsBack');
   await page.evaluate(()=>{
    const g=window.__NS.game,r=g.audio.radio;
    window.rt=[];
    for(const f of ['say','stop','pump']) {
     const fn=r[f].bind(r);
     r[f]=(...args)=>{const res=fn(...args);window.rt.push([Math.round(performance.now()),f,args[0],r.queue.pending?.key,r.speaking?.key]);window.rt=window.rt.slice(-12);return res;};
    }
    g.startRun();g.run.wave=0;g.startWave();
   });
   await hear('neon');
   assert.equal((await state()).sub,lines.neon[0]);
   await page.evaluate(()=>window.__NS.game.togglePause());
   assert.equal((await state()).sub,'');
   console.log('PASS',width,'reload, pilot, pause');
   await page.evaluate(()=>{const g=window.__NS.game;g.togglePause();g.run.wave=14;g.enemies=[];g.startWave()});
   await hear('boss2');
   assert.equal((await state()).sub,lines.boss2[0]);
   await page.waitForFunction(()=>!window.__NS.game.audio.talking);
   await page.evaluate(()=>{const g=window.__NS.game;const b=g.enemies.find(e=>e.boss);b.hp=b.maxHp*.3;g.maybeEnterBossP2(b)});
   await hear('phase2');
   assert.equal((await state()).sub,lines.phase2[0]);
   await page.evaluate(()=>{const g=window.__NS.game;g.killEnemy(g.enemies.find(e=>e.boss))});
   await hear('down2');
   assert.equal((await state()).sub,lines.down2[0]);
   console.log('PASS',width,'boss 3 spawn, phase, kill');
   await page.evaluate(()=>{const g=window.__NS.game;g.run.wave=6;g.state='play';g.enemies=[];g.startWave();g.enterPocket('orchard')});
   await hear('orchard');
   assert.equal((await state()).sub,lines.orchard[0]);
   await page.evaluate(()=>{
    const g=window.__NS.game;
    g.enemies=[];g.pocket.returnT=0;g.phase='cleanup';g.exitPocket();
    g.flight.skip();
    g.enterPocket('treasure');
    g.flight.skip();
   });
   await hear('treasure');
   assert.equal((await state()).sub,lines.treasure[0]);
   console.log('PASS',width,'orchard landing, treasure skip');
   await page.evaluate(()=>{
    const g=window.__NS.game;
    g.enemies=[];g.pocket.returnT=0;g.phase='cleanup';g.exitPocket();g.flight.skip();
    g.run.wave=7;g.state='play';g.enemies=[];g.startWave();
   });
   await page.waitForFunction(()=>!!window.__NS.game.audio.radio.speaking);
   await page.evaluate(()=>{
    const g=window.__NS.game, h=g.run.segs[0];
    h.hp=h.maxHp*.24;h.invuln=10;
   });
   await page.waitForFunction(()=>['low','low2'].includes(window.__NS.game.audio.radio.speaking?.key));
   console.log('PASS',width,'critical health');
   await page.evaluate(()=>window.__NS.game.audio.setEnabled(false));
   assert(!(await state()).talking);
   console.log('PASS',width,'rift & mute');
  }
  assert.deepEqual(errors,[]);
  assert(audioRequests.every(s=>/^200|^304/.test(s)));
 } catch(e) {
   console.log('FAIL',width,e.stack?.slice(0,1050),await state().catch(()=>null),audioRequests);
   failed=true;
 }
 await page.close();
}
await browser.close();
if(failed)process.exitCode=1;
