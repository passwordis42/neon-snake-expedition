import { openGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(learnedControls);

async function openHangar(page:Page) {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
  await expect(page.locator(".menu-panel")).toBeVisible();
}

async function press(page:Page,isMobile:boolean,selector:string) {
  const button=page.locator(selector);
  if (isMobile) await button.tap(); else await button.click();
}

const progress=(page:Page)=>page.evaluate(()=>{
  const g=window.__NS.game;
  const point=g.save.resume(false);
  return {
    runs:g.save.data.stats.runs,
    equipped:g.save.data.char,
    campaign:point && {stage:point.stage,id:point.run.runId,char:point.run.char,wave:point.run.wave,gold:point.run.gold},
  };
});

async function savedWave(page:Page) {
  await openHangar(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    Object.assign(g.run!,{wave:6,gold:147});
    g.startWave();
    // 已存远征使用霓虹零号机，下一局另选熔核霸王，验证续局不会被机库选择覆盖。
    g.save.data.chars.ember=true;
    g.save.data.char="ember";
    g.save.persist();
  });
  await openHangar(page);
  const before=await progress(page);
  expect(before).toMatchObject({equipped:"ember",campaign:{stage:"wave",char:"neon",wave:6,gold:147}});
  return before;
}

test("普通远征开战前即使仍在加载也能返回机库，不留首波断点或增加次数，换机可出战",async({page,isMobile})=>{
  if (isMobile) {
    const {width,height}=page.viewportSize()!;
    await page.setViewportSize(width>height ? {width:667,height:375} : {width:320,height:568});
  }
  await openHangar(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.chars.ember=true;
    g.save.persist();
    g.showMenu();
    // 模拟战场资源尚未就绪，只应锁住“开始战斗”。
    g.waveReady=()=>false;
  });
  const before=await progress(page);
  expect(before.campaign).toBeNull();
  await press(page,isMobile,".start-btn");
  await expect(page.locator(".wave-go")).toBeDisabled();
  const back=page.locator(".wave-intro .wave-back");
  await expect(back).toContainText("返回机库");
  await expect(back).toBeEnabled();
  await expect(back).toBeInViewport({ratio:.98});
  await press(page,isMobile,".wave-back");
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await page.evaluate(()=>window.__NS.game.run)).toBeNull();
  expect(await progress(page)).toEqual(before);

  // 重新载入验证持久化，同时恢复正常资源检查。
  await openHangar(page);
  expect(await progress(page)).toEqual(before);
  await press(page,isMobile,'.snake-card[data-arg="ember"]');
  await expect(page.locator(".snake-card.equipped")).toHaveAttribute("data-arg","ember");
  await page.evaluate(()=>window.__NS.game.app.ticker.start());
  await press(page,isMobile,".start-btn");
  await press(page,isMobile,".wave-go");
  await expect(page.locator(".wave-intro")).toBeHidden();
  expect(await page.evaluate(()=>[window.__NS.game.state,window.__NS.game.run?.char])).toEqual(["play","ember"]);
  expect(await progress(page)).toMatchObject({runs:before.runs+1,campaign:{char:"ember",wave:0}});
});

test("续局波次页按 Esc 返回，保留断点，再点继续仍是原角色、波次和金币",async({page,isMobile})=>{
  const before=await savedWave(page);
  const resume=async()=>{
    await press(page,isMobile,".start-btn");
    await expect(page.locator(".wave-intro")).toBeVisible();
    expect(await page.evaluate(()=>{
      const r=window.__NS.game.run!;
      return {id:r.runId,char:r.char,wave:r.wave,gold:r.gold};
    })).toEqual({id:before.campaign!.id,char:"neon",wave:6,gold:147});
  };
  await resume();
  await page.keyboard.press("Escape");
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await progress(page)).toEqual(before);
  await resume();
});

test("从每日挑战波次页返回机库不会覆盖原有普通远征",async({page,isMobile})=>{
  const before=await savedWave(page);
  await openGroup(page, "mode");
  await press(page,isMobile,"[data-act=daily]");
  await press(page,isMobile,"[data-act=dailyStart]");
  await expect(page.locator(".wave-intro")).toContainText("今日挑战");
  await press(page,isMobile,".wave-back");
  await expect(page.locator(".menu-panel")).toBeVisible();
  const after=await progress(page);
  expect(after.campaign).toEqual(before.campaign);
  expect(after.equipped).toBe(before.equipped);
  await press(page,isMobile,".start-btn");
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return [r.daily,r.runId,r.char,r.wave,r.gold];
  })).toEqual([false,before.campaign!.id,"neon",6,147]);
});

async function enterBattle(page:Page, isMobile:boolean) {
  await expect(page.locator(".wave-go")).toBeEnabled({timeout:8000});
  await press(page,isMobile,".wave-go");
  await expect(page.locator(".wave-intro")).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>{
    const g=window.__NS.game;
    return g.state==="play" && g.run?.wave===0 && g.waveT>0.1 && g.app.stage.visible;
  }),{timeout:5000}).toBe(true);
}

test("带有传送门或祭坛的对局结束后，返回机库再开首波，战斗仍能推进",async({page,isMobile})=>{
  const errors:string[]=[];
  page.on("pageerror", error=>errors.push(error.message));
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  for(const scene of ["gate","altar"]) {
    await page.evaluate(kind=>{
      const g=window.__NS.game;
      if(kind==="gate") {
        g.startRun();
        g.run!.wave=10;
        g.buildArena(2);
        g.startWave();
      } else {
        g.settings.reduceMotion=false;
        const head=g.run!.segs[0];
        g.altars.push({x:head.x+60,y:head.y,life:12});
      }
      g.runEnd(false);
    },scene);
    await press(page,isMobile,".settle-panel .evo-back");
    await expect(page.locator(".menu-panel")).toBeVisible();
    // 让机库至少经历一次实际绘制。同步 showMenu / startRun 会绕过旧局的空引用。
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    expect(errors).toEqual([]);
    await press(page,isMobile,".menu-panel .start-btn");
    await enterBattle(page,isMobile);
    expect(errors).toEqual([]);
  }
});

test("同蛇再来一局在布置战场时停帧，前台能自行恢复并开战",async({page,isMobile})=>{
  await openHangar(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    g.runEnd(false);
  });
  await press(page,isMobile,'.settle-actions [data-act="retrySame"]');
  await expect(page.locator(".wave-intro")).toBeVisible();
  await enterBattle(page,isMobile);
  expect(await page.evaluate(()=>window.__NS.game.terrainView.ready)).toBe(true);
});
