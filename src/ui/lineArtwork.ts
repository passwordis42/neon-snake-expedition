import { assetUrl } from "../assets/assetUrl";
import type { RecordPage } from "../config/lineNine";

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
  "enemy-grunt": "巡检爬虫在高架钢梁上找到藏在铆钉下的裂缝",
  "enemy-runner": "疾行者在护士站停下，等值班护士检查药箱的搭扣",
  "enemy-shooter": "夜色里，射手沿着高架护栏打入反光钉",
  "enemy-splitter": "碎石落下，分裂体用甲壳护住两台小检修机",
  "enemy-mini": "两只小鬼紧贴着穿过积水的窄缝，带着检修线往回走",
  "enemy-shielder": "举盾卫替工人挡住钢水，盾后贴着一张小纸条",
  "enemy-headhunter": "猎首蜂循着头灯的光，在塌方的碎石里找到救援队员",
  "enemy-medicDrone": "维修无人机伸出小工具，替机务修理眼镜",
  "enemy-tank": "换班工人走过工地，重甲把巨大的夯足悬在半空",
  "enemy-bomber": "排水沟里，自爆虫的镜头对着维护员远去的胶靴",
  "enemy-charger": "冲锋者沿着黄线撞开了卡死的升降梯门",
  "enemy-sniperE": "暴雨中，气象塔上的狙击手把校准光束投向远处的屋子",
  "enemy-leech": "电子水蛭吸附在故障电缆上，收走接头的余电",
  "enemy-mortar": "迫击炮手把救生绳抛向断路另一头的小船",
  "enemy-summoner": "召唤师在夜里的机库敞开柜门，等小鬼回来",
  "enemy-ghost": "高压电弧之间，幽灵的机身正在隐去",
  "enemy-jammer": "干扰者在脚手架上方展开紫色低速带，保护作业的焊工",
  "enemy-elite_commander": "清晨的货场，精英指挥官等着成排的拖车就位",
  "enemy-worm": "钻地蠕虫绕过暖管上熟睡的一窝小猫",
  "enemy-goldbug": "黄金甲虫驮着没能交割的武器箱跑过仓库大门",
  "boss-0": "巨像甲虫用六条腿撑住下沉的高架和桥上的末班车",
  "boss-1": "老师傅向熔炉之心示范举拳停工的手势",
  "boss-2": "虚空吞噬者在气象塔上张开折跃门，接住一把坠落的扳手",
  "boss-3": "机械巨蟒在拆解厂低下头，面前只剩一筐废金属和领料单",
  "boss-4": "深渊之眼与带紫环的分身从高空锁定列车",
  "snake-neon": "霓虹零号机在矿道里留下蓝色光轨，为抬担架的救援队引路",
  "snake-ember": "熔核霸王小心地焊接搪瓷缸上的把手",
  "snake-volt": "苍雷特装用尾尖敲响医院后墙的配电柜",
  "snake-frost": "极寒刃影缠住破裂的水管，用冰封住涌水",
  "snake-midas": "黄金领主把生锈的工牌送还给老矿工",
};

// Only request the selected page's own illustration after it has unlocked.
export function illustration(file: RecordPage) {
  const key = file.id.replace("person:", "").replace(":", "-");
  const name = file.shelf === "person" && !["driver", "dispatcher", "mechanic"].includes(key) ? "snake-" + key : key;
  const url = assetUrl("line-nine/" + name + ".webp");
  return `<button type="button" class="la-illustration" aria-label="放大插画 · ${file.title}" aria-haspopup="dialog">
    <img src="${url}" decoding="async" alt="${scenes[name] || file.title}">
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M2 7V2h5m4 0h5v5M2 11v5h5m4 0h5v-5"/>
    </svg>
  </button>`;
}
