import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(async ()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.cam.x=g.run!.segs[0].x;
    g.cam.y=g.run!.segs[0].y;
    g.run!.ult=100;
    g.run!.combo=23;
    g.syncTouchChrome();
    g.renderHud();
    await document.fonts.ready;
  });
});

test("触屏实战通讯在首领条、小地图与左右操作区之间避让，旋转后仍在安全区",async({page,isMobile})=>{
  test.skip(!isMobile);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.spawnBoss(1);
    g.skipBossCutin();
    g.minimapOpen=true;
    g.guide={phase:"hold",elapsed:1,fade:1};
    g.syncMicroGuide();
    g.pushCombatToast("cave","进入山洞，留意计时");
    g.renderHud();
    g.time+=60;
    g.report("boss2",0);
  });
  for (const [width,height,top,side,bottom] of [
    [320,568,0,0,0], [390,844,44,0,24], [844,390,0,36,16], [568,320,0,36,16], [375,667,20,0,12],
  ]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>window.__NS.game.viewW===innerWidth && window.__NS.game.viewH===innerHeight);
    const seen=await page.evaluate(({top,side,bottom})=>{
      const g=window.__NS.game;
      const style=document.getElementById("app")!.style;
      for (const [key,n] of Object.entries({top,right:side,bottom,left:side})) style.setProperty("--safe-"+key,n+"px");
      g.renderHud();
      const el=document.getElementById("battleDispatch")!;
      const b=el.getBoundingClientRect();
      const chrome=".hud-tl,.hud-tc,.hud-tr,.boss-hud,.minimap,.segstrip,#stick,#aimStick,#tailBtn,#ultBtn,#coilBtn,#autoAttackBtn,#pauseBtn,#soundBtn,#microGuide,#r14Toast";
      const overlap=[...document.querySelectorAll(chrome)].filter(c=>{
        const r=c.getBoundingClientRect();
        return r.width && r.height && getComputedStyle(c).visibility!=="hidden" &&
          b.left<r.right && b.right>r.left && b.top<r.bottom && b.bottom>r.top;
      }).map(c=>c.id||c.className);
      return {
        overlap, inside:b.left>=side && b.right<=g.viewW-side && b.top>=top && b.bottom<=g.viewH-bottom,
        onAim:b.left<g.viewW*.56 && b.right>g.viewW*.44 && b.top<g.viewH*.56 && b.bottom>g.viewH*.44,
        clipped:el.scrollWidth>el.clientWidth || el.scrollHeight>el.clientHeight,
      };
    },{top,side,bottom});
    await expect(page.locator("#battleDispatch")).toBeVisible();
    await expect(page.locator("#battleDispatch")).toContainText("虚空吞噬者");
    expect(seen,width+"×"+height).toEqual({overlap:[],inside:true,onAim:false,clipped:false});
  }
});

test("预警出现的首帧可切换自动攻击，暂停后可回看，桌面沿用原有布局",async({page,isMobile})=>{
  const position=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.time+=60;
    g.report("low",0);
    const el=document.getElementById("battleDispatch")!;
    const b=el.getBoundingClientRect();
    return {top:el.style.top,passThrough:getComputedStyle(el).pointerEvents==="none",above:b.bottom<innerHeight*.6};
  });
  const message=page.locator("#battleDispatch");
  await expect(message).toHaveClass(/urgent/);
  await expect(message).toBeVisible();
  expect(position.passThrough).toBe(true);
  if (isMobile) {
    expect(position.above).toBe(true);
    const button=page.locator("#autoAttackBtn");
    await expect(button).toHaveAttribute("aria-pressed","true");
    await button.tap();
    await expect(button).toHaveAttribute("aria-pressed","false");
    // 模拟短暂占满候选区域的战况提示，释放空间后可恢复，拥挤时也能暂停回看。
    const block=(busy:boolean)=>page.evaluate(busy=>{
      const g=window.__NS.game, bar=document.getElementById("eventBar")!;
      bar.style.cssText=busy?"inset:0;max-width:none;transform:none":"";
      bar.classList.toggle("hidden",!busy);
      g.hints.place(g);
    },busy);
    await block(true);
    await expect(message).toBeHidden();
    await block(false);
    await expect(message).toBeVisible();
    await block(true);
    await page.locator("#pauseBtn").tap();
  } else {
    expect(position.top).toBe("");
    await page.locator("#pauseBtn").click();
  }
  await expect(message).toBeHidden();
  await page.locator(".pause-log summary").click();
  await expect(page.locator(".pause-log .dispatch")).toContainText("蛇头危急");
});

