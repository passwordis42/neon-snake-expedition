import { expect, it } from "vitest";
import { WEAPONS, weaponCooldown, weaponDps } from "../src/config/weapons";
import { addChill, blizzard, chillSpeed, controlImmune, tickChill, type ChillState } from "../src/gameplay/chill";
import { fieldSpeed } from "../src/gameplay/support";
import { superTraits } from "../src/gameplay/superTraits";
import { areaSize } from "../src/gameplay/weaponArea";

it("终极武器详情与战斗基础参数一致", () => {
  expect(weaponCooldown("dragon", 1)).toBeCloseTo(2 * .68 / .85);
  expect(WEAPONS.dragon.dmg).toBeCloseTo(76 * 1.8);
  expect(weaponDps("valkyrie")).toBeCloseTo(215 * 3.65 / (.72 / .85));
  expect(areaSize("valkyrie", 1)).toBe("128");
  expect(areaSize("cluster", 1)).toBe("143");
  expect(areaSize("cluster", 1.5)).toBe("214.5");
  expect(superTraits("stormgun").find(t => t.id === "storm_burst")?.desc).toContain("15%");
  expect(superTraits("zero").find(t => t.id === "zero_guard")?.desc).toContain("180°");
});

it.each([false, true])("绝对零度参与的混合冻结结束后才开始免控，大招和力场不能绕过（首领 %s）", boss => {
  const e: ChillState & { x:number; y:number; boss:boolean } = { x: 0, y: 0, boss, freezeT: 0 };
  addChill(e, 2, 1.5, true);
  expect(addChill(e, 2, 1.5)).toBe(true);
  expect(e.freezeT).toBeCloseTo(boss ? .45 : 1.5);
  expect(chillSpeed(e)).toBe(boss ? .8 : 0);
  expect(controlImmune(e)).toBe(false);
  expect(addChill(e, 2, 5, true)).toBe(false);
  tickChill(e, e.freezeT + .15);
  expect(controlImmune(e)).toBe(true);
  expect(e.thawT).toBeCloseTo(2.85);
  for (let frame = 0; frame < 170; frame++) {
    blizzard(e);
    addChill(e, 2, 1.5, true);
    tickChill(e, 1/60);
  }
  expect(e.freezeT).toBe(0);
  expect(e.chill).toBe(0);
  expect(e.blizzard).toBeUndefined();
  expect(fieldSpeed({ x:0, y:0 }, e)).toBe(1);
  tickChill(e, 1/60);
  expect(controlImmune(e)).toBe(false);
  addChill(e, 2, .7);
  expect(e.chill).toBe(2);
  addChill(e, 2, .7);
  tickChill(e, e.freezeT);
  expect(e.thawT).toBeCloseTo(.55);
});

it("未冻结时寒霜散尽，不会把绝对零度的免控错误继承给下一轮普通冻结", () => {
  const e: ChillState = { freezeT: 0 };
  addChill(e, 2, 1.5, true);
  tickChill(e, 3.1);
  addChill(e, 2, .6);
  addChill(e, 2, .6);
  tickChill(e, .6);
  expect(controlImmune(e)).toBe(false);
  expect(e.thawT).toBeCloseTo(.55);
});
