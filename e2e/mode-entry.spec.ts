import { expect, test, type Locator } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { openGroup, closeGroup } from "./menu-helpers";
import { learnedControls } from "./learned-controls";

declare global { interface Window { __NS:{game:Game;skipToShop():void} } }

async function press(target:Locator) {
  if (test.info().project.use.isMobile) await target.tap();
  else await target.click();
}

test.beforeEach(async ({page,isMobile})=>{
  await learnedControls({page,isMobile});
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
});

test("首页和模式选择共用出击按钮，主线结束后不会把战绩当成断点",async({page,isMobile})=>{
  const launch=page.locator(".start-btn");
  await expect(launch).toContainText("开始主线");
  await openGroup(page,"mode");
  if(isMobile){
    await expect(page.getByRole("dialog",{name:"模式选择"}).locator(".start-btn")).toBeInViewport();
    await press(page.locator('[data-section="lab"]'));
    await press(page.locator('[data-section="mode"]'));
    await closeGroup(page);
    await expect(page.locator(".save-actions .start-btn")).toBeInViewport();
    await openGroup(page,"mode");
  }
  await expect(launch).toHaveCount(1);
  await press(launch);
  await expect(page.locator(".wave-intro")).toBeVisible();
  await press(page.locator(".wave-go"));
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.kills=120; g.runEnd(false); g.showMenu();
  });
  await expect(launch).toContainText("开始主线");
  expect(await page.evaluate(()=>window.__NS.game.save.data.souls)).toBeGreaterThan(0);
  await openGroup(page,"mode");
  await press(launch);
  await expect(page.locator(".wave-title")).toContainText("1-1");
});

test("新局应用协议和热度，难度页可直接续局并保留本局机体、金币和原难度",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.stats.wins=1;g.save.data.heatMax=1;g.showMenu();
  });
  await openGroup(page,"mode");
  const protocol=page.locator(".protocol-cap").nth(1);
  const selected=await protocol.getAttribute("data-arg");
  await press(protocol);
  await press(page.locator(".heat-capsule"));
  await press(page.locator('.heat-chip[data-arg="1"]'));
  await press(page.locator(".heat-modal .start-btn"));
  await expect(page.locator(".wave-intro")).toBeVisible();
  const first=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    r.wave=6;r.gold=147;g.save.checkpoint({stage:"wave",run:r});
    g.showMenu();
    return [r.protocol,r.heat,r.runId];
  });
  expect(first.slice(0,2)).toEqual([selected,1]);
  await openGroup(page,"mode");
  await expect(page.locator(".start-btn")).toContainText("继续主线");
  await expect(page.locator(".start-btn")).toContainText("波次 2-2");
  await press(page.locator('.protocol-cap[data-arg="standard"]'));
  await press(page.locator(".heat-capsule"));
  await press(page.locator('.heat-chip[data-arg="0"]'));
  await press(page.locator('.lab-tabs [data-act="daily"]'));
  await press(page.locator('.lab-tabs [data-act="heatModal"]'));
  const resume=page.locator(".heat-modal .start-btn");
  await expect(resume).toContainText("继续主线");
  await press(resume);
  await expect(page.locator(".wave-title")).toContainText("2-2");
  expect(await page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return [r.protocol,r.heat,r.runId,r.gold,r.char,r.daily];
  })).toEqual([...first,147,"neon",false]);
});

test("未解锁预览不能绕过模式选择或难度页开战",async({page})=>{
  await press(page.locator('.snake-card[data-arg="frost"]'));
  await openGroup(page,"mode");
  await expect(page.locator(".start-btn")).toBeDisabled();
  await press(page.locator(".heat-capsule"));
  await expect(page.locator(".heat-modal .start-btn")).toBeDisabled();
  await page.evaluate(()=>window.__NS.game.dispatchAct("start",""));
  await expect(page.locator(".wave-intro")).toHaveCount(0);
  await press(page.locator(".heat-modal .evo-back"));
  await expect(page.locator(".menu-panel .start-btn")).toBeEnabled();
});

