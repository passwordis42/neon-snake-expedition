import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global { interface Window { __NS:{game:Game;skipToShop():void} } }

for (const fallback of [false,true]) {
  test("结算页修复规则可以反复打开并返回原战报 · "+(fallback?"内置浏览器兼容层":"原生弹窗"),async({page,isMobile})=>{
    await page.addInitScript(()=>localStorage.setItem("neonSnakeArmed_dualStick_v2","1"));
    await page.goto("/");
    await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
    const souls=await page.evaluate(fallback=>{
      if(fallback) Object.defineProperty(HTMLDialogElement.prototype,"showModal",{value:undefined,configurable:true});
      const g=window.__NS.game;
      g.app.ticker.stop(); g.startRun(); g.startWave();
      if (!fallback) g.save.data.meta.fastReset=3;
      g.run!.kills=120;
      g.runEnd(fallback);
      return g.save.data.souls;
    },fallback);
    const panel=page.locator(".settle-panel");
    const original=await panel.innerText();
    const trigger=panel.locator('[data-act="repairRule"]');
    const dialog=page.getByRole("dialog",{name:"修复规则"});
    if (isMobile) await trigger.tap(); else await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(fallback?"6 秒":"5.55 秒");
    await expect(dialog).toContainText("30%");
    await expect(dialog).toContainText("35%");
    await dialog.locator(".repair-body").evaluate(el=>el.scrollTop=el.scrollHeight);
    await expect(dialog.getByText("首领维修台")).toBeInViewport();
    const back=dialog.getByRole("button",{name:"返回战报"});
    await expect(back).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    if (isMobile) await back.tap(); else await back.click();
    await expect(page.locator(".repair-rules, .dialog-veil")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await panel.innerText()).toBe(original);
    expect(await page.evaluate(()=>window.__NS.game.save.data.souls)).toBe(souls);
  });
}
