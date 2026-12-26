import type { Run, Seg } from "../engine/Game";
import { WEAPONS, type WeaponId } from "../config/weapons";
import type { TailId } from "./tail";

/** 蛇节 id 随编组移动。同一节换装后即使型号相同，也不能接收上一把枪已发出的弹体。 */
export function gunCredit(s: Pick<Seg,"id"|"weaponId"|"mountVersion">): string {
  return `${s.weaponId}:${s.id}:${s.mountVersion ?? 0}`;
}

// 角色技能也会借用武器弹道，只有实际武器发射的实例编号才能记到主武器。
const sources = {
  subgun:"轻型副炮", ram:"加速撞击", strike:"盘踞冲刺", heat_core:"热能殉爆",
  trail:"加速残影", lava:"熔岩轨迹", thunder:"雷击传导", other:"技能与机关",
};
export function creditBucket(source?: string) {
  return source && (source==="tail_blade" || Object.hasOwn(sources,source)) ? source : "other";
}

type LedgerRun = Pick<Run, "segs" | "dmgAcc" | "dmgByWeapon" | "damageLedger" | "tail">;
type Ledger = Record<string,number>;
const positive = (x: number) => Number.isFinite(x) && x>0 ? x : 0;

// 旧存档只有型号总数，无法反推同名武器各自的贡献。保留可单独确认的蛇尾伤害。
export function readLedger(r: LedgerRun): Ledger {
  const total=positive(r.dmgAcc);
  if (!total) return {};
  if (r.damageLedger && typeof r.damageLedger==="object" && !Array.isArray(r.damageLedger)) {
    const values=Object.values(r.damageLedger);
    if (values.every(v=>positive(v)===v) && Math.abs(values.reduce((a,b)=>a+b,0)-total)<1e-8*Math.max(1,total)) {
      return r.damageLedger;
    }
  }
  const tail=Math.min(total,positive(r.dmgByWeapon?.tail_blade));
  return { tail_blade:tail, legacy:total-tail };
}

export interface DamageRow {
  kind:"weapon"|"tail"|"history"|"other";
  name:string;
  source?:keyof typeof sources;
  weapon?:WeaponId;
  tail?:TailId;
  slot?:number;
  level?:number;
  grade?:number;
  damage:number;
  percent:number;
  note?:string;
}

export function pauseBreakdown(r: LedgerRun) {
  const total=positive(r.dmgAcc);
  const ledger=readLedger(r);
  const rows:DamageRow[]=[];
  const current=new Set<string>();
  r.segs.forEach((s,slot)=>{
    if (!s.weaponId) return;
    const key=gunCredit(s);
    current.add(key);
    rows.push({
      kind:"weapon", name:WEAPONS[s.weaponId].name, weapon:s.weaponId, slot, level:s.weaponLv, grade:s.grade??0,
      damage:ledger[key]??0, percent:0, note:s.trial ? "试用" : s.paralyzed ? "停机" : undefined,
    });
  });
  rows.push({kind:"tail",name:"蛇尾近战",tail:r.tail?.id??"blade",note:"接触、尾技与剑气",damage:ledger.tail_blade??0,percent:0});
  const retired=new Map<WeaponId,number>();
  for (const [key,damage] of Object.entries(ledger)) {
    if (!damage || key==="tail_blade" || current.has(key)) continue;
    const model=key.split(":")[0] as WeaponId;
    if (key.includes(":") && Object.hasOwn(WEAPONS,model)) {
      retired.set(model,(retired.get(model)??0)+damage);
    } else if (key==="legacy") {
      rows.push({kind:"history",name:"旧版伤害",note:"旧断点未区分单件",damage,percent:0});
    } else {
      const source=Object.hasOwn(sources,key) ? key as keyof typeof sources : "other";
      rows.push({kind:"other",source,name:sources[source],damage,percent:0});
    }
  }
  for (const [id,damage] of retired) {
    rows.push({kind:"history",name:WEAPONS[id].name,weapon:id,note:"已卸下或合成 · 同型合计",damage,percent:0});
  }
  rows.sort((a,b)=>b.damage-a.damage);
  if (total) {
    // 以千分之一为单位分配舍入余数，三等分也能恰好显示 100.0%。
    const units=rows.map(row=>1000*(row.damage/total));
    const whole=units.map(Math.floor);
    const order=units.map((v,i)=>({i,f:v-whole[i]})).sort((a,b)=>b.f-a.f);
    const left=1000-whole.reduce((sum,v)=>sum+v,0);
    for (const {i} of order.slice(0,Math.max(0,left))) whole[i]++;
    rows.forEach((row,i)=>{row.percent=whole[i]/10;});
  }
  return {total,rows};
}