test("手机默认只显示局部受击特效，电脑默认飘字，切换后重载仍保留",async({page,isMobile})=>{
  const mode=()=>page.evaluate(()=>window.__NS.game.settings.hitFeedback);
  expect(await mode()).toBe(isMobile?"fx":"numbers");
  await press(page.locator('[data-act="settings"]'));
  await press(page.locator('[data-act="settingsJump"][data-arg="display"]'));
  const target=isMobile?"numbers":"fx";
  const pref=page.locator('[data-act="setHitFeedback"][data-arg="'+target+'"]');
  await press(pref);
  await expect(pref).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady);
  expect(await mode()).toBe(target);
  expect(await page.evaluate(()=>window.__NS.game.settings.dmgNumbers)).toBe(true);
});

test("特效模式下头身局部受击不产生文字，破盾扣血保留随身血盾条",async({page})=>{
  const frames=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun(); g.startWave();
    const r=g.run!,[h,s]=r.segs;
    Object.assign(g.cam,{x:h.x,y:h.y});
    Object.assign(g.settings,{hitFeedback:"fx",dmgNumbers:true,shake:"off"});
    const colors:number[]=[];
    const arc=g.strokeArc.bind(g);
    g.strokeArc=(pen,x,y,r,a,b,style)=>{
      if(pen===g.headMark)colors.push(style.color);
      return arc(pen,x,y,r,a,b,style);
    };
    const fill=g.headMark.fill.bind(g.headMark);
    g.headMark.fill=style=>{colors.push(style.color);return fill(style);};
    const read=()=>{
      colors.length=0;g.renderWorld();g.app.render();
      return {labels:document.querySelectorAll(".seg-loss:not([hidden])").length,
        shield:colors.includes(0x55e5ff),broken:colors.includes(0x98f7ff),
        hp:colors.includes(0xff405f),bars:g.headVitals.root.visible};
    };
    h.invuln=s.invuln=0;
    g.hurtSeg(s,2);const body=read();
    r.runT+=.5;
    g.hurtSeg(h,16);const shield=read();
    r.runT+=.5;h.invuln=0;
    g.hurtSeg(h,16);const through=read();
    r.runT+=.5;h.shieldFlash=0;
    return {body,shield,through,after:read(),hp:h.hp};
  });
  expect(frames.body).toMatchObject({labels:0,shield:true,hp:false});
  expect(frames.shield).toMatchObject({labels:0,shield:true,hp:false,bars:true});
  expect(frames.through).toMatchObject({labels:0,broken:true,hp:true,bars:true});
  expect(frames.after).toMatchObject({labels:0,shield:false,broken:false,hp:false});
  expect(frames.hp).toBe(24);
});

test("仅有无尽存档时不显示继续主线，主线开局不覆盖无尽进度",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun(); Object.assign(g.run!,{wave:22,endless:true,gold:237});
    g.save.checkpoint({stage:"wave",run:g.run!});g.showMenu();
  });
  await openGroup(page,"mode");
  await expect(page.locator(".endless-btn")).toContainText("继续无尽");
  await expect(page.locator(".start-btn")).toContainText("开始主线");
  await press(page.locator(".start-btn"));
  await press(page.locator('.switch-panel [data-arg="campaign"]'));
  await expect(page.locator(".wave-title")).toContainText("1-1");
  await press(page.locator(".wave-go"));
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.save.resume(false)?.run.wave,g.save.resume(true)?.run.gold];
  })).toEqual([0,237]);
});

test("普通玩家从模式选择进出武器测试场后主线保持在原断点",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();g.run!.wave=1;g.run!.gold=137;
    g.save.checkpoint({stage:"wave",run:g.run!});g.showMenu();
  });
  await openGroup(page,"mode");
  await press(page.locator('[data-act="range"]'));
  await press(page.locator("#rangeExit"));
  await expect(page.locator(".start-btn")).toContainText("波次 1-2");
  await press(page.locator(".start-btn"));
  await expect(page.locator(".wave-title")).toContainText("1-2");
  expect(await page.evaluate(()=>window.__NS.game.run?.gold)).toBe(137);
});
