/** 每架鹞式一次出击携带 1–2 枚，落架后才进入装填。 */
export const BOMBER = {
  load: 1, extra: 1, radius: 72, speed: 430, returnSpeed: 890,
  dive: .24, salvo: .26, escortPower: .6,
} as const;

export function bombRadiusScale(variant?:number) {
  return variant===4 ? 1.5 : variant===3 ? 1.25 : 1;
}
