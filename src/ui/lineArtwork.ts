import { assetUrl } from "../assets/assetUrl";
import type { RecordPage } from "../config/lineNine";
import { BOSS_CUTIN_KEYS } from "../config/r4";
import { FOE_SKIN } from "../config/foeSkin";

const scenes: Record<string,string> = {
  story1: "雷暴中的临海环城，红色监视镜头俯视海堤和高架列车",
  story2: "城门落下，撤离车队被拦在探照灯下",
  story3: "旧机库里，工程兵为五台机械蛇装上武器",
  story4: "水厂暗站，幸存者趁广播响起登上停运六年的九号线",
  story5: "高架下，倒地的巨像甲虫朝零号机的黄灯伸出前足",
  story6: "九号线在炼钢炉门前紧急刹停，车轮迸出火星",
  story7: "调度员握着红色话筒，窗外的站台灯依次亮起",
  story8: "海平面下八百米，深渊之眼的主脑接通了零号机",
  story9: "机务把甲虫的检修模块接入蛇节，旁边夹着一张海面照片",
  story10: "机械巨蟒挡住道岔，零号机守在九号线前",
  story11: "晨光里，离线终端吐出第一张印有甲虫工号的硬纸票",
  story12: "九号线与机械蛇沿跨海高架返回临海环城",
  driver: "老司机拿着黄铜钥匙，重新坐进九号线驾驶室",
  dispatcher: "夜班调度员在时刻表裁成的纸条上登记旅客姓名",
  mechanic: "旧机库里，机务迎着灯光检查记忆模块",
};

export function storyIntro() {
  return `<button type="button" class="story-intro" data-act="storyIntro" aria-haspopup="dialog">
    <img src="${assetUrl("line-nine/teaser.webp")}" width="320" height="179" alt="" decoding="async" fetchpriority="low">
    <span class="story-lead"><b>九号线协议</b><small>故事背景</small></span>
    <span class="story-hook">海水倒灌，城防 AI 封锁了临海环城。<br>护送九号线，带幸存者突围。</span>
    <span class="story-brief">城在下沉，护送列车突围。</span>
  </button>`;
}

// This is only called for an unlocked, selected page. Never preload locked scenes.
export function illustration(file: RecordPage) {
  const key = file.id.split(":").pop()!;
  const skin = file.shelf === "enemy" ? FOE_SKIN[key] : undefined;
  const path = scenes[key] ? "line-nine/" + key
    : file.shelf === "boss" ? BOSS_CUTIN_KEYS[Number(key)]
    : file.shelf === "enemy" ? "enemies/" + (skin?.tex ?? key)
    : "cutins/" + key;
  const url = assetUrl(path + ".webp");
  const img = `<img src="${url}" decoding="async" alt="${scenes[key] || file.title}">`;
  const art = skin ? `<span class="cx-tinted" style="--tint:#${skin.tint.toString(16)};--mask:url('${url}')">${img}</span>` : img;
  return `<button type="button" class="la-illustration la-${file.shelf}" aria-label="放大插画 · ${file.title}" aria-haspopup="dialog">
    ${art}
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M2 7V2h5m4 0h5v5M2 11v5h5m4 0h5v-5"/>
    </svg>
  </button>`;
}
