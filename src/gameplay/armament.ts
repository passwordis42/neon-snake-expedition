import { ratePoints } from "../config/attackSpeed";
import { ORBIT_CAP } from "./weaponArea";
import { BOMBER } from "../config/bomber";
import { RARITY } from "../config/perks";
import { normalMaxHp, SEG, weaponMaxHp } from "../config/segments";
import { type WeaponId, WEAPONS, MAX_WEAPON_LEVEL, weaponLevel } from "../config/weapons";
import type { Seg } from "../engine/Game";
import { canLevelGun, canLearn, scaleBonuses, cappedUpgrade, applyUpgrade, cardOdds, makeCard, specialCap, statsFor, tierOf, type Tier, type Upgrade, type WeaponMods } from "./weaponMods";

/** 品质改变底板。武器等级、卡牌词条和全体强化在底板上分别生效。 */
export const GRADES = [
  { damage: 1, rate: 1 }, { damage: 1.24, rate: 1.04 },
  { damage: 1.56, rate: 1.088 }, { damage: 2.02, rate: 1.144 },
] as const;
export interface Grade { grade?: Tier; copies?: 1 | 2 }
export interface GunCard { kind:"weapon"; id:WeaponId; grade?:Tier; stat?:Upgrade; sold?:boolean }
export function gradeLabel(s:Grade) {
  const tier = s.grade ?? 0;
  return RARITY[tier].name + (tier === 3 ? "" : " " + (s.copies ?? 1) + "/3");
}
export function sameGun(segs:readonly Seg[], card:GunCard) {
  return segs.find(s => !s.trial && s.weaponId === card.id && (s.grade ?? 0) === (card.grade ?? 0));
}

export function rollGun(id:WeaponId, segs:readonly Seg[], luck:number, runLuck:number, rng:()=>number, other?:GunCard, fixedGrade?:Tier, wave=0): GunCard {
  const odds=cardOdds(luck,false,runLuck,wave);
  // 同型第二张只在同一稀有组内让出概率，排除普通卡不会放大高品概率。
  if (other?.grade !== undefined) {
    const skip=other.grade;
    odds[skip^1]+=odds[skip];
    odds[skip]=0;
  }
  const grade=fixedGrade ?? tierOf(rng(),odds);
  const gun=sameGun(segs,{kind:"weapon",id,grade}) ?? segs.find(s=>!s.trial && s.weaponId===id);
  const stats=gunStats(id,grade).filter(x=>!blocked(x,grade,gun));
  const useful=stats.filter(stat=>gun && canUpgradeGun(gun,{kind:"weapon",id,grade,stat}));
  const valid=useful.length ? useful : stats;
  const options=valid.length>1 ? valid.filter(stat=>stat!==other?.stat) : valid;
  return {kind:"weapon",id,grade,stat:options[Math.floor(rng()*options.length)]};
}

/** 货架和武器箱允许专属与变种。变种由卡牌稀有度决定，专属上限取实际装配的那一把。 */
export function gunStats(id:WeaponId, grade:Tier):Upgrade[] {
  const stats=statsFor(id);
  if (!WEAPONS[id].evo) {
    stats.splice(1,0,"special");
    if (grade>=2) stats.splice(2,0,"variant");
  }
  return stats;
}

function blocked(stat:Upgrade | undefined, grade:Tier, gun?:Seg) {
  if (stat==="special") return (gun?.mods?.special??0)>=specialCap(gun?.grade);
  if (stat==="variant") return grade<2 || (gun?.mods?.variant??0)>=grade+1;
  return cappedUpgrade(stat,gun?.mods);
}

export function cardMod(card: GunCard, gun?: Seg) {
  // 同批商品中另一把先晋阶合并，可能使这张卡的目标达到强化上限。预览和购买同步换为火力。
  const capped = blocked(card.stat,card.grade??0,gun);
  return makeCard(gun ?? {id:0,weaponId:card.id,weaponLv:1,grade:card.grade},capped ? "damage" : card.stat ?? "damage",card.grade ?? 0);
}

export function canUpgradeGun(gun: Seg, card: GunCard) {
  return gun.weaponId===card.id && canLearn(gun,cardMod(card,gun).stat,true);
}

/** 满载时优先补未满级的枪，其次补传奇的有限特性或参与三合一。 */
export function supplyTarget(segs: readonly Seg[], id: WeaponId) {
  const owned=segs.filter(s=>!s.trial && s.weaponId===id);
  return owned.find(canLevelGun)
    ?? owned.find(s=>s.grade===3 && ((s.mods?.special??0)<3 || (s.mods?.variant??0)<4))
    ?? owned.find(s=>canCombine(segs,{kind:"weapon",id,grade:s.grade}));
}

