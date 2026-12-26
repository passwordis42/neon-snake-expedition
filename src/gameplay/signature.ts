import { BOMBER } from "../config/bomber";
import { isAirborne, type WeaponId } from "../config/weapons";

// 传奇武器开放第三阶。描述显示当级效果，不叠加前一级的数字。
type Spec = readonly [name:string, one:string, two:string, three:string];
const ground: Partial<Record<WeaponId, Spec>> = {
  blaster:["脉冲连发","每轮追加 1 枚半伤弹，间隔 0.08 秒","每轮追加 2 枚半伤弹，间隔 0.08 秒","每轮追加 3 枚半伤弹，间隔 0.08 秒"],
  shotgun:["收束枪口","散射角缩小 30%，弹速 +10%","散射角缩小 60%，弹速 +20%","散射角缩小 75%，弹速 +30%"],
  laser:["折射光桥","首次命中后折向附近 1 个其他目标，造成 45% 伤害","首次命中后折向附近 2 个其他目标，各造成 45% 伤害","首次命中后折向附近 3 个其他目标，各造成 45% 伤害"],
  missile:["分导弹头","击中后追击 220 内另 1 个目标，造成 45% 伤害","击中后追击 220 内另 2 个目标，各造成 45% 伤害","击中后追击 220 内另 3 个目标，各造成 45% 伤害"],
  tesla:["延展电链","多跳 1 次，跳跃距离 +20%","多跳 2 次，跳跃距离 +40%","多跳 3 次，跳跃距离 +60%"],
  flamer:["复燃","直击燃烧目标时伤害 +30%","直击燃烧目标时伤害 +60%","直击燃烧目标时伤害 +90%"],
  frost:["霜环","首击对周围 90 内其他敌人造成 30% 伤害并叠加寒霜","首击对周围 135 内其他敌人造成 50% 伤害并叠加寒霜","首击对周围 180 内其他敌人造成 50% 伤害并叠加寒霜"],
  blade:["截弹刃","刀片斩落敌弹，冷却 0.6 秒","刀片斩落敌弹，冷却 0.3 秒","刀片斩落敌弹，冷却 0.2 秒"],
  mine:["破片雷","爆炸放出 6 枚破片，每枚造成 35% 伤害","爆炸放出 12 枚破片，每枚造成 35% 伤害","爆炸放出 18 枚破片，每枚造成 35% 伤害"],
  sniper:["远距校准","主弹飞行 240 后伤害 +50%","主弹飞行 240 后伤害 +100%","主弹飞行 240 后伤害 +150%"],
  boomerang:["牵引钩","返程拉回普通敌人 55 距离","返程拉回普通敌人 110 距离","返程拉回普通敌人 165 距离"],
  poison:["黏性毒液","毒区减速，离开后持续 1.5 秒","毒区减速，离开后持续 3 秒","毒区减速，离开后持续 4.5 秒"],
  plasma:["终点坍缩","射程耗尽在半径 75 内引爆，造成 80% 伤害","射程耗尽在半径 75 内引爆，造成 160% 伤害","射程耗尽在半径 75 内引爆，造成 240% 伤害"],
  shockwave:["清弹脉冲","清除主震波内的敌弹","清除主震波半径 1.6 倍内的敌弹","清除主震波半径 2 倍内的敌弹"],
};
/** 机群封顶三架，第三阶强化原有两架僚机。 */
export function escortPower(rank = 0): number {
  return rank >= 3 ? .8 : BOMBER.escortPower;
}

export function signature(id:WeaponId, level:number): {name:string; desc:string} {
  const rank = level >= 3 ? 3 : level >= 2 ? 2 : 1;
  if (isAirborne(id)) {
    const count = Math.min(3,rank+1);
    const role = id==="harrier" ? "追敌投弹" : "追敌";
    return { name:"扩编机群", desc:`机群${rank===3?"维持":"增至"} ${count} 架，僚机独立${role}，各造成 ${escortPower(rank)*100}% 伤害` };
  }
  const s = ground[id];
  return s ? {name:s[0], desc:s[rank]} : {name:"",desc:""};
}
