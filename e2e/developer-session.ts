import { openGroup } from "./menu-helpers";
import { test, expect, type Page } from "@playwright/test";

declare const process: { env: { NEON_DEV_PASSWORD?: string } };

// 登录走和玩家相同的界面。只在测试进程中读取密码，不将其打包、写入测试代码或持久化到磁盘。
export async function unlockFromMenu(page: Page) {
  const password = process.env.NEON_DEV_PASSWORD;
  test.skip(!password, "需通过 NEON_DEV_PASSWORD 提供开发者密码");
  await page.locator('.menu-panel [data-act="settings"]').click();
  await page.locator('[data-act="setDeveloper"]').click();
  const dialog = page.locator(".developer-dialog");
  await dialog.locator("input").fill(password!);
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-act="setDeveloper"]')).toHaveAttribute("aria-pressed","true");
  await page.locator('[data-act="settingsBack"]').click();
  // 测试场常驻，只有独立远征入口可以作为开发者模式已生效的凭据。
  await openGroup(page, "mode");
  await expect(page.locator(".trial-entry")).toBeVisible();
}