test("浮动双杆落指、拉满、收回及重新落指时，紧急播报即时让开圆环和杆芯",async({page,isMobile,browserName})=>{
  test.skip(!isMobile || browserName!=="chromium");
  const cdp=await page.context().newCDPSession(page);
  const check=async(move:boolean, aim:boolean)=>{
    // CDP 可能先确认 touchEnd/touchCancel，随后才派发指针事件。时钟已停止，等待输入落地不会推进 HUD。
    await page.waitForFunction(({move,aim})=>{
      const input=window.__NS.game.input;
      return input.stickActive===move && input.touchAiming===aim;
    },{move,aim},{timeout:3000});
    const seen=await page.evaluate(()=>{
      const g=window.__NS.game, message=document.getElementById("battleDispatch")!;
      const b=message.getBoundingClientRect();
      const hits=[...document.querySelectorAll(".stick-ring,.stick-knob,.stick-status,#coilBtn,#tailBtn,#ultBtn,#autoAttackBtn")].filter(c=>{
        const r=c.getBoundingClientRect();
        return r.width && r.height && b.left<r.right && b.right>r.left && b.top<r.bottom && b.bottom>r.top;
      }).map(c=>c.id||c.className);
      const safe=document.getElementById("hud")!.getBoundingClientRect();
      return {move:g.input.stickActive,aim:g.input.touchAiming,visible:b.width>0 && b.height>0 && b.top>=safe.top && b.bottom<=safe.bottom,hits};
    });
    expect(seen).toEqual({move,aim,visible:true,hits:[]});
  };
  for (const [width,height,top,bottom] of [[390,844,0,0],[320,568,0,0],[393,852,59,34]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>window.__NS.game.viewW===innerWidth && window.__NS.game.viewH===innerHeight);
    const left=await page.evaluate(({top,bottom})=>{
      const g=window.__NS.game;
      const style=document.getElementById("app")!.style;
      style.setProperty("--safe-top",top+"px");
      style.setProperty("--safe-bottom",bottom+"px");
      g.settings.touchAutoAttack=false;
      g.bannerT=0;
      g.time+=60;
      g.renderHud();
      g.report("low",0);
      const b=document.getElementById("battleDispatch")!.getBoundingClientRect();
      return {id:1,x:Math.round((b.left+b.right)/2),y:Math.round((b.top+b.bottom)/2)};
    },{top,bottom});
    await check(false,false);
    // 刻意按在文字原位置，先检查下一个 HUD 帧之前的落点。
    const pushed={...left,y:left.y+75}, right={id:2,x:Math.round(width*.65),y:left.y+34};
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[left]});
    await check(true,false);
    await page.evaluate(()=>window.__NS.game.renderHud());
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[pushed]});
    await check(true,false);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pushed,right]});
    await check(true,true);
    await page.evaluate(()=>{const g=window.__NS.game;g.time+=60;g.report("phase1",0)});
    await expect(page.locator("#battleDispatch")).toContainText("双喷口过载");
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[pushed,{...right,y:right.y+75}]});
    await check(true,true);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await check(false,false);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{id:3,x:left.x+14,y:136+top}]});
    await check(true,false);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    await check(false,false);
  }
});
