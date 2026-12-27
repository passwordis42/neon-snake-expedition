import { tailIcon } from "./tailIcon";
import { TAIL_MODS, TAILS, tailCost, tailStats, type TailRig } from "../gameplay/tail";
import type { SupplyCard } from "../gameplay/supply";
import "../styles/tailRack.css";

export function tailSummary(t:TailRig, count:number) {
  const s=tailStats(t,count);
  return `<button class="tail-summary" data-inspect-offer="tail" data-act="inspectOffer" data-arg="tail" aria-label="当前尾武 ${s.name} 详情">${tailIcon(t.id)}<b>${s.name}</b></button>`;
}

export function tailOffer(card:Extract<SupplyCard,{kind:"mod"}>, t:TailRig, count:number, meta:Record<string,number>) {
  const id=card.id, rule=TAIL_MODS[id], lv=t[id], old=tailStats(t,count,meta);
  const upgraded=tailStats({...t,[id]:Math.min(lv+1,rule.cap)},count,meta);
  const note=id==="speed"?`接触间隔 ${+old.period.toFixed(3)} → ${+upgraded.period.toFixed(3)} 秒<br>尾技冷却 ${+old.cooldown.toFixed(2)} → ${+upgraded.cooldown.toFixed(2)} 秒`
    :id==="power"?`伤害 ${+old.damage.toFixed(1)} → ${+upgraded.damage.toFixed(1)}`
    :id==="reach"?`长度 ${old.reach} → ${upgraded.reach}`
    :id==="arc"?`宽度 +${lv*15}% → +${(lv+1)*15}%`
    :"尾技收招释放 · 8 节可蓄能";
  const desc=id==="wave" ? (lv?`剑气倍率 ${100+(lv-1)*50}% → ${100+lv*50}%`:TAILS[t.id].effect) : rule.desc;
  return {type:"尾武改装",tailName:old.name,name:rule.name,tone:"#ffce57",art:tailIcon(t.id),price:tailCost(t,id),act:"modTail",
    action:`升至 ${Math.min(rule.cap,lv+1)} 级`, desc,note};
}
