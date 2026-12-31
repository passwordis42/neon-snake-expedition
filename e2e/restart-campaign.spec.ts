import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { openGroup } from "./menu-helpers";
import { learnedControls } from "./learned-controls";

declare global { interface Window { __NS:{game:Game;skipToShop():void} } }

async function press(target:Locator) {
  if (test.info().project.use.isMobile) await target.tap();
  else await target.click();
}

const snapshots=(page:Page)=>page.evaluate(()=>[
  localStorage.getItem("neonSnakeExpedition_v1"),
  localStorage.getItem("neonSnakeEndless_v1"),
  localStorage.getItem("neonSnakeArmed_v3"),
]);

test.beforeEach(async ({page,isMobile})=>{
  await learnedControls({page,isMobile});
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await expect(page.locator(".restart-btn")).toHaveCount(0);
  await page.evaluate(()=>{
    const g=window.__NS.game,d=g.save.data;
    g.app.ticker.stop();
    d.chars.ember=true; d.souls=777; d.weaponPoints=5; d.meta.luck=2;
    d.chipVault.blast_core=2; d.chipsOwned.blast_core=true;
    g.startRun();
    const r=g.run!;
    Object.assign(r,{wave:6,gold:147,kills:201,level:7});
    g.save.checkpoint({stage:"wave",run:r});
    g.save.checkpoint({stage:"wave",run:{...r,endless:true,wave:23}});
    g.showMenu();
  });
});

test("从机库取消或按 Esc 后原局可续，快捷键不穿透确认框",async({page})=>{
  const restart=page.locator(".restart-btn"),dialog=page.locator(".restart-dialog");
  const before=await snapshots(page);
  await expect(restart).toBeInViewport();
  await press(restart);
  await expect(dialog).toContainText("波次 2-2");
  await page.keyboard.press("1");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(restart).toBeFocused();
  await press(restart);
  await press(dialog.locator("button.alt"));
  await expect(dialog).toHaveCount(0);
  expect(await snapshots(page)).toEqual(before);
  await press(page.locator(".start-btn"));
  await expect(page.locator(".wave-title")).toContainText("2-2");
  expect(await page.evaluate(()=>window.__NS.game.run!.gold)).toBe(147);
});

test("模式选择重开使用新机体，保留局外养成和无尽，开战后只存新局",async({page})=>{
  await press(page.locator('.snake-card[data-arg="ember"]'));
  await openGroup(page,"mode");
  const [old,endless,profile]=await snapshots(page);
  expect(endless).toBeTruthy();
  await press(page.locator(".restart-btn"));
  const info=page.locator("#restart-info");
  await expect(info).toContainText("霓虹零号机");
  await expect(info).toContainText("熔核霸王");
  await press(page.locator(".restart-confirm"));
  await expect(page.locator(".wave-title")).toContainText("1-1");
  await expect(page.locator(".switch-panel")).toHaveCount(0);
  const [current,other,updated]=await snapshots(page);
  expect(current).toBeNull();
  expect(other).toBe(endless);
  const expected=JSON.parse(profile!);
  expected.stats.runs++;
  expect(JSON.parse(updated!)).toEqual(expected);
  const fresh=await page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return {id:r.runId,pilot:r.char,wave:r.wave,gold:r.gold,kills:r.kills};
  });
  expect(fresh).toMatchObject({id:JSON.parse(old!).run.runId+1,pilot:"ember",wave:0,kills:0});
  expect(fresh.gold).not.toBe(147);
  await press(page.locator(".wave-go"));
  await expect.poll(async()=>page.evaluate(()=>window.__NS.game.save.resume(false)?.run.runId)).toBe(fresh.id);
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady);
  await expect(page.locator(".start-btn")).toContainText("波次 1-1");
  expect(await page.evaluate(()=>{
    const s=window.__NS.game.save,d=s.data;
    return [s.resume(false)?.run.char,s.resume(true)?.run.wave,d.souls,d.meta.luck,d.weaponPoints,d.chipVault.blast_core];
  })).toEqual(["ember",23,777,2,5,2]);
});

test("内置浏览器难度页重开后退回机库，不会恢复旧局或清掉无尽",async({page})=>{
  await page.evaluate(()=>Object.defineProperty(HTMLDialogElement.prototype,"showModal",{value:undefined,configurable:true}));
  await openGroup(page,"mode");
  await press(page.locator(".heat-capsule"));
  await press(page.locator(".heat-modal .restart-btn"));
  await press(page.locator(".restart-dialog.inline-modal .restart-confirm"));
  await press(page.locator(".wave-back"));
  await expect(page.locator(".start-btn")).toContainText("开始主线");
  await expect(page.locator(".restart-btn,.dialog-veil,#overlay[inert]")).toHaveCount(0);
  expect(await page.evaluate(()=>{
    const s=window.__NS.game.save;
    return [s.resume(false),s.resume(true)?.run.wave,s.data.stats.runs,s.data.souls];
  })).toEqual([null,23,1,777]);
});

test("未解锁机体不能重开，确认期间进度变化也不能覆盖新断点",async({page})=>{
  await press(page.locator('.snake-card[data-arg="frost"]'));
  await expect(page.locator(".restart-btn")).toBeDisabled();
  await press(page.locator('.snake-card[data-arg="neon"]'));
  await press(page.locator(".restart-btn"));
  await page.evaluate(()=>{
    const s=window.__NS.game.save,point=s.resume(false)!;
    point.run.gold+=30;
    s.checkpoint(point);
  });
  const before=await snapshots(page);
  await press(page.locator(".restart-confirm"));
  await expect(page.locator(".restart-dialog [role=alert]")).toContainText("进度已变化");
  await press(page.locator(".restart-dialog button.alt"));
  expect(await snapshots(page)).toEqual(before);
  await expect(page.locator(".menu-panel")).toBeVisible();
});
