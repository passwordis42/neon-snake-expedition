import { test, expect, type Page } from "@playwright/test";
import { pages } from "../src/config/lineNine";
import { openGroup } from "./menu-helpers";

async function expectIllustration(page: Page, id: string) {
  const art = page.locator(".la-prose img");
  await expect(art, id).toBeVisible();
  if (id.startsWith("story")) {
    await expect(art).toHaveAttribute("src", new RegExp(`assets/line-nine/${id}\\.webp(?:[?#]|$)`));
  }
  await expect.poll(() => art.evaluate((img: HTMLImageElement) =>
    img.complete && img.naturalWidth > 0), { message: id }).toBe(true);
}

test("首页直接读九号线序章，锁定章节不展示或请求插画", async ({page}) => {
  const requests: string[] = [];
  page.on("request", req => requests.push(new URL(req.url()).pathname));
  await page.goto("/");
  const intro = page.locator('.menu-panel [data-act="storyIntro"]');
  await expect(intro).toBeInViewport({ratio: 0.99});
  await expect(intro).toHaveText(/九号线/, {useInnerText:true});
  await intro.click();
  await expect(page.locator(".la-prose")).toContainText("深渊之眼");
  await expectIllustration(page, "story1");
  const article = page.locator(".la-prose");
  await article.locator(".la-illustration").click();
  await expect(page.getByRole("button", {name:"收起插画"})).toBeVisible();
  const pos = await article.evaluate(el => el.scrollTop);
  await page.getByRole("button", {name:"收起插画"}).click();
  await expect(page.locator(".la-zoom")).toHaveCount(0);
  expect(await article.evaluate(el => el.scrollTop)).toBe(pos);
  await page.getByRole("button", {name: "回目录"}).click();
  await page.locator('.la-index [data-file="1"]').click();
  await expect(page.locator(".la-prose")).toContainText("首次开始主线远征");
  await expect(page.locator(".la-prose img")).toHaveCount(0);
  await page.locator(".la-close").click();
  await expect(page.locator(".line-archive")).toHaveCount(0);
  expect(requests.filter(path => path.endsWith("/assets/line-nine/story2.webp"))).toEqual([]);
});

test("已解锁档案逐篇加载插画，手机每类抽查一篇", async ({page, isMobile}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(ids => {
    const game = window.__NS.game;
    game.app.ticker.stop();
    game.save.data.archive = { seen: [...ids], unlocked: ids, read: [], wave: 25 };
    game.showMenu();
  }, pages.map(p => p.id));
  await openGroup(page, "record");
  await page.locator('[data-act="archive"]').click();
  for (const shelf of ["story", "enemy", "boss", "person"]) {
    const files = pages.filter(p => p.shelf === shelf);
    await page.locator(`[data-shelf="${shelf}"]`).click();
    await expect(page.locator(".la-index [data-file]")).toHaveCount(files.length);
    for (const [i, file] of files.entries()) {
      if (isMobile && i !== files.length - 1) continue;
      await page.locator(`.la-index [data-file="${i}"]`).click();
      await expect(page.locator("#la-title")).toHaveText(file.title);
      await expectIllustration(page, file.id);
      await page.getByRole("button", { name: "回目录" }).click();
    }
  }
});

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

test("首页故事入口与协议、出击按钮不重叠",async ({page, isMobile})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const sizes = isMobile ? [[320,568],[568,320]] : [[1440,810],[1280,552],[1280,720],[1920,1080]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({width, height});
    const menu = page.locator(".menu-panel");
    await expect.poll(()=>menu.evaluate(el=>{
      const read=el.querySelector(".story-intro")!.getBoundingClientRect();
      const logo=el.querySelector("h1")!.getBoundingClientRect();
      const actions=el.querySelector(".menu-actions")!.getBoundingClientRect();
      const blocked=[...el.querySelectorAll("button")].filter(button=>{
        const rect=button.getBoundingClientRect();
        if (!rect.height || !rect.width) return false;
        const hit=document.elementFromPoint(rect.x + rect.width/2,rect.y + rect.height/2);
        return !button.contains(hit);
      });
      return [read.top >= logo.bottom,read.bottom <= actions.top + 1,el.scrollHeight-el.clientHeight,...blocked.map(b=>b.dataset.act)];
    }), {message:width+"×"+height}).toEqual([true,true,0]);
  }
});
