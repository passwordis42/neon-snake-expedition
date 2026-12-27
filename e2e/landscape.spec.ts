import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { unlockFromMenu } from "./developer-session";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(({}, info) => test.skip(info.project.name !== "mobile-portrait"));
test.beforeEach(learnedControls);

// 包含浏览器提供接口但不授予权限，以及内置浏览器缺少接口两种情况。
async function open(page: Page, embedded = false) {
  await page.addInitScript(embedded => {
    const calls: string[] = [];
    Object.assign(window,{ nativeRequests:calls });
    if (embedded) {
      Object.defineProperty(screen,"orientation",{value:undefined});
      Object.defineProperty(HTMLDialogElement.prototype,"showModal",{value:undefined});
      Object.defineProperty(HTMLDialogElement.prototype,"close",{value:undefined});
      Object.defineProperty(Element.prototype,"requestFullscreen",{value:undefined});
      Object.defineProperty(Element.prototype,"setPointerCapture",{value:undefined});
      const match=window.matchMedia.bind(window);
      window.matchMedia=q=>match(q.includes("pointer: coarse") ? "not all" : q);
      Object.defineProperty(navigator,"userAgent",{value:navigator.userAgent+" MicroMessenger/8.0"});
    } else {
      Object.defineProperty(document,"fullscreenEnabled",{value:true});
      Element.prototype.requestFullscreen=async()=>{calls.push("fullscreen");};
      Object.defineProperty(screen.orientation,"lock",{value:async()=>{calls.push("lock");throw Error("denied");}});
    }
  },embedded);
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isCombatReady());
}

async function play(page: Page) {
  await page.locator(".start-btn").tap();
  await page.locator(".wave-go").tap();
  await expect(page.locator("#stick")).toBeVisible();
  await expect(page.locator(".landscape-guide")).toHaveCount(0);
  await page.waitForFunction(()=>window.__NS.game.waveT>0);
}

async function rightFinger(page: Page, button: "#aimStick" | "#coilBtn") {
  const box = (await page.locator(button).boundingBox())!;
  return { id:2, x:Math.round(box.x + box.width/2), y:Math.round(box.y + box.height/2) };
}

for (const embedded of [false,true]) test(embedded ? "模拟内置浏览器无锁屏和指针捕获也能双指竖玩" : "支持全屏的手机直接竖玩，不请求全屏或锁定方向", async ({page})=>{
  await open(page,embedded);
  if (embedded) {
    await page.locator('.menu-panel [data-act="settings"]').tap();
    await page.locator('[data-act="practiceSticks"]').tap();
    await expect(page.locator(".touch-lesson.inline-modal")).toBeVisible();
    await page.locator(".lesson-leave").tap();
    await expect(page.locator(".dialog-veil")).toHaveCount(0);
    await page.locator('[data-act="settingsBack"]').tap();
  }
  await play(page);
  const cdp=await page.context().newCDPSession(page);
  const left={id:1,x:90,y:650}, right=await rightFinger(page,"#aimStick");
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[left,right]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...left,x:155},{...right,y:right.y-60}]});
  // 390 宽手机上，旧的 65 px 拖动现在仍可巡航。只移动左手到新外圈，右杆射向不变。
  const read = () => page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.input.stickActive,g.input.dashing,g.manualAim()];
  });
  expect(await read()).toEqual([true,false,-Math.PI/2]);
  const radius = (await page.locator("#stick .stick-ring").boundingBox())!.width / 2;
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...left,x:left.x+radius},{...right,y:right.y-60}]});
  expect(await read()).toEqual([true,true,-Math.PI/2]);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  // 内置浏览器即使没有显式指针捕获，拖出按钮后仍应能向左发射。
  const coil=await rightFinger(page,"#coilBtn");
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[coil]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...coil,x:coil.x-120}]});
  await page.evaluate(()=>{
    const g=window.__NS.game;
    for(let i=0;i<30;i++) g.updatePlay(1/60);
  });
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    g.updatePlay(1/60);
    g.app.ticker.start();
    return [g.coil.s.phase,Math.abs(g.coil.aim)];
  })).toEqual(["strike",Math.PI]);
  // 快速拖出盘踞键后立即暂停，不依赖浏览器合成 click。
  await page.locator("#pauseBtn").tap();
  await expect(page.locator(".pause-panel")).toBeVisible();
  await page.locator('[data-act="resume"]').tap();
  expect(await page.evaluate(()=>(window as Window & {nativeRequests?:string[]}).nativeRequests)).toEqual([]);
  await expect(page.locator("#aimStick")).toBeVisible();
});

test("旋转浏览器清除原触点，回到竖屏仍可继续，手动暂停保留",async({page})=>{
  await open(page);
  await play(page);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{id:1,x:82,y:640},await rightFinger(page,"#aimStick")]});
  await expect(page.locator(".combat-stick.live")).toHaveCount(2);
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator(".combat-stick.live")).toHaveCount(0);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
  await page.locator("#pauseBtn").tap();
  await page.setViewportSize({width:375,height:667});
  await expect(page.locator(".pause-panel")).toBeVisible();
  const before=await page.evaluate(()=>window.__NS.game.waveT);
  await page.locator('[data-act="resume"]').tap();
  await page.waitForFunction(t=>window.__NS.game.waveT>t,before);
  await expect(page.locator("#aimStick")).toBeVisible();
});

test("竖屏清场拾取后能换图，飞行结束直接开战",async({page})=>{
  await open(page,true);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies=[];
    g.updateWave(g.waveDur);
    g.updateWave(5);
    g.dispatchAct("waveReward","0");
    g.chooseRoute("repair_zone");
    g.dispatchAct("nextWave","");
  });
  await expect(page.locator(".map-flight")).toBeVisible();
  await page.locator(".map-flight").tap();
  await expect(page.locator(".map-flight")).toHaveCount(0);
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    g.last=performance.now()-40;
    g.frame();
    return [g.phase,g.waveT>0,g.acceptsCombatInput()];
  })).toEqual(["fight",true,true]);
});

test("竖屏大招特写与合体正常播放",async({page})=>{
  await open(page,true);
  await play(page);
  const elapsed=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.playCutin("大招释放","测试","#fff");
    const t=g.cutin!.t;
    g.last=performance.now()-100;
    g.frame();
    return t-g.cutin!.t;
  });
  expect(elapsed).toBeGreaterThan(0);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.cutin!.t=0;
    g.frame();
    g.run!.segs.find(s=>s.weaponId)!.weaponLv=10;
    g.grantTestGun("tesla",10);
    g.grantTestGun("shotgun",10);
    g.assembly.play(g,"stormgun");
  });
  await expect(page.locator(".assembly.assembling")).toBeVisible();
  await page.locator(".assembly.assembling button").tap();
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.some(s=>s.weaponId==="stormgun"))).toBe(true);
});

test("竖屏进入测试场可直接安全退出",async({page})=>{
  await open(page);
  await unlockFromMenu(page);
  await page.locator(".range-entry").tap();
  await expect(page.locator("#rangeExit")).toBeVisible();
  await page.locator("#rangeExit").tap();
  await expect(page.locator(".menu-panel")).toBeVisible();
  await expect(page.locator(".landscape-guide")).toHaveCount(0);
});
