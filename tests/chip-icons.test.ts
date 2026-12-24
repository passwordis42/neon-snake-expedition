import { describe, expect, it } from "vitest";
import { CHIP_IDS } from "../src/config/chips";
import { inspectChipHtml } from "../src/gameplay/r10";
import { CHIP_HINT, CHIP_ICONS, chipIcon } from "../src/ui/chipIcons";
import { svgIcon } from "../src/ui/icons";

describe("核心与芯片图标", () => {
  it("每枚芯片的形状和功能提示都可区分，不依靠换色", () => {
    const shapes = CHIP_IDS.map(id => CHIP_ICONS[id].replace(/fill="[^"]*"/g, ""));
    expect(new Set(shapes).size).toBe(CHIP_IDS.length);
    expect(new Set(Object.values(CHIP_HINT)).size).toBe(CHIP_IDS.length);
    for (const id of CHIP_IDS) {
      expect(chipIcon(id, 22)).toContain('width="22" height="22"');
      expect(inspectChipHtml(id)).toContain(chipIcon(id, 48));
    }
    expect(svgIcon("core-head", 32)).toContain('width="32" height="32"');
  });
});
