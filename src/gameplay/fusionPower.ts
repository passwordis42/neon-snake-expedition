/** 三件正式满级材料各计 0–3 点。战斗使用整数点数，不用展示时的百分比反算。 */
export const MAX_FUSION_POINTS = 9;
export function validFusionPoints(value?: number): number {
  return Number.isInteger(value) && value! >= 0 && value! <= MAX_FUSION_POINTS ? value! : 0;
}
export function fusionPoints(guns:readonly {grade?:number}[]) {
  return guns.length===3 ? guns.reduce((sum,s)=>sum+(Number.isInteger(s.grade) && s.grade!>=0 && s.grade!<=3 ? s.grade! : 0),0) : 0;
}
export function fusionScale(points?:number) {
  return 1+validFusionPoints(points)/MAX_FUSION_POINTS;
}
export function fusionLabel(points?:number) {
  return "+"+Number((validFusionPoints(points)*100/MAX_FUSION_POINTS).toFixed(1))+"%";
}
