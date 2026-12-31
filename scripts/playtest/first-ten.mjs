// Run from repository root. One persistent mobile save per process, one JSON row per settlement.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { buildSync } from "esbuild";
const [host="http://127.0.0.1:4173",n="10",mode="focus",batch="1",picker="basic"] = process.argv.slice(2);
if (!["basic","smart"].includes(picker) || !["127.0.0.1","localhost","[::1]"].includes(new URL(host).hostname) ||
    !["focus","daily","hold","research","value"].includes(mode) || !Number.isSafeInteger(+n) || !(+n>0) ||
    !Number.isSafeInteger(+batch)) throw Error("Expected local URL, runs, policy and seed group");
const rules=buildSync({stdin:{contents:`
  import { META } from "./src/config/meta";
  import { researchWeapon } from "./src/gameplay/arsenal";
  import { shopWeaponPrice } from "./src/gameplay/r15";
  window.rules={META,researchWeapon,shopWeaponPrice};
`,resolveDir:process.cwd(),loader:"ts"},bundle:true,write:false,format:"iife",platform:"browser"}).outputFiles[0].text;
const checkpoint=process.env.TEST_SAVE;
const previous=checkpoint && existsSync(checkpoint)?JSON.parse(readFileSync(checkpoint,"utf8")):null;
if(previous && (previous.mode!==mode || previous.batch!==batch || previous.picker!==picker))throw Error("Checkpoint mismatch");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--disable-webgl","--disable-gpu"]});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.addInitScript({content:readFileSync("scripts/playtest/bot.js","utf8")});
  await page.addInitScript({content:rules});
  if(previous)await page.addInitScript(data=>localStorage.setItem("neonSnakeArmed_v3",JSON.stringify(data)),previous.data);
  await page.goto(host);
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(fresh=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.renderWorld=()=>{};
    g.audio.setEnabled(false);
    if(fresh && !g.save.resetProgress())throw Error("save reset failed");
  },!previous);
  for(let i=(previous?.i||0)+1;i<=+n;i++) {
    const row=await page.evaluate(({i,mode,seed,picker})=>{
      const g=window.__NS.game,d=g.save.data,{META,researchWeapon,shopWeaponPrice}=window.rules;
      const q=s=>document.querySelector(s);
      let random=seed;
      Math.random=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
      const now=Date.now;
      Date.now=()=>1798718400000+seed;
      const bank=d.souls;
      if(picker==="smart")g.time=0;
      d.heat=0;
      d.char="neon";
      if(mode==="daily" && i===1) g.startDailyRun();
      else g.startRun();
      g.startWave();
      Date.now=now;
      const r=g.run,h=r.segs[0],st={heading:0,inCave:false};
      const guns=()=>r.segs.filter(s=>s.weaponId).map(s=>[s.weaponId,s.weaponLv,s.fusionPoints||0]);
      const open={hp:h.maxHp,shield:h.shield,slots:g.armorySlots(),research:[...d.unlockedWeapons],meta:{...d.meta},guns:guns()};
      if(!g.autoAttackEnabled() || r.wave!==0 || r.heat!==0 || r.endless) throw Error("bad opening");
      g.input.desiredHeading=()=>st.heading;
      const plan=["blaster","shotgun","tesla","frost","laser","flamer","missile"];
      const priority=id=>plan.includes(id)?20-plan.indexOf(id):0;
      // Basic picks the first bonus if no weapon is offered. Smart also values survival and global multipliers.
      const score=c=>{
        if(picker==="basic")return c.k==="wup"?40+priority(c.weaponId):0;
        if(c.k==="wup")return 23+priority(c.weaponId)+c.tier*3+
          ({variant:12,special:9,damage:7,rate:6,focus:7}[c.stat]||0);
        return ({allDamage:42,allRate:38,armor:40,hull:30,reservoir:28,salvage:41,scholar:33,
          nanoflow:29,luck:30,magnet:18,allArea:12,allRange:12}[c.stat]||3)+c.tier*4;
      };
      let ticks=0,pauses=0,cards=0,ults=0,buys=0,wave=-1,start=0,shop=-1;
      const bosses=[];
      const fail=()=>{throw Error(JSON.stringify([mode,i,r.wave,g.state,g.phase,!!g.pocket,h.hp,
        q("#overlay")?.innerText.slice(0,150),[...document.querySelectorAll("#overlay [data-act]")].slice(0,7).map(el=>[el.dataset.act,el.dataset.arg])]));};
      while(!r.campaignCleared && g.state!=="dying" && h.hp>0 && !r.settled){
        if(++pauses>80 || ticks-start>30*480) fail();
        if(g.flight.active) g.flight.skip();
        if(g.bossCutin) g.skipBossCutin();
        if(g.assembly.active){q("dialog [data-fuse]")?.click();g.assembly.skip();continue;}
        if(g.state==="cutin"){g.cutin=null;g.hideCutinDom();g.state="play";}
        if(g.state==="ui"){
          const waveCard=!!q(".wave-reward");
          if(waveCard||q(".xp-reward")){
            const options=waveCard?g.waveOpts:g.lvOpts;
            g.claimReward(options.findIndex(c=>score(c)===Math.max(...options.map(score))),waveCard);
            cards++;
          }else if(q('[data-act="pickTrait"]')){
            g.dispatchAct("pickTrait",q('[data-act="pickTrait"]').dataset.arg);
          }else if(q(".shop-panel")){
            if(shop!==r.wave){
              shop=r.wave;
              if(h.hp<h.maxHp || r.segs.some(s=>s.paralyzed))g.dispatchAct("repair","");
              const price=shopWeaponPrice(r.wave,r.heat,r.shopDiscount);
              for(let k=0;k<3 && r.gold>=price;k++){
                const owned=id=>r.segs.some(s=>s.weaponId===id);
                const weight=id=>priority(id)+(owned(id)?0:30);
                const offers=r.shopOffers.map((c,index)=>({...c,index})).filter(c=>c.kind==="weapon"&&!c.sold)
                  .sort((a,b)=>weight(b.id)-weight(a.id));
                for(const c of offers){
                  if(r.gold<price||g.assembly.active)break;
                  const upgrade=owned(c.id);
                  if(!upgrade && (g.armoryFull() || !g.canMountBody()))continue;
                  g.buyStationWeapon(upgrade?"upgradeW":"buyW",c.id+"~"+c.index);
                  if(r.shopOffers[c.index]?.sold)buys++;
                }
                if(g.assembly.active || r.gold<price || k===2 || (!r.shopFreeRefresh && r.gold<price+12)) break;
                g.rerollShop();
              }
            }
            if(!g.assembly.active)g.depart();
          }else fail();
          continue;
        }
        if(g.state!=="play")fail();
        pauses=0;
        if(wave!==r.wave){
          wave=r.wave;start=ticks;
          if(wave%5===4)bosses.push({chapter:(wave+1)/5,hp:h.hp,max:h.maxHp,guns:guns()});
        }
        if(ticks%3===0){
          st.inCave=!!g.tactics?.cave;
          window.__bot.steer(g,st,"roam");
          const enemies=g.enemies.filter(e=>!e.dead);
          // When roaming cannot finish cleanup, steer towards the remaining contact and ram.
          if(ticks-start>30*120 && enemies.length && (g.phase==="cleanup" || enemies.some(e=>e.boss))){
            const last=enemies.find(e=>e.boss) || enemies.reduce((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)<Math.hypot(b.x-h.x,b.y-h.y)?a:b);
            st.heading=Math.atan2(last.y-h.y,last.x-h.x)+0.35*Math.sin(ticks/45);
          }
          if(r.ult>=100 && g.canUseUlt() && (enemies.some(e=>e.boss)||enemies.length>=10||(h.shield<2 && enemies.length>=3))){
            g.tryUlt();ults++;continue;
          }
          if(enemies.some(e=>Math.hypot(e.x-h.x,e.y-h.y)<170))g.useTailSkill();
        }
        g.input.dashing=r.energy>30 && (ticks%141<13 || g.bullets.some(b=>b.enemy && Math.hypot(h.x-b.x,h.y-b.y)<60 && (h.x-b.x)*b.vx+(h.y-b.y)*b.vy>0));
        ticks++;
        g.time+=1/30;
        g.updatePlay(1/30);
      }
      const win=!!r.campaignCleared;
      if(win ? r.wavesCleared!==20 : (g.state!=="dying" || h.hp>0))fail();
      const end={state:g.state,hp:h.hp,cause:r.lastHitFrom,perks:{...r.perks},level:r.level,clock:r.runT};
      if(!r.settled)g.runEnd(win);
      const ordinary=d.souls-bank;
      g.claimAchievements();
      const earned=d.souls-bank;
      const steps={slots:3,armory:2,soul:3,dmg:3,rapidFeed:3,headShield:2,luck:3,dashGuard:3,revive:1,
        xp:3,armor:2,bodyHealth:2,bodyShield:2,bodyArmor:2,supply:1,reroll:1,cache:2,precision:2,hp:3};
      const order="slots armory soul slots dmg rapidFeed soul headShield slots soul armory luck dashGuard revive".split(" ");
      for(let j=0;j<4;j++)for(const [id,m] of Object.entries(steps)) if(j<m)order.push(id);
      // Alternate route buys inexpensive upgrades first, without waiting for a costly expansion.
      const cheap="luck dmg rapidFeed headShield xp slots armory armor revive dashGuard hp soul bodyShield bodyHealth slots armory".split(" ");
      const sequence=mode==="value"?Array(14).fill(cheap).flat():[...order,...Array(14).fill(Object.keys(steps)).flat()];
      if(mode!=="hold")for(const id of sequence){
        const m=META.find(v=>v.id===id),lv=d.meta[id]||0;
        if(lv>=m.max)continue;
        const cost=m.cost(lv);
        if(cost>d.souls){if(mode==='value')continue;break;}
        d.meta[id]=lv+1;
        d.souls-=cost;
      }
      if(mode==="research")for(const id of ["frost","laser","flamer","missile","blade","shockwave","plasma","kestrel","harrier"])researchWeapon(d,id);
      g.save.persist();
      return {mode,i,picker,seed,open,end,waves:r.wavesCleared,win,kills:r.kills,seconds:Math.round(ticks/30),cards,buys,ults,bosses,
        guns:guns(),earned,ordinary,medals:earned-ordinary,spent:bank+earned-d.souls,bank:d.souls,points:d.weaponPoints,unlocked:d.unlockedWeapons};
    },{i,mode,picker,seed:94800+Number(batch)*113+i});
    if(checkpoint){
      const data=await page.evaluate(()=>window.__NS.game.save.data);
      writeFileSync(checkpoint+".tmp",JSON.stringify({mode,batch,picker,i,data}));
      renameSync(checkpoint+".tmp",checkpoint);
    }
    console.log(JSON.stringify(row));
  }
} finally {await browser.close();}
