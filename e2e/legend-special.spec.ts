import { expect,test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { BASE_WEAPON_IDS } from "../src/config/weapons";
import { signature } from "../src/gameplay/signature";

declare global {
  interface Window { __NS: { game:Game; skipToShop():void } }
}

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.terrain.walls=[];
    g.terrain.barrels=[];
    g.terrain.pools=[];
    g.enemies=[];
    g.lootRng=()=>.99;
    g.settings.touchAutoAttack=false;
    g.input.touchAim=0;
  });
});

test("传奇第三阶改变十四款地面武器的弹道、命中、范围和拦截，保留已学变种",async({page})=>{
  for(const id of BASE_WEAPON_IDS) {
    expect(signature(id,3).desc).toBeTruthy();
    expect(signature(id,3).desc).not.toEqual(signature(id,2).desc);
  }
  const out=await page.evaluate(()=>{
    const g=window.__NS.game,s=g.run!.segs[1];
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const base=g.spawnEnemy("grunt")!;
    let uid=100;
    const target=(x:number,y=0)=>({...base,id:uid++,x:s.x+x,y:s.y+y,armT:0,hp:100000,maxHp:100000,r:8});
    const pct=(value:number)=>Math.round(value*100);
    const damage=(e:typeof base)=>e.maxHp-e.hp;
    const equip=(id:NonNullable<typeof s.weaponId>,variant?:4)=>{
      g.bullets=[];g.zones=[];g.enemies=[];
      Object.assign(s,{weaponId:id,grade:3,weaponLv:10,cd:10,twin:false,
        mods:{damage:0,range:0,rate:0,special:3,variant}});
    };
    const fire=()=>{
      g.fireWeapon(s,1,syn,{angle:0,manual:true});
      return g.bullets[0];
    };
    equip("blaster",4);
    const main=fire();
    const burst=[.08,.08,.08].map(dt=>{
      g.updateWeapons(dt);
      return g.bullets.filter(b=>b.src==="blaster").length;
    });
    const extra=g.bullets.filter(b=>b.src==="blaster" && b!==main).map(b=>[pct(b.dmg/main.dmg),b.bounce]);

    equip("shotgun");
    const random=Math.random;
    Math.random=()=>.75;
    const pellet=fire();
    Math.random=random;
    const spread=pct(Math.abs(Math.atan2(pellet.vy,pellet.vx))/.38);
    const speed=pct(Math.hypot(pellet.vx,pellet.vy)/525);

    equip("laser");
    g.enemies=[target(80),target(80,100),target(80,140),target(80,-150),target(80,-175)];
    fire();
    const laser=g.enemies.slice(1).map(e=>pct(damage(e)/damage(g.enemies[0])));

    equip("missile");
    g.enemies=[target(80),target(80,120),target(80,-160),target(80,180),target(80,230)];
    const missile=fire();
    missile.x=g.enemies[0].x;
    g.updateBullets(0);
    const children=g.bullets.map(b=>[g.enemies.findIndex(e=>e.id===b.guidedId),pct(b.dmg/missile.dmg)]);

    equip("tesla");
    g.enemies=Array.from({length:8},(_,i)=>target(80+i*280));
    fire();
    const shocked=g.enemies.filter(e=>damage(e)>0).length;

    equip("flamer");
    const burning=target(80);
    burning.poisonT=1;g.enemies=[burning];
    const flame=fire();
    g.bullets=[flame];flame.x=burning.x;
    g.updateBullets(0);
    const reignite=pct(damage(burning)/flame.dmg);

    equip("frost");
    g.enemies=[target(80),target(80,180),target(80,181)];
    const frost=fire();
    frost.x=g.enemies[0].x;
    g.updateBullets(0);
    const ice=g.enemies.slice(1).map(e=>[pct(damage(e)/frost.dmg),e.chill??0]);

    const shot=(x:number,y:number)=>g.spawnBullet(x,y,0,{enemy:true,r:3,dmg:1,spd:10,life:1,color:"#fff",alpha:1});
    equip("blade");
    g.time=0;s.bladeClockT=0;
    g.tickBlades(s,1,1);
    const tip=s.bladePose![0];
    shot(tip.x,tip.y);shot(tip.x,tip.y);
    const parry=[0,.19,.2].map(t=>{g.time=t;g.tickBlades(s,1,1);return g.bullets.length;});

    equip("mine");
    fire();
    const mine=g.zones[0];
    g.enemies=[target(mine.x-s.x,mine.y-s.y)];
    g.updateBullets(.01);
    const fragments=g.bullets.map(b=>pct(b.dmg/Number(mine.kind.slice(5))));

    equip("sniper");
    const distant=target(240);
    g.enemies=[distant];
    const bullet=fire();
    g.updateBullets(240/980);
    const calibrated=pct(damage(distant)/bullet.dmg);

    equip("boomerang");
    const hooked=target(235);
    const before=hooked.x;
    g.enemies=[hooked];
    const hook=fire();
    hook.x=before+15;hook.trav=hook.out;
    g.updateBullets(15/420);
    const pull=before-hooked.x;

    equip("poison");
    const slowed=target(100);
    g.enemies=[slowed];
    const vial=fire();
    g.updateBullets(vial.life+.02);

    equip("plasma");
    const orb=fire();
    const near=target(orb.vx*orb.life,70);
    g.enemies=[near];
    g.updateBullets(orb.life+.01);
    const collapse=pct(damage(near)/orb.dmg);

    equip("shockwave");
    shot(s.x+230,s.y);shot(s.x+231,s.y);
    fire();
    return {burst,extra,spread,speed,laser,children,shocked,reignite,ice,parry,fragments,calibrated,
      pull,slow:slowed.slowT,collapse,pulse:g.bullets.map(b=>b.x-s.x)};
  });
  expect(out).toEqual({
    burst:[2,3,4],extra:[[50,2],[50,2],[50,2]],spread:25,speed:130,laser:[45,45,45,0],
    children:[[1,45],[2,45],[3,45]],shocked:7,reignite:190,ice:[[50,1],[0,0]],parry:[1,1,0],
    fragments:Array(18).fill(35),calibrated:250,pull:165,slow:4.5,collapse:240,pulse:[231],
  });
});

