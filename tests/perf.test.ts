import { describe, expect, it } from "vitest";
import { assetPlan } from "../src/assets/LayeredSpriteRegistry";
import { WEATHER } from "../src/config/r12";
import { sameShape, tokenize } from "../src/engine/htmlPatch";
import { GOVERNOR, QUALITY_LEVELS, QUALITY_PROFILES, QualityGovernor } from "../src/engine/quality";
import { WeatherPool } from "../src/gameplay/r12";
import { parseSettings } from "../src/gameplay/settings";

/** 连续喂若干个统计窗口，返回经历过的档位 */
function feed(g: QualityGovernor, ms: number, windows: number): string[] {
  const seen: string[] = [];
  const frames = Math.ceil(GOVERNOR.windowMs / ms) * windows;
  for (let i = 0; i < frames; i++) if (g.sample(ms)) seen.push(g.level);
  return seen;
}

describe("自动画质", () => {
  it("帧时间正常时不动，偶发尖峰和切后台不算慢", () => {
    const g = new QualityGovernor();
    expect(feed(g, 16.7, 10)).toEqual([]);
    for (let i = 0; i < 600; i++) g.sample(i % 90 === 0 ? 80 : 16.7);
    for (let i = 0; i < 50; i++) g.sample(900);
    expect(g.level).toBe("high");
  });

  it("持续偏慢时逐档下调，变快后停在有效的档位", () => {
    const g = new QualityGovernor();
    expect(feed(g, 30, 3)).toEqual(["medium"]);
    expect(feed(g, 19, 40)).toEqual([]);
    expect(g.level).toBe("medium");
  });

  it("降到最低也没变快，说明瓶颈不在特效，恢复原画质并停止调整", () => {
    const g = new QualityGovernor();
    expect(feed(g, 33.3, 30)).toEqual(["medium", "low", "high"]);
    expect(feed(g, 33.3, 30)).toEqual([]);
  });

  it("升回去又变慢时不再反复横跳", () => {
    const g = new QualityGovernor("medium");
    expect(feed(g, 16.7, GOVERNOR.fastWindows + 1)).toEqual(["high"]);
    expect(feed(g, 28, 4)).toEqual(["medium"]);
    expect(feed(g, 16.7, GOVERNOR.fastWindows * 4)).toEqual([]);
  });

  it("档位越低开销越小，低档仍保留粒子", () => {
    const list = QUALITY_LEVELS.map((l) => QUALITY_PROFILES[l]);
    for (let i = 1; i < list.length; i++) {
      expect(list[i].maxRes * list[i].resScale).toBeLessThan(list[i - 1].maxRes * list[i - 1].resScale);
      expect(list[i].density).toBeLessThan(list[i - 1].density);
    }
    expect(list.at(-1)!.density).toBeGreaterThan(0.3);
    expect(list.map((p) => p.softGlow)).toEqual([true, true, false]);
  });

  it("设置默认自动，坏数据回退到自动", () => {
    expect(parseSettings({}).quality).toBe("auto");
    expect(parseSettings({ quality: "low" }).quality).toBe("low");
    expect(parseSettings({ quality: "ultra" }).quality).toBe("auto");
  });

  it("天气粒子按档位比例收缩", () => {
    const count = (share: number) => {
      const pool = new WeatherPool(WEATHER.cap);
      pool.share = share;
      pool.tick(0.016, 500, 500, 1280, 720, 1);
      let n = 0;
      pool.forEachAlive(() => n++);
      return n;
    };
    expect(count(0.3)).toBeGreaterThan(0);
    expect(count(0.3)).toBeLessThan(count(1) * 0.4);
  });
});

describe("资源分批", () => {
  const plan = assetPlan();
  const tier = (key: string) => plan.find((s) => s.key === key)?.tier;

  it("每张图只下载一次", () => {
    expect(new Set(plan.map((s) => s.key)).size).toBe(plan.length);
  });

  it("第一波要用的图排在最前，首领在后面，整页插画不进战场批次", () => {
    expect(tier("heads/neon")).toBe("combat");
    expect(tier("enemies/grunt")).toBe("combat");
    expect(tier("bosses/beetle")).toBe("later");
    expect(tier("cutins/neon")).toBe("page");
  });
});

describe("HUD 局部更新", () => {
  const shape = (a: string, b: string) => sameShape(tokenize(a), tokenize(b));

  it("引号里的尖括号不会切断标签", () => {
    expect(tokenize(`<i title="a > b">x</i>`)).toEqual([`<i title="a > b">`, "x", "</i>"]);
  });

  it("只有文字和属性变化时可以原地更新", () => {
    expect(shape(`<b class="a">1</b>`, `<b class="b">2</b>`)).toBe(true);
  });

  it("标签增减、换名或含转义字符时整段重建", () => {
    expect(shape("<b>1</b>", "<b>1</b><i></i>")).toBe(false);
    expect(shape("<b>1</b>", "<i>1</i>")).toBe(false);
    expect(shape("<b>1</b>", "<b>&lt;</b>")).toBe(false);
  });
});
