import type { Run } from "../engine/Game";
import { isAirborne, type WeaponId } from "../config/weapons";
import type { LevelDraftCard } from "./weaponMods";
import { areaLabel } from "./weaponArea";

const sources = {
  timed:"定时", reserve:"天赋空投", elite:"精英", pocket:"异界精英", goldbug:"黄金甲虫", vault:"宝库",
  orbital:"空投", market:"黑市", other:"其他"
};
export type CrateSource = keyof typeof sources;
export type CrateLog = Partial<Record<CrateSource,{ spawned:number; picked:number }>>;
export function noteCrate(r:Pick<Run,"crateLog">,source:CrateSource,action:"spawned"|"picked") {
  const record=(r.crateLog??={})[source]??={spawned:0,picked:0};
  record[action]++;
}
export function crateReport(r:Pick<Run,"crateLog">) {
  const parts=(Object.keys(sources) as CrateSource[]).flatMap(key=>{
    const entry=r.crateLog?.[key];
    if(!entry || !Number.isSafeInteger(entry.picked) || !Number.isSafeInteger(entry.spawned))return [];
    return [sources[key]+" "+entry.picked+"/"+entry.spawned];
  });
  return parts.length ? "武器箱（拾取/投放） "+parts.join(" · ") : "";
}

const sizes:Partial<Record<WeaponId,string>>={
  laser:"光束更粗", shotgun:"弹丸变大", blaster:"弹丸变大", sniper:"弹丸变大",
  flamer:"火焰变宽", frost:"冰锥变粗", mine:"爆区扩大", missile:"爆区扩大",
  harrier:"爆区扩大", tesla:"连锁更远", kite:"连锁更远", poison:"毒区扩大",
  shockwave:"冲击扩圈", blade:"刀刃变宽", boomerang:"飞镖变大", plasma:"电球变大",
  swift:"斩击更宽", maul:"锤击扩圈", sawwing:"切割扩圈", kestrel:"弹丸变大",
};
/** 标题描述实际改变的维度，数值、适用部件与卡片的抽样权重仍来自原词条。 */
export function upgradeEffect(o:LevelDraftCard):string {
  if(o.stat==="area")return sizes[o.weaponId]??areaLabel(o.weaponId)+"增加";
  if(o.stat==="range")return isAirborne(o.weaponId)?"出击更远":o.weaponId==="blade"?"轨道扩大":"射程延伸";
  if(o.stat==="flightSpeed")return "飞行提速";
  if(o.stat==="chillRate")return "叠霜更快";
  if(o.stat==="bombLoad")return "载弹增加";
  return o.name;
}
