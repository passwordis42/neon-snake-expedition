import { BOMBER } from "./bomber";
import { isAirborne, type WeaponId } from "./weapons";

export const FLIGHT = {
  swift: { speed: 425, radius: 62, turn: 3 },
  sawwing: { speed: 345, radius: 13, turn: -4.2 },
  maul: { speed: 305, radius: 90, turn: 1.7 },
  valkyrie: { speed: 495, radius: 74, turn: -2.6 },
  kestrel: { speed: 360, radius: 85, turn: 1.85 },
  kite:    { speed: 340, radius: 113, turn: -1.62 },
  carrier: { speed: 305, radius: 148, turn: 0.76 },
};

/** 用同一段 300 像素的直线比较巡航速度。仅轰炸机每轮返航，不把装弹数算成速度收益。 */
export function flightEstimate(id:WeaponId, currentPct:number, extraPct:number):string {
  if (!isAirborne(id)) return "";
  const bomber=id==="harrier";
  const speed=bomber ? BOMBER.speed : FLIGHT[id].speed;
  const seconds=(pct:number)=>((bomber ? 600 : 300) / (speed*(1+pct/100))).toFixed(2);
  return `300 像素${bomber?"往返":"直飞"}约 ${seconds(currentPct)}→${seconds(currentPct+extraPct)} 秒`;
}
