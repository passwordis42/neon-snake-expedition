import { test, expect } from "@playwright/test";
import { unlockFromMenu } from "./developer-session";
import { BASE_WEAPON_IDS } from "../src/config/weapons";
import { GRADES } from "../src/gameplay/armament";
import { signature } from "../src/gameplay/signature";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await unlockFromMenu(page);
  await page.goto("/?range=1");
  await expect(page.locator("#rangeWeapon")).toBeVisible();
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
});

test("品质改变实装伤害和射速，独立于变种和专属，切换尾武和终极武器不会带入品质", async ({page,isMobile})=>{
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));
  const grades=page.getByRole("group",{name:"武器品质"});
  const weapon=page.locator("#rangeWeapon"), mod=page.locator("#rangeSpecial");
  await expect(grades).toBeHidden();
  await weapon.selectOption("blaster");
  await expect(grades).toBeInViewport();
  await expect(grades.locator("button")).toHaveText(["普通","优秀","史诗","传奇"]);
  await page.selectOption("#rangeTrait","4");
  await mod.selectOption("2");
  for(const [n,grade] of GRADES.entries()) {
    const btn=grades.locator("button").nth(n);
    if (isMobile) await btn.tap();
    else await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed","true");
    await expect(mod.locator("option")).toHaveCount(n===3?4:3);
    const result=await page.evaluate(()=>{
      const g=window.__NS.game, s=g.run!.segs[1];
      const empty=!g.bullets.length && !g.range!.meter.total;
      g.updateWeapons(1/60);
      return {empty,grade:s.grade,mods:s.mods,damage:g.bullets[0]?.dmg,cd:s.cd};
    });
    expect(result).toMatchObject({empty:true,grade:n,mods:{variant:4,special:2}});
    expect(result.damage).toBeCloseTo(14*grade.damage);
    expect(result.cd).toBeCloseTo(.52/.85/grade.rate);
    await expect(page.locator("#rangeGradeStats")).toContainText((grade.rate*.85/.52).toFixed(2));
  }
  await mod.selectOption("3");
  await page.click("#rangeTailMode");
  await expect(grades).toBeHidden();
  await expect(page.locator("#rangeGradeStats")).toHaveCount(0);
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.some(s=>s.grade))).toBe(false);
  await page.click("#rangeTailMode");
  await expect(grades.locator("[data-grade='3']")).toHaveAttribute("aria-pressed","true");
  await expect(mod).toHaveValue("3");
  await weapon.selectOption("stormgun");
  await expect(grades).toBeHidden();
  await expect(mod).toBeHidden();
  expect(await page.evaluate(()=>window.__NS.game.run!.segs[1].grade)).toBeUndefined();
  await weapon.selectOption("harrier");
  await expect(grades.locator("[data-grade='0']")).toHaveAttribute("aria-pressed","true");
  await expect(mod).toHaveValue("0");
  await expect(page.locator("#rangeGradeStats")).toContainText("装填 1.65 秒");
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
});

test("所有基础武器的三阶专属仅在传奇品质开放，换回史诗保留二阶",async ({page})=>{
  const observed=await page.evaluate(ids=>{
    const weapon=document.querySelector<HTMLSelectElement>("#rangeWeapon")!;
    const mod=document.querySelector<HTMLSelectElement>("#rangeSpecial")!;
    const click=(n:number)=>document.querySelector<HTMLButtonElement>(`#rangeGrades [data-grade="${n}"]`)!.click();
    return ids.map(id=>{
      weapon.value=id;
      weapon.dispatchEvent(new Event("change"));
      click(3);
      mod.value="3";
      mod.dispatchEvent(new Event("change"));
      const s=window.__NS.game.run!.segs[1];
      const equipped=[s.grade,s.mods?.special];
      const desc=document.querySelector("#rangeDesc")!.textContent;
      click(2);
      return {id,equipped,desc,after:[s.grade,s.mods?.special,mod.value,mod.options.length]};
    });
  },[...BASE_WEAPON_IDS]);
  for(const sample of observed) {
    expect(sample.equipped,sample.id).toEqual([3,3]);
    expect(sample.desc,sample.id).toContain(signature(sample.id,3).desc);
    expect(sample.after,sample.id).toEqual([2,2,"2",3]);
  }
});
