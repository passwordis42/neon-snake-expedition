// 用独立浏览器上下文在本地重放新档首波，不接触玩家的浏览器或存档。
// node scripts/playtest/opening.mjs http://127.0.0.1:4173 24 >opening.jsonl
import { chromium } from "@playwright/test";

const url=new URL(process.argv[2] ?? "http://127.0.0.1:4173");
const count=Number(process.argv[3] ?? 24);
if (!["localhost","127.0.0.1","[::1]"].includes(url.hostname) || !Number.isSafeInteger(count) || count<1)
  throw Error("请指定本地试玩地址与每组的样本数");
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || undefined,
  args:["--disable-webgl","--disable-gpu"],
});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.goto(url.href);
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  for(let i=0;i<count;i++)for(const turn of [0,1,2]) {
    console.log(JSON.stringify(await page.evaluate(({i,turn})=>{
      const g=window.__NS.game;
      g.app.ticker.stop();
      g.save.resetProgress();
      g.renderWorld=()=>{};
      let seed=123400+i;
      Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
      g.startRun();
      g.startWave();
      const r=g.run,h=r.segs[0],dt=1/60;
      if(!g.settings.touchAutoAttack || r.heat || r.char!=="neon")throw Error("需要新档零号机、热度 0、自动攻击");
      let n=0,picks=0,min=1,grown=null;
      // 直行、约 50°/秒持续转向、仅向侧路金币转向后放手。均不主动出招。
      g.input.desiredHeading=()=>{
        if(turn===2 && n*dt<16) {
          const c=g.pickups.find(p=>p.sideCoin&&!p.pull);
          if(c)return Math.atan2(c.y-h.y,c.x-h.x);
        }
        return turn===1?.88*n*dt:null;
      };
      for(;n<5400;n++) {
        if(g.state!=="play") {
          if(document.querySelector(".xp-reward")&&g.lvOpts.length&&!r.reward) {
            g.claimReward(0,false);
            picks++;
          }
          if(g.state!=="play")break;
        }
        g.time+=dt;
        g.updatePlay(dt);
        if(r.segs.length>=3 && grown===null)grown=(n+1)*dt;
        min=Math.min(min,h.hp/h.maxHp);
        if(r.wave>0||r.reward||g.state==="dying")break;
      }
      if(!r.reward && h.hp>0)throw Error("未到达首波结算，需核查中断或超时");
      return {i,turn,grown,picks,min,secs:(n+1)*dt,win:!!r.reward,shield:h.shield,hp:h.hp,kills:r.kills,
        gold:r.gold,body:r.segs.length-1,got:g.openingRoute.sideGold,first:g.openingRoute.firstTurn,
        can:!!r.reward && r.gold>=31 && !g.armoryFull() && g.canMountBody() && r.segs.some(s=>s.kind==="normal")};
    },{i,turn})));
  }
} finally {
  await browser.close();
}
