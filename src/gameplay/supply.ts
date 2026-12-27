import { gunStats, type GunCard } from "./armament";
import { BASE_WEAPON_IDS, type WeaponId } from "../config/weapons";
import { weaponPool } from "./arsenal";
import { hasAreaUpgrade } from "./weaponArea";
import { SUPPORT_IDS, unitOffer, type SupportId } from "./support";
import { TAIL_MODS, type TailMod } from "./tail";
import type { Run } from "../engine/Game";
import type { SaveData } from "../save/migrate";

export type SupplyCard = (
  | GunCard
  | { kind:"support"; id:SupportId }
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
      && (c.stat===undefined || gunStats(c.id,c.grade??0).includes(c.stat));
    case "support": return SUPPORT_IDS.includes(c.id);
    case "mod": return typeof c.id === "string" && Object.hasOwn(TAIL_MODS,c.id);
    default: return false;
  }
}

/** 旧货架可能有多个辅助位。优先保留已购标记，不补发、不改变其余商品的顺序。 */
export function limitSupportOffers(cards:readonly SupplyCard[]):SupplyCard[] {
  const sold=cards.findIndex(c=>c.kind==="support" && c.sold);
  const keep=sold>=0 ? sold : cards.findIndex(c=>c.kind==="support");
  return cards.filter((c,i)=>c.kind!=="support" || i===keep);
}

/** 旧货架只替换已退池的词条，型号、品质、已购标志和已经装配的改装都保留。 */
export function normalizeSupplyOffers(cards:readonly SupplyCard[]):SupplyCard[] {
  const offers=cards.map((c):SupplyCard=>{
    if (c?.kind!=="weapon") return c;
    if (c.id==="blade" && c.stat==="range") return {...c,stat:"orbit"};
    if (c.stat==="area" && !hasAreaUpgrade(c.id)) return {...c,stat:"damage"};
    return c;
  });
  return limitSupportOffers(offers.filter(isSupplyCard));
}

const key = (c:SupplyCard) => c.kind + "/" + c.id;

export function supplyPool(r:Stock, d:Progress): SupplyCard[] {
  const choices:SupplyCard[]=[];
  for (const id of weaponPool(r.arsenal || [], r.segs)) choices.push({kind:"weapon",id});
  for (const id of SUPPORT_IDS) {
    const offer=unitOffer(r.segs,id,d.stats.bestWave,d.supportLevels);
    if (offer && (!offer.full || offer.expandable)) choices.push({kind:"support",id});
  }
  const t=r.tail;
  if (t) {
    // 尾武型号在出击前选定。旧远征即使带有完整的研发清单，也只抽当前装备的改装。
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
  const card=limitSupportOffers(r.shopOffers).find(c=>!c.sold && c.kind===kind && c.id===id);
  if (card && supplyPool(r,d).some(c=>c.kind===kind && c.id===id)) return card;
}

function unsoldKeys(previous:SupplyCard[]) {
  return new Set(limitSupportOffers(previous).filter(c=>!c.sold).map(key));
}

export function hasNewSupply(pool:SupplyCard[], previous:SupplyCard[]) {
  const seen=unsoldKeys(previous);
  const rolled=previous.some(c=>c.kind==="weapon" && c.grade!==undefined);
  return pool.some(c=>!seen.has(key(c)) || (c.kind==="weapon" && rolled));
}

/** 每站首次付费刷新时，配方缺件相对其他主武器的抽取权重。 */
export const TRACKED_PART_WEIGHT = 3;

/** 追踪只认开局武器库中已公开的配方。可提前标记，但至少持有一件才提高权重。 */
export function trackedRecipe(r: Pick<Run,"trackedRecipe"|"triads"|"arsenal">, id = r.trackedRecipe) {
  return r.triads.find(p => p.ev.to === id && !p.fused && p.parts.every(part => r.arsenal?.includes(part.id)));
}

export function trackedMissing(r: Pick<Run,"trackedRecipe"|"triads"|"arsenal">): WeaponId[] {
  const p = trackedRecipe(r);
  return p?.count ? p.parts.filter(part => !part.lv).map(part => part.id) : [];
}

/** 保底一张主武器。所有辅助的新装、升级和扩编共用一次抽取机会，尾武改装独立。 */
export function dealSupply(pool:SupplyCard[], count:number, previous:SupplyCard[], rng:()=>number,
  boost: readonly WeaponId[] = [], extraGrades=0): SupplyCard[] {
  const seen=unsoldKeys(previous);
  const deck=pool.filter(c=>c.kind!=="support"), hand:SupplyCard[]=[];
  const supports=pool.filter(c=>c.kind==="support");
  const needsSupport=deck.length+extraGrades<count;
  const take=(list:SupplyCard[])=>{
    if (!list.length || hand.length>=count) return;
    // 抽签时给每个缺件补足权重，不占固定卡位。抽中任一缺件后本排恢复普通权重。
    const weighted=boost.length ? [...list] : list;
    if (boost.length) for (const card of list) {
      if (card.kind!=="weapon" || !boost.includes(card.id)) continue;
      for (let i=1;i<TRACKED_PART_WEIGHT;i++) weighted.push(card);
    }
    const pick=weighted[Math.floor(rng()*weighted.length)];
    if (pick.kind==="weapon" && boost.includes(pick.id)) boost=[];
    if (pick.kind!=="support") deck.splice(deck.indexOf(pick),1);
    hand.push({...pick});
  };
  const fresh=(list:SupplyCard[])=>list.filter(c=>!seen.has(key(c)));
  const preferNew=(list:SupplyCard[])=>{
    const next=fresh(list);
    return next.length ? next : list;
  };
  take(preferNew(deck.filter(c=>c.kind==="weapon")));
  // 单独掷一次，避免辅助数量随解锁进度增加而挤占整排。只有其它牌不够时才必补一件。
  const units=needsSupport ? preferNew(supports) : fresh(supports);
  if (hand.length<count && units.length && (needsSupport || rng()<.5)) take(units);
  while (hand.length<count && deck.length) {
    const next=fresh(deck);
    if (next.length) take(next);
    else {
      // 换过品质和词条的枪仍可能是新商品，原样重复的改装放在最后。
      const guns=deck.filter(c=>c.kind==="weapon");
      if (!guns.length && hand.length+extraGrades>=count) break;
      take(guns.length ? guns : deck);
    }
  }
  // 早期池子可能只剩一张不同的牌。不要让原商品留在原位。
  for(let i=0;i<hand.length;i++) {
    if(!previous[i] || key(previous[i])!==key(hand[i])) continue;
    const j=hand.findIndex((_,j)=>j!==i && (!previous[j] || key(previous[j])!==key(hand[i])));
    if (j>=0) [hand[i],hand[j]]=[hand[j],hand[i]];
  }
  return hand;
}
