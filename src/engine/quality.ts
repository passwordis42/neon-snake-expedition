/** 画质档位与自动降级：只看真实帧间隔，降了没用就还原，避免在限帧设备上白白变糊。 */

import type { QualitySetting } from "../config/r5";

export type { QualitySetting };
export type QualityLevel = Exclude<QualitySetting, "auto">;

export const QUALITY_LEVELS: readonly QualityLevel[] = ["high", "medium", "low"];
export const QUALITY_NAME: Record<QualitySetting, string> = { auto: "自动", high: "高", medium: "中", low: "低" };

export interface QualityProfile {
  /** 渲染分辨率上限（相对 CSS 像素） */
  maxRes: number;
  resScale: number;
  /** 粒子数量倍率；命中闪光、冲击环这类单张特效不受影响 */
  density: number;
  weather: number;
  waterShine: boolean;
  /** 敌弹柔光、护盾气泡等纯装饰的大面积半透明；轮廓、余量和方向不受影响 */
  softGlow: boolean;
}

export const QUALITY_PROFILES: Record<QualityLevel, QualityProfile> = {
  high: { maxRes: 2, resScale: 1, density: 1, weather: 1, waterShine: true, softGlow: true },
  medium: { maxRes: 1.4, resScale: 1, density: 0.7, weather: 0.6, waterShine: true, softGlow: true },
  low: { maxRes: 1, resScale: 0.85, density: 0.45, weather: 0.3, waterShine: false, softGlow: false },
};

export const GOVERNOR = {
  windowMs: 1500,
  /** 平均帧间隔超过它算慢，约 47 帧 */
  slowMs: 21,
  fastMs: 17.6,
  /** 单帧超过它视为切后台或加载，不计入 */
  ignoreMs: 120,
  slowWindows: 2,
  fastWindows: 16,
  /** 降到底后至少要快这么多，否则认定瓶颈不在特效 */
  gain: 0.9,
} as const;

/** 输入每帧间隔，输出应使用的档位。 */
export class QualityGovernor {
  level: QualityLevel;
  private ceiling = 0;
  private sum = 0;
  private frames = 0;
  private slow = 0;
  private fast = 0;
  private settling = false;
  private origin: { level: QualityLevel; avg: number } | null = null;
  private raised = false;
  private stopped = false;

  constructor(start: QualityLevel = "high") {
    this.level = start;
  }

  /** 返回 true 表示档位变了 */
  sample(ms: number): boolean {
    if (this.stopped || !(ms > 0) || ms > GOVERNOR.ignoreMs) return false;
    this.sum += ms;
    this.frames++;
    if (this.sum < GOVERNOR.windowMs) return false;
    const avg = this.sum / this.frames;
    this.sum = 0;
    this.frames = 0;
    if (this.settling) {
      this.settling = false;
      return false;
    }
    return this.judge(avg);
  }

  private judge(avg: number): boolean {
    const at = QUALITY_LEVELS.indexOf(this.level);
    if (avg > GOVERNOR.slowMs) {
      this.fast = 0;
      if (++this.slow < GOVERNOR.slowWindows) return false;
      this.slow = 0;
      if (this.raised) this.ceiling = Math.min(at + 1, QUALITY_LEVELS.length - 1);
      this.raised = false;
      if (at < QUALITY_LEVELS.length - 1) {
        this.origin ??= { level: this.level, avg };
        return this.move(at + 1);
      }
      const from = this.origin;
      this.origin = null;
      if (from && avg > from.avg * GOVERNOR.gain) {
        this.stopped = true;
        return this.move(QUALITY_LEVELS.indexOf(from.level));
      }
      return false;
    }
    this.slow = 0;
    this.origin = null;
    this.fast = avg < GOVERNOR.fastMs ? this.fast + 1 : 0;
    if (this.fast < GOVERNOR.fastWindows) return false;
    this.fast = 0;
    this.raised = false;
    if (at <= this.ceiling) return false;
    this.raised = true;
    return this.move(at - 1);
  }

  private move(i: number): boolean {
    this.level = QUALITY_LEVELS[i];
    this.settling = true;
    return true;
  }
}

const AUTO_KEY = "neonSnakeArmed_autoQuality";

function savedLevel(): QualityLevel {
  try {
    const v = localStorage.getItem(AUTO_KEY) as QualityLevel;
    return QUALITY_LEVELS.includes(v) ? v : "high";
  } catch {
    return "high";
  }
}

export class Quality {
  setting: QualitySetting = "auto";
  private governor = new QualityGovernor(savedLevel());

  get level(): QualityLevel {
    return this.setting === "auto" ? this.governor.level : this.setting;
  }

  get profile(): QualityProfile {
    return QUALITY_PROFILES[this.level];
  }

  set(setting: QualitySetting): void {
    if (setting === this.setting) return;
    this.setting = setting;
    if (setting === "auto") this.governor = new QualityGovernor(savedLevel());
  }

  resolution(dpr: number): number {
    const p = this.profile;
    return Math.max(0.5, Math.min(p.maxRes, dpr * p.resScale));
  }

  sample(ms: number, remember = true): boolean {
    if (this.setting !== "auto" || !this.governor.sample(ms)) return false;
    try {
      if (remember) localStorage.setItem(AUTO_KEY, this.governor.level);
    } catch {
      /* 隐私模式下不记忆 */
    }
    return true;
  }
}
