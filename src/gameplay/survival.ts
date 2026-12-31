/** 蛇头轻击的护甲收益递减。前四分之一按点扣除，剩余护甲折算到未减免的伤害上。 */
export function headImpact(raw: number, armor: number): number {
  if (armor <= raw / 4 || raw <= 1) return Math.max(1, raw - armor);
  const remaining = raw * 0.75;
  return Math.max(1, remaining ** 2 / (remaining + armor - raw / 4));
}

type Bonuses = Record<string,number>;
type Life = {hp:number; maxHp:number; shield?:number; shieldMax?:number};
export const CRUISE_CAP = 15;
export const cruiseBonus = (perks:Bonuses) => Math.min(CRUISE_CAP, (perks.cruise||0)+3*(perks.agile||0));
export const repairMultiplier = (perks?:Bonuses) => 1+(perks?.repairYield||0)/100;

// 纳米再生只在战斗中增加，祭坛旧词条「再生」仍然独立结算。
export function regenerate(head:Life,perks:Bonuses,dt:number,active:boolean) {
  if(head.hp<=0 || head.hp>=head.maxHp)return;
  const amount=(perks.regen ? .5 : 0)+(active ? (perks.nanoflow||0)/100 : 0);
  if(amount)head.hp=Math.min(head.maxHp,head.hp+dt*amount);
}

export function recoveryFloor(head:Life,perks:Bonuses) {
  if(head.hp>0 && perks.safety)head.hp=Math.max(head.hp,head.maxHp*perks.safety/100);
}

export function salvageShield(run:{segs:Life[]; perks:Bonuses; salvageKills?:number}) {
  const h=run.segs[0], grant=run.perks.salvage;
  if(!grant || !h.shieldMax || h.hp<=0)return;
  run.salvageKills=(run.salvageKills??0)+1;
  if(run.salvageKills<8)return;
  run.salvageKills=0;
  h.shield=Math.min(h.shieldMax,(h.shield||0)+grant);
}
