import { expect, test, type Page } from "@playwright/test";

type MenuGroup = "lab" | "mode" | "record" | "skills";
const sheet = "dialog.bay-sheet[open]";

// 桌面直接显示入口。手机操作分组开关、关闭按钮，避免绕过遮挡或点击失效。
export async function openGroup(page: Page, group: MenuGroup) {
  if (!test.info().project.use.isMobile) return;
  const target = page.locator(`${sheet}[data-group="${group}"]`);
  if (await target.isVisible()) return;
  await closeGroup(page);
  await page.locator(`.menu-panel .bay-toggle[data-group="${group}"]`).tap();
  await expect(target).toBeVisible();
}

export async function closeGroup(page: Page) {
  const current = page.locator(sheet);
  if (!await current.isVisible()) return;
  await current.locator(".bay-close").tap();
  await expect(current).toHaveCount(0);
}
