import { describe, expect, it } from "vitest";
import type { ScreenBox } from "../src/gameplay/camera";
import { hintSlots, placeHint, snakeCost, type HintKind, type HintSlot, type KeepOut } from "../src/gameplay/hintPlace";

const box = (left: number, top: number, right: number, bottom: number): ScreenBox => ({ left, top, right, bottom });
const hit = (a: ScreenBox, b: ScreenBox) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const shield = (x: number, y: number, r = 100): KeepOut => ({ x, y, r, weight: 1000 });

const PORT = {
  w: 390,
  h: 844,
  buttonsLeft: 186,
  // 状态栏、展开的小地图、蛇节条、摇杆和按钮
  chrome: [box(8, 8, 136, 102), box(141, 8, 249, 123), box(298, 8, 382, 191), box(109, 643, 281, 688), box(16, 724, 120, 828), box(186, 706, 374, 828)],
};
const LAND = {
  w: 844,
  h: 390,
  buttonsLeft: 634,
  chrome: [box(8, 8, 236, 53), box(332, 6, 512, 89), box(684, 8, 836, 117), box(336, 339, 508, 384), box(12, 270, 120, 378), box(702, 162, 760, 220), box(634, 236, 692, 294), box(696, 304, 828, 362)],
};
const COMPACT = {
  w: 667,
  h: 375,
  buttonsLeft: 557,
  // 展开小地图的紧凑横屏，左右下角各有一个摇杆。
  chrome: [box(8, 8, 214, 59), box(253, 6, 414, 83), box(546, 8, 659, 117), box(244, 324, 423, 369), box(10, 248, 123, 361), box(557, 261, 657, 361)],
};
type View = typeof PORT;
const size = (chars: number) => (maxW: number) => {
  const line = Math.floor((maxW - 28) / 12);
  return { w: Math.min(maxW, chars * 12 + 28), h: Math.ceil(chars / line) * 16 + 14 };
};
function lay(v: View, keep: KeepOut[], now: Partial<Record<HintKind, HintSlot["id"]>> = {}) {
  const guide = placeHint(hintSlots("guide", v.w, v.h, v.buttonsLeft), size(28), v.h, v.chrome, [], keep, now.guide ?? null)!;
  const toast = placeHint(hintSlots("toast", v.w, v.h, v.buttonsLeft), size(27), v.h, v.chrome, [guide.box], keep, now.toast ?? null)!;
  return { guide, toast };
}

describe("触屏提示落位", () => {
  it("蛇在屏幕中间时，操作提示停在蛇节条上方", () => {
    const { guide } = lay(PORT, [shield(195, 422, 18)]);
    expect(guide.slot.id).toBe("bottom");
    expect(guide.box.bottom).toBe(643 - 12);
    expect(lay(LAND, [shield(422, 195, 18)]).guide.slot.id).toBe("bottom");
  });

  it("蛇在底边或四角盘踞时，两条提示都让开护盾，互不重叠，也不压控件", () => {
    const spots: [View, number, number][] = [
      ...[117, 195, 273].flatMap((x) => [117, 422, 526].map((y): [View, number, number] => [PORT, x, y])),
      ...[237, 422, 517].flatMap((x) => [117, 195, 222].map((y): [View, number, number] => [LAND, x, y])),
    ];
    for (const [v, x, y] of spots) {
      const keep = [shield(x, y)];
      const { guide, toast } = lay(v, keep);
      for (const b of [guide.box, toast.box]) {
        expect(snakeCost(b, keep), `${v.w} ${x},${y}`).toBe(0);
        for (const c of v.chrome) expect(hit(b, c), `${v.w} ${x},${y}`).toBe(false);
      }
      expect(hit(guide.box, toast.box)).toBe(false);
    }
  });

  it("紧凑横屏盘踞时，双摇杆与两条提示都能让开护盾", () => {
    for (const x of [240, COMPACT.w / 2, 427]) {
      for (const y of [117, 134, 207]) {
        const keep = [shield(x, y)];
        const { guide, toast } = lay(COMPACT, keep);
        for (const b of [guide.box, toast.box]) {
          // 小屏允许提示贴近护盾，但不能遮住护盾。
          expect(snakeCost(b, keep), `${x},${y}`).toBeLessThan(keep[0].weight);
          for (const c of COMPACT.chrome) expect(hit(b, c)).toBe(false);
        }
        expect(hit(guide.box, toast.box)).toBe(false);
      }
    }
  });

  it("挪开后不来回跳：原位置没被压住就留在原处", () => {
    expect(lay(PORT, [shield(195, 526)]).guide.slot.id).toBe("top");
    expect(lay(PORT, [shield(195, 422, 18)], { guide: "top" }).guide.slot.id).toBe("top");
    const body: KeepOut[] = [{ x: 195, y: 230, r: 18, weight: 1 }, { x: 195, y: 600, r: 18, weight: 1 }];
    expect(lay(PORT, body, { guide: "top" }).guide.slot.id).toBe("top");
    expect(lay(PORT, body, { guide: "bottom" }).guide.slot.id).toBe("bottom");
  });

  it("没有完全空着的位置时，挪去只是贴近的地方，不留在原处压着护盾", () => {
    const tall = { ...LAND, chrome: [box(8, 8, 236, 74), ...LAND.chrome.slice(1)] };
    const keep = [shield(355, 200)];
    const { guide } = lay(tall, keep, { guide: "bottom" });
    expect(guide.slot.id).toBe("left");
    expect(Math.hypot(355 - guide.box.right, 200 - guide.box.bottom)).toBeGreaterThan(100);
  });

  it("两处都压到蛇时，宁可压蛇身也不压蛇头", () => {
    const body = Array.from({ length: 20 }, (_, i): KeepOut => ({ x: 195, y: 560 - i * 24, r: 16, weight: 1 }));
    expect(lay(PORT, [shield(195, 590, 18), ...body]).guide.slot.id).toBe("top");
  });
});
