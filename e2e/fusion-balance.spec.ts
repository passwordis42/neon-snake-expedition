import { test, expect } from "@playwright/test";
import { EVOS, ingredients } from "../src/config/weapons";
import { superTraits } from "../src/gameplay/superTraits";
import { collectedRange } from "./collected-range";

declare const process: { env: { NS_BALANCE_PAIR?: string } };

// 独立测试场内比较四套装备。每个场景固定站位与随机序列，按实际命中结算，保留同协、冻结和机群返航。
test("全部合体在单体、集群和分散移动靶上各运行 30 秒", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  test.setTimeout(180000);
  await collectedRange(page);
  await expect(page.locator("#rangeWeapon")).toBeVisible();
  const recipes = EVOS.map(ev => ({ id:ev.to, parts:ingredients(ev), trait:superTraits(ev.to)[0].id }));
  const stages = process.env.NS_BALANCE_PAIR === "1" ? [1] : [0,1,2,3];
  const result = await page.evaluate(({recipes, stages}) => {
    const g = window.__NS.game, range = g.range!, run = g.run!;
    g.app.ticker.stop();
    range.pause(false);
    range.stationary = true;
    // 不执行绘图，靶位移动由下面的固定轨迹控制。
    g.renderWorld = () => {};
    const select = document.querySelector<HTMLSelectElement>("#rangeWeapon")!;
    // 测试场正式界面限定单件。测试三件同协时按相同顺序驱动战斗子系统，保留三座炮台。
    function tick() {
      const dt=1/60;
      range.meter.tick(dt);
      g.time+=dt; run.runT+=dt;
      g.tickWeaponTraits(dt);
      g.updateWeapons(dt);
      g.updateBullets(dt);
      g.tactics.update(g,dt);
      g.updateEnemies(dt);
      g.updateFx(dt);
    }
    const rows = [];
    for (const {id, parts, trait} of recipes) {
      for (const scene of ["boss","cluster","moving"]) {
        const dps = [], frozen = [], threshold: (number|null)[] = [];
        for (const stage of stages) {
          let seed=713;
          Math.random = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
          g.lootRng = () => .99;
          run.segs.length=2;
          g.time=run.runT=0;
          select.value=id;
          select.dispatchEvent(new Event("change"));
          const mount=run.segs[1], {x,y}=mount;
          const guns = stage===0 ? parts : stage===3 ? [id,"blaster","shotgun"] as const : [id];
          run.segs=[run.segs[0],...guns.map((weaponId,i)=>({
            ...mount, id:10+i, x:x-36*i, y, weaponId, weaponLv:stage===0 ? 10:1,
            kind:stage>0 && !i ? "ultimate" as const : "weapon" as const,
            grade:stage===0 ? 3 as const : 0 as const, superTrait:stage>=2 && !i ? trait:undefined,
            mods:stage===0 ? { damage:70,rate:20,range:0 }:undefined,
          }))];
          run.dmgAcc=0;
          run.triads=[];
          g.checkEvolve();
          g.enemies=[];g.bossParts=[];
          const count=scene==="boss"?1:9;
          for (let i=0;i<count;i++) {
            const target=g.spawnEnemy("grunt")!;
            Object.assign(target,{ x:x+138+(i%3)*37, y:y+(count===1?0:Math.floor(i/3)-1)*37,
              boss:count===1,type:count===1?"boss":"grunt",kind:count===1?0:undefined,
              r:count===1?54:16, armT:0,hp:1e8,maxHp:1e8,rangeDummy:false });
          }
          // 以热度 0 第五波本体血量作为固定伤害门槛。超时单列，不折算成 60 秒击杀。
          let frozenSteps=0, time:number|null=null;
          for(let frame=0;frame<1800;frame++){
            if(scene==="moving")g.enemies.forEach((e,i)=>{
              const t=frame/60*1.25+Math.PI*2*i/count;
              e.x=x+160+112*Math.cos(t);e.y=y+151*Math.sin(t);
            });
            tick();
            if(scene==="boss" && time===null && run.dmgAcc>=16100)time=+( (frame+1)/60 ).toFixed(2);
            for(const e of g.enemies) if(e.freezeT>0) frozenSteps++;
          }
          dps.push(Math.round(run.dmgAcc/30));
          frozen.push(Math.round(frozenSteps*100/(count*1800)));
          if(scene==="boss") {
            for(let frame=1800;time===null && frame<3600;frame++){
              tick();
              if(run.dmgAcc>=16100)time=+((frame+1)/60).toFixed(2);
            }
            threshold.push(time);
          }
        }
        rows.push({id,scene,dps,frozen,threshold});
      }
    }
    return rows;
  },{recipes, stages});
  console.table(result.map(r=>({...r,dps:r.dps.join("/"),frozen:r.frozen.join("/"),threshold:r.threshold.join("/")})));
  await info.attach("fusion-balance.json",{body:JSON.stringify(result),contentType:"application/json"});
  expect(result).toHaveLength(recipes.length*3);
  for(const r of result)expect(r.dps.every(v=>Number.isFinite(v) && v>0),r.id+" "+r.scene).toBe(true);
});
