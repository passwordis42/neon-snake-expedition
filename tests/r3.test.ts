import { describe, expect, it } from "vitest";
import { ENEMY, enemyPool } from "../src/config/enemies";
import { BOSS_P2, ELITE, SKILLS, eliteChance, pickEliteAffix } from "../src/config/r3";
import { applyEliteShield, isFrontHit, medicAnchor, shielderDamageMul } from "../src/gameplay/r3";
import { coilPreview, detectCoil } from "../src/gameplay/coil";
import { COIL } from "../src/config/movement";
import { consumeBuffer } from "../src/gameplay/r3";

describe("R3 战术敌兵与精英", () => {
  it("举盾卫与维修无人机按策划数值落地，并在第 5 波进入池", () => {
    expect(ENEMY.shielder).toMatchObject({ hp: 110, spd: 68, dmg: 14, r: 20, xp: 4, gold: 0.7 });
    expect(ENEMY.medicDrone).toMatchObject({ hp: 38, spd: 96, dmg: 6, r: 14, xp: 4, gold: 0.65 });
    expect(enemyPool(3).some(([t]) => t === "shielder")).toBe(false);
    expect(enemyPool(4).some(([t]) => t === "shielder")).toBe(true);
    expect(enemyPool(4).some(([t]) => t === "medicDrone")).toBe(true);
  });

  it("正面 120 度盾减伤，盘绕与爆炸无视盾", () => {
    expect(isFrontHit(0, 10, 0, 0, 0)).toBe(true);
    expect(isFrontHit(0, -10, 0, 0, 0)).toBe(false);
    expect(shielderDamageMul(0, 12, 0, 0, 0)).toBe(0.25);
    expect(shielderDamageMul(0, -12, 0, 0, 0)).toBe(1);
    expect(shielderDamageMul(0, 12, 0, 0, 0, { coil: true })).toBe(1);
    expect(shielderDamageMul(0, 12, 0, 0, 0, { explosive: true })).toBe(1);
  });

  it("维修无人机保持 180-260 距离", () => {
    const near = medicAnchor(0, 0, 40, 0, 180, 260);
    expect(Math.hypot(near.x, near.y)).toBeCloseTo(180, 5);
    const far = medicAnchor(0, 0, 400, 0, 180, 260);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(260, 5);
  });

  it("精英率从第 3 波开始，第 1 章封顶 28%，第 2 章起封顶 36%", () => {
    expect(eliteChance(0)).toBe(0);
    expect(eliteChance(1)).toBe(0);
    expect(eliteChance(2)).toBeCloseTo(0.08 + 0.015 * 3, 5);
    expect(eliteChance(4)).toBeCloseTo(0.155, 5);
    expect(eliteChance(5)).toBeCloseTo(0.21, 5);
    expect(eliteChance(19)).toBe(ELITE.capFromCh2);
    expect(["elite_frenzy", "elite_split", "elite_shield", "elite_gravity"]).toContain(pickEliteAffix(() => 0.1));
  });

  it("能量护盾可被火焰额外削减", () => {
    const plain = applyEliteShield(40, 20, false);
    expect(plain.shield).toBe(20);
    const fire = applyEliteShield(40, 20, true);
    expect(fire.shield).toBeCloseTo(40 - 27, 5);
  });
});

describe("R3 Boss 二阶段与战术技", () => {
  it("半血阈值与战术技冷却符合规范", () => {
    expect(BOSS_P2.hpRatio).toBe(0.5);
    expect(BOSS_P2.hitstop).toBe(0.055);
    expect(SKILLS.overclockCd).toBe(18);
    expect(SKILLS.pulseCd).toBe(22);
    expect(SKILLS.buffer).toBe(0.1);
  });

  it("100ms 输入缓冲在窗口内有效", () => {
    expect(consumeBuffer(1, 1.08)).toBe(true);
    expect(consumeBuffer(1, 1.12)).toBe(false);
  });
});

describe("R3 盘绕预判", () => {
  it("交点 75px 内给出预闭合点，58px 内可闭合", () => {
    const body = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { x: Math.cos(a) * 120, y: Math.sin(a) * 120 };
    });
    body.push({ x: body[0].x + 70, y: body[0].y });
    expect(coilPreview(body)?.dist).toBeLessThanOrEqual(COIL.previewDist);
    body[body.length - 1] = { ...body[0] };
    expect(detectCoil(body)).not.toBeNull();
  });
});
