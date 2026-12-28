import { expect, test } from "vitest";
import { defaultSave } from "../src/save/migrate";
import { loadoutSummary } from "../src/ui/launchBay";

test("机库按预览机体和已研发武器展示新局装备，续局时标明适用范围", () => {
  const data = defaultSave();
  const fresh = loadoutSummary(data, "frost", false);
  expect(fresh).toContain("脉冲枪");
  expect(fresh).not.toContain("冰霜射线");
  expect(fresh).toContain("未解锁");
  data.unlockedWeapons.push("frost");
  data.stats.bestWave = 5;
  data.tailResearch.push("saber");
  data.equippedTail = "saber";
  data.meta.bag = 1;
  data.meta.sockets = 2;
  data.chipLoadout = ["cryo_core"];
  const preview = loadoutSummary(data, "frost", true);
  for (const text of ["新局", "冰霜射线", "流光长刀", "1 / 3"]) expect(preview).toContain(text);
  expect(data.char).toBe("neon");
});
