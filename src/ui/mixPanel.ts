import { DEFAULT_SETTINGS, type GameSettings } from "../config/r5";

type Level = "musicVolume" | "effectsVolume";

function fader(s: GameSettings, key: Level, label: string, toggle = ""): string {
  const v = Math.round(100 * s[key]);
  return `<div class="mix-level"><label for="${key}">${label}</label>
    <input type="range" id="${key}" data-mix="${key}" min="0" max="100" value="${v}" step="1" aria-label="${label}音量">
    <output for="${key}">${v}%</output>${toggle}</div>`;
}

export function mixPanel(s: GameSettings): string {
  return `<section class="mix-panel" aria-label="声音设置">
    ${fader(s, "musicVolume", "背景音乐", `<button type="button" data-act="setBgm" aria-pressed="${s.bgm}" class="${s.bgm ? "set-on" : "set-off"}">${s.bgm ? "开启" : "关闭"}</button>`)}
    ${fader(s, "effectsVolume", "游戏音效", '<button type="button" class="alt" data-act="sampleSfx">试听</button>')}
    <div class="mix-actions"><button type="button" class="alt" data-act="mixReset">恢复混音</button></div>
  </section>`;
}

export function adjustMix(el: Pick<HTMLInputElement, "dataset" | "valueAsNumber" | "parentElement">, settings: GameSettings): boolean {
  const k = el.dataset.mix;
  if (k !== "musicVolume" && k !== "effectsVolume") return false;
  if (!Number.isFinite(el.valueAsNumber)) return false;
  const v = Math.max(0, Math.min(100, Math.round(el.valueAsNumber)));
  settings[k] = v / 100;
  const out = el.parentElement?.querySelector("output");
  if (out) out.value = v + "%";
  return true;
}

export function resetMix(s: GameSettings): void {
  s.musicVolume = DEFAULT_SETTINGS.musicVolume;
  s.effectsVolume = DEFAULT_SETTINGS.effectsVolume;
}
