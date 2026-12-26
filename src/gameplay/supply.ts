import type { GunCard } from "./armament";
import { statsFor } from "./weaponMods";
import { BASE_WEAPON_IDS } from "../config/weapons";
import { weaponPool } from "./arsenal";
import { SUPPORT_IDS, unitOffer, type SupportId } from "./support";
import { TAIL_IDS, TAIL_MODS, type TailMod, type TailId } from "./tail";
import type { Run } from "../engine/Game";
import type { SaveData } from "../save/migrate";

export type SupplyCard = (
  | GunCard
  | { kind:"support"; id:SupportId }
  | { kind:"tail"; id:TailId }
  | { kind:"mod"; id:TailMod }
) & { sold?:boolean };
export type OfferKind = SupplyCard["kind"];
type Stock = Pick<Run, "wave"|"purchaseWave"|"segs"|"tail"|"arsenal">;
type Progress = Pick<SaveData,"stats"|"supportLevels">;

export function isSupplyCard(value: unknown): value is SupplyCard {
  if (!value || typeof value !== "object") return false;
  const c=value as SupplyCard;
  if (c.sold !== undefined && typeof c.sold !== "boolean") return false;
  switch (c.kind) {
    case "weapon": return BASE_WEAPON_IDS.includes(c.id)
      && (c.grade===undefined || [0,1,2,3].includes(c.grade))
      && (c.stat===undefined || statsFor(c.id).includes(c.stat));
    case "support": return SUPPORT_IDS.includes(c.id);
    case "tail": return TAIL_IDS.includes(c.id);
    case "mod": return typeof c.id === "string" && Object.hasOwn(TAIL_MODS,c.id);
    default: return false;
  }
}

// 同名的主武器、尾武和辅助件使用不同的牌面标识，例如 blade 和 aegis。
const key = (c:SupplyCard) => c.kind + "/" + c.id;
export const tailPrice = (id:TailId) => id === "blade" ? 8 : 18;

export function supplyPool(r:Stock, d:Progress): SupplyCard[] {
  const choices:SupplyCard[]=[];
  for (const id of weaponPool(r.arsenal || [], r.segs)) choices.push({kind:"weapon",id});
  for (const id of SUPPORT_IDS) {
    const offer=unitOffer(r.segs,id,d.stats.bestWave,d.supportLevels);
    if (offer && !offer.full) choices.push({kind:"support",id});
  }
  const t=r.tail;
  if (t) {
    for (const id of t.unlocked) if (id!==t.id) choices.push({kind:"tail",id});
    for (const id of Object.keys(TAIL_MODS) as TailMod[]) {
      const rule=TAIL_MODS[id];
      if (r.segs.length-1>=rule.min && t[id]<rule.cap) choices.push({kind:"mod",id});
    }
  }
  return choices;
}

/** 只允许购买这一手仍在售、且当前仍符合条件的牌。 */
export function onSale(r:Run, d:Progress, kind:OfferKind, id:string):SupplyCard | undefined {
  if (r.shopWave !== r.wave) return;
  const card=r.shopOffers.find(c=>!c.sold && c.kind===kind && c.id===id);
  if (card && supplyPool(r,d).some(c=>c.kind===kind && c.id===id)) return card;
}

export function hasNewSupply(pool:SupplyCard[], previous:SupplyCard[]) {
  const seen=new Set(previous.filter(c=>!c.sold).map(key));
  return pool.some(c=>!seen.has(key(c)) || (c.kind==="weapon" && previous.some(p=>p.kind==="weapon" && p.grade!==undefined)));
}

/** 新一手优先抽不同的牌。池子太小时才复用上手，单手无重复。
 * 保底一个主武器与一个非主武器，避免 20 种主武器把辅助和尾武挤出牌池。
 */
export function dealSupply(pool:SupplyCard[], count:number, previous:SupplyCard[], rng:()=>number): SupplyCard[] {
  const seen=new Set(previous.map(key));
  const deck=[...pool], hand:SupplyCard[]=[];
  const take=(list:SupplyCard[])=>{
    if (!list.length || hand.length>=count) return;
    const pick=list[Math.floor(rng()*list.length)];
    deck.splice(deck.indexOf(pick),1);
    hand.push({...pick});
  };
  const fresh=()=>deck.filter(c=>!seen.has(key(c)));
  const choices=(test:(c:SupplyCard)=>boolean)=>{
    const next=fresh().filter(test);
    return next.length ? next : deck.filter(test);
  };
  take(choices(c=>c.kind==="weapon"));
  const extra=choices(c=>c.kind!=="weapon");
  // 三种非主武器类别分开抽，研发更多武器不会稀释尾座改装。
  const kinds=[...new Set(extra.map(c=>c.kind))];
  const kind=kinds[Math.floor(rng()*kinds.length)];
  take(extra.filter(c=>c.kind===kind));
  while (hand.length<count && deck.length) {
    const next=fresh();
    const options=next.length?next:deck;
    const other=options.filter(c=>c.kind!=="weapon");
    take(hand.filter(c=>c.kind==="weapon").length>=2 && other.length?other:options);
  }
  // 早期池子可能只剩一张不同的牌。不要让原商品留在原位。
  for(let i=0;i<hand.length;i++) {
    if(!previous[i] || key(previous[i])!==key(hand[i])) continue;
    const j=hand.findIndex((_,j)=>j!==i && (!previous[j] || key(previous[j])!==key(hand[i])));
    if (j>=0) [hand[i],hand[j]]=[hand[j],hand[i]];
  }
  return hand;
}
