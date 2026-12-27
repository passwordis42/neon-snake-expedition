import { TALENTS } from "../config/talents";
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
type Stock = Pick<Run, "shopSkips"|"wave"|"purchaseWave"|"segs"|"tail"|"arsenal">;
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

/** 本次进站按型号累计。购买或没出现的轮次不加次数，也不清掉旧记录。 */
export type ShopSkips = Partial<Record<WeaponId, number>>;

export function skipsAfterRefresh(previous: readonly SupplyCard[], skips:ShopSkips = {}): ShopSkips {
  const next = {...skips};
  const skipped = new Set<WeaponId>();
  for (const c of previous) if (c.kind === "weapon" && !c.sold) skipped.add(c.id);
  for (const c of previous) if (c.kind === "weapon" && c.sold) skipped.delete(c.id);
  for (const id of skipped) next[id] = Math.min(3, (next[id] ?? 0) + 1);
  return next;
}

export function restoreShopSkips(raw:unknown, unlocked:readonly WeaponId[]): ShopSkips {
  const clean: ShopSkips = {};
  if (raw && typeof raw === "object") for (const id of unlocked) {
    const count = (raw as ShopSkips)[id];
    if (count === 1 || count === 2 || count === 3) clean[id] = count;
  }
  return clean;
}

export function weaponWeight(id:WeaponId, skips?:ShopSkips):number {
  const n = skips?.[id] ?? 0;
  return n >= 3 ? 0 : n === 2 ? .25 : n === 1 ? .5 : 1;
}

export function supplyPool(r:Stock, d:Progress, skips=r.shopSkips): SupplyCard[] {
  const choices:SupplyCard[]=[];
  for (const id of weaponPool(r.arsenal || [], r.segs)) {
    if (weaponWeight(id,skips)) choices.push({kind:"weapon",id});
  }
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

interface SupplyOptions {
  /** 本波首次付费刷新的配方缺件。抽中首件后，本排余下卡位恢复各自原有权重。 */
  boost?: readonly WeaponId[];
  trackingWeight?: number;
  allowExtraGrades?: boolean;
  skips?: ShopSkips;
}

/** 追踪只认开局武器库中已公开的配方。可提前标记，但至少持有一件才提高权重。 */
export function trackedRecipe(r: Pick<Run,"trackedRecipe"|"triads"|"arsenal">, id = r.trackedRecipe) {
  return r.triads.find(p => p.ev.to === id && !p.fused && p.parts.every(part => r.arsenal?.includes(part.id)));
}

export function trackedMissing(r: Pick<Run,"trackedRecipe"|"triads"|"arsenal">): WeaponId[] {
  const p = trackedRecipe(r);
  return p?.count ? p.parts.filter(part => !part.lv).map(part => part.id) : [];
}

/** 逐张按相对权重不放回抽取。先选型号，之后只决定品质和词条，不覆盖已经选中的型号。 */
export function dealSupply(pool:SupplyCard[], count:number, previous:SupplyCard[], rng:()=>number,
  {boost=[],trackingWeight=TALENTS.tracking.initial,allowExtraGrades=false,skips}:SupplyOptions={}): SupplyCard[] {
  const seen=unsoldKeys(previous);
  const deck=pool.filter(c=>c.kind!=="support" && (c.kind!=="weapon" || weaponWeight(c.id,skips)>0));
  const guns=deck.filter(c=>c.kind==="weapon");
  const hand:SupplyCard[]=[];
  const supports=pool.filter(c=>c.kind==="support");
  const extraGrades=allowExtraGrades ? guns.length : 0;
  const needsSupport=deck.length+extraGrades<count;

  function take(list:SupplyCard[]) {
    if (!list.length || hand.length>=count) return;
    const weight=(c:SupplyCard)=>c.kind==="weapon"
      ? weaponWeight(c.id,skips) * (boost.includes(c.id) ? trackingWeight : 1) : 1;
    let roll=rng()*list.reduce((sum,c)=>sum+weight(c),0);
    const pick=list.find(c=>(roll-=weight(c))<0) ?? list[list.length-1];
    if (pick.kind==="weapon" && boost.includes(pick.id)) boost=[];
    const i=deck.indexOf(pick);
    if (i>=0) deck.splice(i,1);
    hand.push({...pick});
  }

  take(guns);
  // 所有辅助共用一次机会。其他类别不够时允许用上排未购辅助补位。
  const units=supports.filter(c=>!seen.has(key(c)));
  if (needsSupport || (units.length && !guns.length && deck.every(c=>seen.has(key(c))))) take(units.length ? units : supports);
  else if (units.length && hand.length<count && rng()<.5) take(units);
  while (hand.length<count && deck.length) {
    const next=deck.filter(c=>c.kind==="weapon" || !seen.has(key(c)));
    if (next.length) take(next);
    else if (hand.length+extraGrades<count) take(deck);
    else break;
  }
  // 仅当不同型号和新改装不足时补异品质。每款最多两张，补位仍要服从降权。
  if (allowExtraGrades && hand.length<count) {
    const spares=[...guns];
    while (hand.length<count && spares.length) {
      take(spares);
      const id=hand[hand.length-1].id;
      spares.splice(spares.findIndex(c=>c.id===id),1);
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
