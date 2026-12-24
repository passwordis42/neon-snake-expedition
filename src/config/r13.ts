/** R13 RC1：首屏预热、音频淡入淡出与性能红线 */

export const R13_AUDIO = {
  bgmFade: 0.22,
  fadeMin: 0.18,
  fadeMax: 0.26,
} as const;

export const R13_PRELOAD = {
  idleBatch: 8,
  idleTimeoutMs: 420,
} as const;

export const R13_PERF = {
  frames: 600,
  avgMsMax: 2,
} as const;

export const V10_PROTO_MEDALS = [
  "medals/proto_standard",
  "medals/proto_rush",
  "medals/proto_firepower",
  "medals/proto_tactical",
] as const;

export const V10_RETICLE = "vfx/boss_weakpoint_reticle";

export const V10_KEYS = [...V10_PROTO_MEDALS, V10_RETICLE] as const;

export const CTRL_HELP = {
  desktop: "WASD/鼠标 转向 · Space 冲刺 · 左键/F 盘踞 · Q 射速 +60% · E 清弹回盾并减伤 · R 大招 · Esc 暂停 · 尾刃碰撞杀敌",
  touch: "左摇杆转向 · 按住冲刺撞开敌人 · 按住盘踞挡弹 · 尾刃接触杀敌 · 超频加速射击 · 脉冲清弹回盾并减伤",
} as const;

export const TURN_FEEL_HINT = "平滑稳走位 / 敏捷快回转";
