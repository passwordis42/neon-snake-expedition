import { tailIcon } from "./tailIcon";
import { TAIL_MODS, TAILS, tailCost, tailStats, type TailRig } from "../gameplay/tail";
import { tailPrice, type SupplyCard } from "../gameplay/supply";
import "../styles/tailRack.css";

function color(tone:number) { return "#"+tone.toString(16).padStart(6,"0"); }
function speed(t:number) { return +(1/t).toFixed(2)+" 次/秒"; }

export function tailSummary(t:TailRig, count:number) {
  const s=tailStats(t,count);
  return `<div class="tail-summary">${tailIcon(t.id)}<b>${s.name}</b> · ${speed(s.period)}<span>${s.skill} · 冷却 ${+s.cooldown.toFixed(1)} 秒 · ${s.wave?(s.canReverse?"S 形蓄能":"收招剑气"):count<6?"6 节可学剑气":"可抽甩尾剑气"}</span></div>`;
}

export function tailOffer(card:Extract<SupplyCard,{kind:"tail"|"mod"}>, t:TailRig, count:number) {
  if (card.kind === "tail") {
    const id=card.id, w=tailStats({...t,id},count);
    return {type:"近战武器",name:w.name,tone:color(w.color),art:tailIcon(id),price:tailPrice(id),act:"fitTail",action:"换装",
      desc:`${w.skill} · ${w.skillDesc}`, note:`尾技冷却 ${+w.cooldown.toFixed(1)} 秒 · 保留改装`};
  }
  const id=card.id, rule=TAIL_MODS[id], lv=t[id], old=tailStats(t,count);
  const upgraded=tailStats({...t,[id]:Math.min(lv+1,rule.cap)},count);
  const note=id==="speed"?`尾技冷却 ${+old.cooldown.toFixed(1)} → ${+upgraded.cooldown.toFixed(1)} 秒`
    :id==="power"?`伤害 ${+old.damage.toFixed(1)} → ${+upgraded.damage.toFixed(1)}`
    :id==="reach"?`长度 ${old.reach} → ${upgraded.reach}`
    :id==="arc"?`宽度 +${lv*15}% → +${(lv+1)*15}%`
    :"尾技收招释放 · 8 节可蓄能";
  const desc=id==="wave" ? (lv?`剑气倍率 ${100+(lv-1)*50}% → ${100+lv*50}%`:TAILS[t.id].effect) : rule.desc;
  return {type:"尾武改装",name:rule.name,tone:"#ffce57",art:tailIcon(t.id),price:tailCost(t,id),act:"modTail",
    action:`升至 ${Math.min(rule.cap,lv+1)} 级`, desc,note};
}
