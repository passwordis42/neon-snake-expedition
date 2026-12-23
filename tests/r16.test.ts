import { describe, expect, it } from "vitest";
import { HEAD_MARK } from "../src/config/r15";
import { guideCopy } from "../src/gameplay/r7";
import {
  darkOutlineAlpha,
  darkOutlineRadii,
  headMarkPoints,
  settleWeaponRows,
  shopRerollButtonParts,
  shopRerollQuote,
} from "../src/gameplay/r15";
import { protocolOf } from "../src/gameplay/r12";

describe("R16 画面与界面可读性", () => {
  it("蛇头方向标三点都在前进方向外圈，不落入蛇头中心", () => {
    const mark = headMarkPoints(100, 80, 0);
    for (const p of [mark.tip, mark.left, mark.right]) {
      expect(p.x).toBeGreaterThan(100 + 28);
    }
    expect(mark.tip.x).toBeCloseTo(100 + HEAD_MARK.tip, 5);
    expect(mark.left.x).toBeCloseTo(100 + HEAD_MARK.base, 5);
    expect(Math.abs(mark.left.y - 80)).toBeCloseTo(HEAD_MARK.half, 5);
    expect(Math.abs(mark.right.y - 80)).toBeCloseTo(HEAD_MARK.half, 5);
  });

  it("暗色敌人描边透明度落在可辨识区间，长条敌人用扁椭圆", () => {
    expect(darkOutlineAlpha()).toBeGreaterThanOrEqual(0.45);
    expect(darkOutlineAlpha()).toBeLessThanOrEqual(0.55);
    const worm = darkOutlineRadii("worm", 47, 18);
    expect(worm.ry).toBeLessThan(worm.rx * 0.5);
    const sniper = darkOutlineRadii("sniperE", 39, 15);
    expect(sniper.ry).toBeLessThan(sniper.rx * 0.55);
    const tank = darkOutlineRadii("tank", 63, 24);
    expect(tank.rx).toBeCloseTo(tank.ry, 5);
  });

  it("补给站刷新按钮只带一次价格", () => {
    const quote = shopRerollQuote({ heat: 0, paidCount: 0, free: 0, protocol: protocolOf("standard") });
    const parts = shopRerollButtonParts(quote);
    expect(parts.text).toBe("刷新商店");
    expect(parts.showGold).toBe(true);
    expect(parts.cost).toBe(quote.cost);
    expect(`${parts.text} ${parts.cost}`.includes(`${quote.cost} ${quote.cost}`)).toBe(false);
  });

  it("微引导按设备给出冲刺撞击的操作说明", () => {
    expect(guideCopy(false)).toContain("按住空格冲刺撞开敌人");
    expect(guideCopy(true)).toContain("按住冲刺撞开敌人");
  });

  it("结算战报去掉 Top 3 已列出的武器", () => {
    const rows = settleWeaponRows(
      [
        { id: "blaster", dmg: 40 },
        { id: "frost", dmg: 20 },
        { id: "tesla", dmg: 10 },
        { id: "shotgun", dmg: 5 },
      ],
      ["blaster", "frost", "tesla"],
    );
    expect(rows.map((r) => r.id)).toEqual(["shotgun"]);
  });
});
