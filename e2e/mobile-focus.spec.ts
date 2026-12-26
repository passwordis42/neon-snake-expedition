import { test, expect, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(learnedControls);

async function enter(page:Page, width:number, height:number) {
  await page.setViewportSize({width,height});
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(async()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.syncTouchChrome();
    g.renderHud();
    await document.fonts.ready;
  });
}

test("触屏教学后不复读，危险打断普通通讯，教程与短提示共用一个显示位", async({page},info)=>{
  test.skip(info.project.name!=="mobile-portrait");
  await enter(page,320,568);
  const guide=page.locator("#microGuide"), message=page.locator("#battleDispatch"), toast=page.locator("#r14Toast");
  await expect(guide).toBeHidden();
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.noteFirstToast("coil");
    g.report("deploy_neon",0);
  });
  await expect(toast).toBeHidden();
  await expect(message).toBeVisible();
  await page.evaluate(()=>window.__NS.game.pushCombatToast("lesson","拾取零件，长出空节"));
  await expect(message).toBeHidden();
  await expect(toast).toBeVisible();
  await page.evaluate(()=>window.__NS.game.report("low",0));
  await expect(message).toContainText("蛇头危急");
  await expect(message).toBeVisible();
  await expect(toast).toBeHidden();
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.tickR14(3);
    g.time+=5;
    g.frame();
  });
  await expect(message).toBeHidden();
  await expect(toast).toHaveText("拾取零件，长出空节");
  await expect(toast).toBeVisible();
});

for (const [width,height] of [[320,568],[390,844]]) {
  test(width+"×"+height+" 连续十次移动中手瞄、回拉取消、定向冲刺",async({page,browserName},info)=>{
    test.skip(info.project.name!=="mobile-portrait" || browserName!=="chromium");
    await enter(page,width,height);
    const {left,aim,pad,clear}=await page.evaluate(()=>{
      const g=window.__NS.game;
      // 只验证操作，不让刷怪、经验选卡与转场中断这次连续按压。
      g.updateWave=()=>{};
      g.tickTutorial=()=>{};
      g.hazards=[];
      g.terrain.walls=[];
      g.terrain.pools=[];
      g.pickups=[];
      g.run!.ult=100;
      g.renderHud();
      const box=(id:string)=>document.querySelector(id)!.getBoundingClientRect();
      const key=(id:string,n:number)=>{
        const r=box(id);
        return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),id:n};
      };
      return {left:key("#stick",1),aim:key("#aimStick",2),pad:key("#coilBtn",2),
        clear:box(".segstrip").top-Math.max(box("#stick").bottom,box("#aimStick").bottom)};
    });
    expect(clear).toBeGreaterThan(0);
    const input=await page.context().newCDPSession(page);
    const press=(type:"touchStart"|"touchMove"|"touchEnd",...touchPoints:typeof left[])=>input.send("Input.dispatchTouchEvent",{type,touchPoints});
    const tick=async(frames:number)=>page.evaluate(n=>{
      const g=window.__NS.game;
      for (let j=0;j<n;j++) {g.time+=1/60; g.updatePlay(1/60)}
      g.renderHud();
      return {phase:g.coil.s.phase,aim:g.input.touchAiming,move:g.input.stickActive,ult:g.run!.ult,tail:document.getElementById("tailBtn")!.classList.contains("casting")};
    },frames);
    const ring=page.locator("#aimStick .stick-ring");
    await expect(ring).toHaveCSS("opacity","0");
    await press("touchStart",left);
    for(let n=0;n<10;n++){
      const move={...left,x:left.x+Math.round(30*Math.cos(n)),y:left.y+Math.round(30*Math.sin(n))};
      await press("touchMove",move);
      // 首轮在装备条上沿落指，确认浮动准星也会避让。
      const point=n ? aim : {...aim,y:height-84};
      await press("touchStart",move,point);
      await press("touchMove",move,{...point,y:point.y-30});
      await expect(ring).toHaveCSS("opacity","0.9");
      expect(await tick(2)).toMatchObject({aim:true,move:true});
      expect(await ring.evaluate(el=>el.getBoundingClientRect().bottom <
        document.querySelector(".segstrip")!.getBoundingClientRect().top)).toBe(true);
      await press("touchEnd",point);
      await expect(page.locator("#aimStick")).not.toHaveClass(/live/);
      for(const cancel of [true,false]){
        const direction={...pad,x:pad.x+(n%2?52:-52)};
        await press("touchStart",move,pad);
        await press("touchMove",move,direction);
        await expect(page.locator("#coilBtn")).toHaveClass(/directed/);
        expect(await tick(30)).toMatchObject({phase:"hold",aim:false,move:true});
        await expect(page.locator("#tailBtn")).toBeHidden();
        await expect(page.locator("#ultBtn")).toBeHidden();
        await expect(page.locator("#coilStatus")).toHaveText("松手冲刺");
        if(cancel){
          await press("touchMove",move,pad);
          await expect(page.locator("#coilStatus")).toHaveText("松手取消");
        }
        await press("touchEnd",cancel ? pad : direction);
        await expect(page.locator("#tailBtn")).toBeVisible();
        await expect(page.locator("#ultBtn")).toBeVisible();
        const after=await tick(2);
        expect(after).toMatchObject({phase:cancel?"idle":"strike",move:true,aim:false,ult:100,tail:false});
        expect((await tick(135)).phase).toBe("idle");
      }
    }
    await press("touchEnd");
    await expect(page.locator("#stick")).not.toHaveClass(/live/);
    expect(await tick(1)).toMatchObject({move:false,aim:false,phase:"idle"});
  });
}
