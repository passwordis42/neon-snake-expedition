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
  desktop: "鼠标指向即射击 · WASD 移动 · Shift 加速 · 按住 F 盘踞，蓄满松开沿移动方向冲刺 · 右键/E 尾技 · 蓄满按 Q 释放大招 · Esc 暂停。也可用方向键移动、空格加速，按住鼠标左键盘踞，蓄满后松开向鼠标冲刺。",
  touch: "左杆移动，推到外圈加速。点右上角切换自动攻击，右半屏拖动瞄准，手动模式松手停火。尾刃触碰伤敌，点尾技出招一次。轻点盘踞收身，按住蓄力，拖动选方向，蓄满松手冲刺。拖回中心松手取消。点右侧大招键释放。",
} as const;

export const TURN_FEEL_HINT = "平滑稳走位 / 敏捷快回转";
