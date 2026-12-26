import { DRAFT } from "../config/threat";
import { chapterIndex } from "../config/segments";

// wave 从 0 算起。清场奖励取刚打完的波，补给站按即将进入的波计算。
type Distribution = readonly [number,number,number,number];
const upgrades:Distribution[] = [DRAFT.rarity,[64,29,6,1],[60,29,9,2],[55,29,13,3]];
const clears:Distribution[] = [[56,34,8,2],[48,36,13,3],[38,38,19,5],[28,40,25,7]];
const drops:Distribution[] = [[68,29,2.5,.5],[66,29,4,1],[63,29,6.5,1.5],[60,29,9,2]];
const bosses:Distribution[] = [[45,45,8,2],[37,45,14,4],[29,45,20,6],[18,45,29,8]];

export function luckStep(wave:number) { return (chapterIndex(wave)+1)*.5; }

export function cardOdds(luck=0,waveReward=false,runLuck=0,wave=0):number[] {
  const [normal,fine,epic,legend] = (waveReward?clears:upgrades)[chapterIndex(wave)];
  const points = [luck,runLuck].reduce((sum,x)=>sum+Math.max(0,Math.min(5,x)),0);
  const gain = points*luckStep(wave);
  return [normal-gain,fine,epic+gain*.8,legend+gain*.2];
}

export function chipOdds(boss:boolean,wave:number) {
  return (boss?bosses:drops)[chapterIndex(wave)];
}

export function highChance(odds:readonly number[]) {
  return Math.round((odds[2]+odds[3])*10)/10;
}
