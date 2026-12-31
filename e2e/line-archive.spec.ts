import { test, expect } from "@playwright/test";
import { openGroup } from "./menu-helpers";

test("九号线档案 · 机库、锁定、阅读与刷新", async ({page})=>{
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/");
  await openGroup(page,"record");
  await page.locator('[data-act="archive"]').click();
  await expect(page.locator('[data-shelf="story"]')).toContainText("1/12");
  await page.locator('.la-index [data-file="1"]').click();
  await expect(page.locator(".la-prose")).toContainText("首次开始主线远征");
  await page.locator('.la-pager [data-file="-1"]').click();
  await page.locator('.la-index [data-file="0"]').click();
  await expect(page.locator(".la-prose")).toContainText("四百二十万");
  await page.locator(".la-close").click();
  await expect(page.locator(".line-archive")).toHaveCount(0);
  await page.reload();
  await openGroup(page,"record");
  await page.locator('[data-act="archive"]').click();
  await expect(page.locator('.la-index [data-file="0"]')).toContainText("已读");
  expect(errors).toEqual([]);
});

test("正式出击、初遇、击破与首领清场时间分开，关播报仍能收集",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.settings.battleText=false;
    g.startRun();
    const before=g.save.data.archive!.unlocked.length;
    g.startWave();
    const a=g.save.data.archive!;
    const e=g.spawnEnemy("grunt")!;
    const contact=a.seen.includes("enemy:grunt")&&!a.unlocked.includes("enemy:grunt");
    g.killEnemy(e);
    g.run!.wave=4;
    g.startWave();
    const early=a.seen.includes("boss:0")&&!a.unlocked.includes("boss:0");
    g.enemies=[];
    g.phase="cleanup";
    g.endWave(true);
    return {before,contact,early,unlocked:a.unlocked};
  });
  expect(result).toMatchObject({before:1,contact:true,early:true});
  expect(result.unlocked).toEqual(expect.arrayContaining(["enemy:grunt","person:neon","story2","story5","boss:0"]));
  await expect(page.locator(".wave-reward .dispatch,.line-gain")).toHaveCount(0);
  await page.reload();
  await openGroup(page,"record");
  await page.locator('[data-act="archive"]').click();
  await page.locator('[data-shelf="boss"]').click();
  await page.locator('.la-index [data-file="0"]').click();
  await expect(page.locator(".la-prose")).toContainText("巨像甲虫");
  await expect(page.locator(".la-prose")).not.toContainText("启动成功");
});

test("九号线 · 清场、补给、胜利与无尽的剧情交接",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const record = await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    const r=g.run!;
    const lines:string[]=[];
    for(let wave=1; wave<=25; wave++){
      r.wave=wave-1;
      g.startWave();
      g.skipBossCutin();
      g.enemies=[];
      g.phase="cleanup";
      g.endWave(wave%5===0);
      lines.push(document.querySelector(".wave-reward .dispatch")?.textContent || "");
      if(wave===20){
        g.showVictory();
        lines.push(document.querySelector(".line-win .dispatch")?.textContent || "");
      }else{
        g.state="play";
        g.showShop();
        lines.push(document.querySelector(".shop-body .dispatch")?.textContent || "");
      }
      delete r.reward;
    }
    return {lines,ids:g.save.data.archive!.unlocked};
  });
  expect(record.lines[0]).toContain("水厂");
  expect(record.lines[1]).toContain("广播");
  expect(record.lines[33]).toContain("测试架");
  expect(record.lines[34]).toContain("黄灯");
  expect(record.lines[37]).toContain("醒来");
  expect(record.lines[39]).toContain("头班车");
  expect(record.lines[48]).toContain("八号线");
  expect(record.ids).toEqual(expect.arrayContaining(["story11","story12","boss:4"]));
});