export function grantMod(gun: Seg, card: GunCard, fresh: boolean) {
  if (gun.weaponId!==card.id) return false;
  if (fresh) {
    if (gun.weaponLv!==1 || gun.mods) return false;
    // 新机的首张词条随装备赠送，仍从 Lv.1 起算。
    const target = {...gun,weaponLv:0};
    if(!applyUpgrade(target,cardMod(card,target))) return false;
    gun.mods=target.mods;
    return true;
  }
  return applyUpgrade(gun,cardMod(card,gun),true);
}

function mergeMods(a?:WeaponMods,b?:WeaponMods):WeaponMods {
  const variant = Math.max(a?.variant??0,b?.variant??0);
  return {
    damage:(a?.damage??0)+(b?.damage??0), rate:ratePoints((a?.rate??0)+(b?.rate??0)),
    range:(a?.range??0)+(b?.range??0), area:(a?.area??0)+(b?.area??0),
    orbit: Math.min(ORBIT_CAP, (a?.orbit??0)+(b?.orbit??0)),
    bombLoad: Math.min(BOMBER.extra,(a?.bombLoad??0)+(b?.bombLoad??0)),
    flightSpeed:(a?.flightSpeed??0)+(b?.flightSpeed??0), chillRate:Math.min(100,(a?.chillRate??0)+(b?.chillRate??0)),
    special: Math.min(2,(a?.special??0)+(b?.special??0)),
    variant:variant===4?4:variant===3?3:undefined,
  };
}

/** 已安装的实体和旧档/满载开箱攒下的份数一起计算。升级词条不计入份数。 */
export function copyCount(segs: readonly Seg[], id: WeaponId, grade: Tier=0) {
  return segs.reduce((n,s)=>n+(!s.trial && s.weaponId===id && (s.grade??0)===grade ? s.copies??1 : 0),0);
}

export function canCombine(segs:readonly Seg[], card:GunCard) {
  return (card.grade??0)<3 && copyCount(segs,card.id,card.grade)>=2;
}

/** 给指定炮台补一份。只有实际凑够三份才回收其他挂架，升阶落入两件时保留两把炮。 */
export function collectCopy(segs:Seg[], gun:Seg, wave:number) {
  const freed: Seg[]=[];
  const id=gun.weaponId;
  if (!id || gun.trial || WEAPONS[id].evo || gun.grade===3) return freed;
  let bonus=1;
  while ((gun.grade??0)<3) {
    const total=copyCount(segs,id,gun.grade)+bonus;
    if (total<3) {
      if (bonus) gun.copies=2;
      break;
    }
    for (const peer of segs) {
      if (peer===gun || peer.trial || peer.weaponId!==id || (peer.grade??0)!==(gun.grade??0)) continue;
      // 保留等级高的一方，只接收剩余等级能容纳的数值强化。专属与变种各自有上限。
      const [main,extra]=gun.weaponLv>=peer.weaponLv ? [gun,peer] : [peer,gun];
      const remaining=MAX_WEAPON_LEVEL-main.weaponLv;
      const fraction=Math.min(1,Math.max(0,remaining)/Math.max(1,extra.weaponLv-1));
      gun.mods=mergeMods(main.mods,extra.mods && scaleBonuses(extra.mods,fraction));
      gun.weaponLv=weaponLevel(main.weaponLv+extra.weaponLv-1);
      gun.twin=gun.twin || peer.twin;
      const hp=Math.max(gun.maxHp,weaponMaxHp(gun.weaponLv) + (gun.bodyDefense?.hp ?? 0));
      if (gun.hp>0) gun.hp+=hp-gun.maxHp;
      gun.maxHp=hp;
      const normal=normalMaxHp(wave) + (peer.bodyDefense?.hp ?? 0);
      Object.assign(peer,{kind:"normal",weaponId:null,weaponLv:1,grade:undefined,copies:undefined,mods:undefined,
        twin:false,branch3:undefined,branch5:undefined,bladePose:undefined,paralyzed:false,cd:0.4,overclock:0,
        hp:normal,maxHp:normal,hpLag:normal,radius:SEG.normal.radius,armor:SEG.normal.armor});
      freed.push(peer);
    }
    gun.grade=((gun.grade??0)+1) as Tier;
    gun.copies=1;
    bonus=0;
  }
  return freed;
}
