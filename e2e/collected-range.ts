import type { Page } from "@playwright/test";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { defaultSave, SAVE_KEY_V3 } from "../src/save/migrate";
import { TAIL_IDS } from "../src/gameplay/tail";

// 独立浏览器上下文，按正常玩家图鉴记录开放测试场，不需要开发者会话。
export async function collectedRange(page: Page) {
  const save = defaultSave();
  save.unlockedWeapons = [...BASE_WEAPON_IDS];
  save.tailResearch = [...TAIL_IDS];
  for (const { to } of EVOS) save.evos[to] = true;
  await page.addInitScript(([key, raw]) => localStorage.setItem(key, raw), [SAVE_KEY_V3, JSON.stringify(save)]);
  await page.goto("/?range=1");
}