test("六款传奇飞行器第三阶保持双僚机，弹丸、投弹、电弧和冲撞均为主机伤害的 80%",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,s=g.run!.segs[1];
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const e=g.spawnEnemy("grunt")!;
    Object.assign(e,{x:s.x+80,y:s.y,hp:1e6,maxHp:1e6,armT:0,r:12});
    const hits:number[]=[];
    const hurt=g.hurtEnemy.bind(g);
    g.hurtEnemy=(target,dmg,opt)=>{hits.push(dmg);hurt(target,dmg,opt);};
    const rows:Record<string,number[]>={};
    for(const id of ["swift","maul","sawwing","kite","kestrel","harrier"] as const) {
      s.weaponId=id;s.grade=3;s.cd=0;s.mods={special:3,rate:0,damage:0,range:0};
      hits.length=0;g.bullets=[];g.zones=[];
      for(let i=0;i<90;i++) g.tickWeaponTraits(1/60);
      g.fireWeapon(s,1,syn);
      if(id==="harrier") for(let i=0;i<60;i++) g.tickWeaponTraits(1/60);
      const dmg=id==="harrier"?g.zones.map(z=>z.blast!):id==="kestrel"?g.bullets.map(b=>b.dmg):hits;
      const peak=Math.max(...dmg);
      rows[id]=dmg.map(d=>Math.round(100*d/peak)).sort((a,b)=>b-a);
    }
    return rows;
  });
  for(const [id,damage] of Object.entries(result)) {
    expect(damage,id).toEqual(id==="kestrel"?[100,100,80,80,80,80]:[100,80,80]);
  }
});
