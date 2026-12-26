import { DEFAULT_SETTINGS, type GameSettings } from "../config/r5";

type Level = "musicVolume" | "effectsVolume" | "voiceVolume";

function fader(s: GameSettings, key: Level, label: string, toggle = ""): string {
  const v = Math.round(100 * s[key]);
  return `<div class="mix-level"><label for="${key}">${label}</label>
    <input type="range" id="${key}" data-mix="${key}" min="0" max="100" value="${v}" step="1" aria-label="${label}音量">
    <output for="${key}">${v}%</output>${toggle}</div>`;
}

function button(act: string, label: string, on: boolean, arg = ""): string {
  return `<button type="button" data-act="${act}" data-arg="${arg}" aria-pressed="${on}" class="${on?"set-on":"set-off"}">${label}</button>`;
}

export function mixPanel(s: GameSettings): string {
  return `<section class="mix-panel" aria-label="声音设置">
    ${fader(s, "musicVolume", "背景音乐", button("setBgm", s.bgm ? "开启" : "关闭", s.bgm))}
    ${fader(s, "effectsVolume", "游戏音效", '<button type="button" class="alt" data-act="sampleSfx">试听</button>')}
    ${fader(s, "voiceVolume", "战场播报", button("radioOn", s.radioOn ? "开启" : "关闭", s.radioOn))}
    <div class="radio-row" role="group" aria-label="播报语言"><span>播报语言</span>
      ${button("radioLang", "中文", s.radioLanguage === "zh", "zh")}
      ${button("radioLang", "English", s.radioLanguage === "en", "en")}
      ${button("radioLang", "日本語", s.radioLanguage === "ja", "ja")}</div>
    <div class="radio-row" role="group" aria-label="播报频率"><span>播报频率</span>
      ${button("radioRate", "精简", s.radioDensity === "alerts", "alerts")}
      ${button("radioRate", "标准", s.radioDensity === "standard", "standard")}
      ${button("radioRate", "密集", s.radioDensity === "live", "live")}</div>
    <div class="radio-actions">${button("radioText", "中文字幕" + (s.radioCaptions ? " 开" : " 关"), s.radioCaptions)}
      <button type="button" class="alt" data-act="mixReset">恢复混音</button>
      <button type="button" data-act="radioTest">试听战报</button></div>
    <div id="radioStatus" role="status" aria-live="polite"></div>
  </section>`;
}

export function adjustMix(el: HTMLInputElement, settings: GameSettings): boolean {
  const k = el.dataset.mix;
  if (k !== "musicVolume" && k !== "effectsVolume" && k !== "voiceVolume") return false;
  const v = Math.round(el.valueAsNumber);
  if (!Number.isFinite(v)) return false;
  settings[k] = Math.max(0, Math.min(1, v / 100));
  const out = el.parentElement?.querySelector("output");
  if (out) out.value = v + "%";
  return true;
}

export function mixAction(s: GameSettings, act: string, arg: string): boolean {
  switch (act) {
    case "radioOn": s.radioOn = !s.radioOn; break;
    case "radioText": s.radioCaptions = !s.radioCaptions; break;
    case "radioRate":
      if (arg !== "alerts" && arg !== "standard" && arg !== "live") return false;
      s.radioDensity = arg; break;
    case "radioLang":
      if (arg !== "zh" && arg !== "en" && arg !== "ja") return false;
      s.radioLanguage = arg; break;
    case "mixReset":
      s.musicVolume = DEFAULT_SETTINGS.musicVolume;
      s.effectsVolume = DEFAULT_SETTINGS.effectsVolume;
      s.voiceVolume = DEFAULT_SETTINGS.voiceVolume;
      break;
    default: return false;
  }
  return true;
}
