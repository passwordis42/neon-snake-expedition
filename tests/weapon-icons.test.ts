import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { segIcon, weaponIcon } from "../src/ui/icons";
import { weaponGlyph } from "../src/ui/weaponArt";

describe("武器图标", () => {
  it("每种武器拥有独立轮廓，升级卡、图鉴与战斗槽位使用同一套路径", () => {
    const ids = [...BASE_WEAPON_IDS, ...EVOS.map((e) => e.to)];
    const forms = new Set<string>();
    for (const id of ids) {
      const svg = weaponIcon(id, 18);
      const body = weaponGlyph(id).slice(weaponGlyph(id).indexOf("<path"));
      expect(svg).toContain(body);
      expect(svg).toContain('width="18" height="18"');
      expect(segIcon(BASE_WEAPON_IDS.includes(id) ? "weapon" : "ultimate", id, 18)).toBe(svg);
      forms.add(body.replace(/fill="#[a-f0-9]+"/gi, ""));
    }
    expect(forms.size).toBe(ids.length);
  });
});
