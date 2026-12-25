import type { Page } from "@playwright/test";

// 已玩过教学的测试账号。首次出击、重练、清档另由 touch-tutorial.spec.ts 走完整流程。
export async function learnedControls({ page, isMobile }: { page: Page; isMobile: boolean }) {
  if (isMobile) await page.addInitScript(() => localStorage.setItem("neonSnakeArmed_dualStick_v2", "1"));
}
