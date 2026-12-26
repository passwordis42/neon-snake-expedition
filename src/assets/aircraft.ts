import type { AircraftId } from "../config/weapons";

type Layer = readonly [fill: string, path: string];
const ink="#080f20", steel="#758cac", silver="#cad9ea", white="#f8ffff";
const mint="#4bffde", amber="#ffb339", violet="#cc95ff", gold="#ffe16a";

// 右翼和左翼在 48px 画布上沿 y=24 镜像。仅用于绝对坐标的 M/L/Q/C。
function wings(d:string) {
  let n=0;
  return d+d.replace(/\d+/g,a=>String((n++%2) ? 48-Number(a) : a));
}
function circle(x:number,y:number,r:number) {
  return `M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0Z`;
}
function rotors() {
  const tooth=(y:number)=>"M"+Array.from({length:36},(_,i)=>{
    const t=Math.PI*i/18,r=[9,11.5,9.5][i%3];
    return Math.round(32+r*Math.cos(t))+" "+Math.round(y+r*Math.sin(t));
  }).join(" ")+"Z";
  return tooth(12)+tooth(36);
}

// 小图保留机型外轮廓、招牌武器和核心。大幅实战涂装使用 turrets/ 的独立机身。
export const AIRCRAFT_ART:Record<AircraftId,Layer[]> = {
  kestrel: [
    [ink,"M3 15L12 12L5 2L18 2L29 14L46 14L46 21L32 21L36 24L32 27L46 27L46 34L29 34L18 46L5 46L12 36L3 33Z"],
    ["#189987",wings("M7 18L16 13L9 4L18 4L30 18L25 21Z")],
    [mint,wings("M9 4L18 4L28 14L23 14L16 8ZM1 17L7 17L7 22L1 22Z")],
    [silver,wings("M19 15L44 15L44 20L19 20L16 17Z")],
    [ink,wings("M26 14L30 14L30 21L26 21ZM37 14L40 14L40 21L37 21Z")],
    [white,wings("M42 15L47 15L47 19L42 19ZM10 4L17 4L20 7L13 7Z")],
    [steel,"M6 24L13 19L24 19L36 24L24 29L13 29Z"],
    [ink,"M10 24L17 18L33 24L17 30Z"],
    [mint,"M13 24L18 20L29 24L18 28Z"],
    [white,"M16 24L19 22L24 24Z"],
  ],
  harrier: [
    [ink,"M2 14L11 12L20 1L32 1L30 8L40 9L47 15L39 23L39 25L47 33L40 39L30 40L32 47L20 47L11 36L2 34Z"],
    [amber,wings("M6 14L13 12L21 3L30 3L23 11L13 20L6 20ZM1 15L4 15L4 21L1 21Z")],
    [steel,wings("M14 15L25 9L39 9L45 15L39 21L20 21L16 18Z")],
    [ink,wings("M20 11L39 11L44 15L39 20L20 20Z")],
    [silver,wings("M22 12L37 12L37 15L22 15ZM22 16L37 16L37 19L22 19Z")],
    ["#ff5623",wings("M35 12L39 12L42 14L35 15ZM35 16L42 16L39 19L35 19Z")],
    [white,wings("M21 3L30 3L27 6L18 6ZM23 12L27 12L27 19L23 19Z")],
    [amber,"M5 24L13 20L27 24L13 28Z"],
    [white,"M9 24L14 22L21 24Z"],
  ],
  kite: [
    [ink,circle(19,24,17)+wings("M29 12L35 8L47 14L41 21L32 17Z")],
    ["#7359eb",circle(19,24,15)],
    [violet,circle(19,24,14)+circle(19,24,10)],
    [ink,circle(19,24,10)],
    [silver,wings("M24 19L34 9L43 13L46 17L37 15L31 20ZM1 15L8 15L8 22L1 22Z")],
    [violet,wings("M35 16L44 17L41 21L35 19ZM2 17L6 17L6 21L2 21Z")],
    [white,"M26 9L9 26L18 26L12 39L30 21L21 21Z"],
    [white,wings("M37 19L42 18L43 21L41 24Z")],
  ],
  carrier: [
    [ink,"M2 14L12 3L23 3L30 10L46 10L46 19L36 19L36 29L46 29L46 38L30 38L23 45L12 45L2 34Z"],
    [silver,wings("M4 16L13 5L24 5L16 12L14 18ZM19 9L37 9L42 13L38 20L15 20Z")],
    [gold,wings("M5 19L13 11L36 11L39 14L34 18L18 18L11 15L8 20Z")],
    [ink,wings("M17 12L24 12L27 15L24 17L17 17L21 15ZM29 13L44 13L44 17L29 17Z")],
    [mint,wings("M32 13L47 13L47 16L32 16ZM1 18L6 18L6 22L1 22Z")],
    [white,wings("M6 13L13 5L22 5L18 8L13 8Z")],
    [amber,"M8 24L14 18L26 18L38 24L26 30L14 30Z"],
    [gold,"M12 24L17 20L29 24L17 28Z"],
    [white,"M15 24L19 21L24 24L19 27Z"],
  ],
  swift: [
    [ink,"M2 16Q19 0 34 6Q42 9 47 19Q15 5 23 20L34 24L23 28Q15 43 47 29Q42 39 34 42Q19 48 2 32Z"],
    [steel,wings("M4 17Q28 1 43 14Q18 6 16 21L8 23Z")],
    [mint,wings("M13 18Q24 0 46 18Q25 9 21 18ZM1 17L6 17L6 22L1 22Z")],
    [white,wings("M7 14Q31 2 45 16Q31 1 18 5ZM18 16Q28 7 45 18Q25 11 21 18Z")],
    [silver,"M4 24L15 17L32 24L15 31Z"],
    [ink,"M8 24L15 19L27 24L15 29Z"],
    [mint,"M10 24L15 21L22 24L15 27Z"],
  ],
  sawwing: [
    [ink,"M1 16L11 8L30 8L34 24L30 40L11 40L1 32Z"],
    [amber,wings("M2 16L12 10L23 10L12 22L2 22Z")],
    [white,rotors()],
    [amber,circle(32,12,8)+circle(32,36,8)],
    [ink,circle(32,12,6)+circle(32,36,6)],
    [steel,wings("M7 20L14 12L32 10L32 14L18 16L14 20Z")],
    [amber,circle(32,12,4)+circle(32,36,4)+"M6 24L10 20L17 20L20 24L17 28L10 28Z"],
    [white,circle(32,12,2)+circle(32,36,2)+"M10 23H16V25H10Z"],
  ],
  maul: [
    [ink,"M2 14L14 8L28 8L31 3L43 3L47 7L47 41L43 45L31 45L28 40L14 40L2 34Z"],
    [steel,wings("M3 17L17 9L34 9L34 17L18 17L9 22L3 22Z")],
    [silver,wings("M15 11L34 11L34 15L15 15Z")],
    [violet,wings("M24 10L31 4L44 4L44 22L30 22L24 17ZM1 16L7 16L7 22L1 22Z")],
    [white,wings("M36 5L43 5L46 8L46 20L41 20L41 9Z")],
    ["#7042c1",wings("M25 12L33 6L39 10L39 21L31 21L25 17Z")],
    [white,wings("M30 11L37 11L37 13L30 13ZM30 16L37 16L37 18L30 18Z")],
    [violet,"M7 24L13 17L20 24L13 31Z"],
    [white,"M11 24L13 19L15 24L13 29Z"],
  ],
  valkyrie: [
    [ink,"M1 16L9 12L21 2L33 1L28 7L47 7L35 15L47 17L29 24L47 31L35 33L47 41L28 41L33 47L21 46L9 36L1 32Z"],
    ["#c37717",wings("M6 17L22 3L30 3L24 10L45 8L25 17L44 17L22 23Z")],
    [gold,wings("M8 14L22 3L30 3L19 9L15 15ZM18 16L26 9L45 8L29 12L26 16ZM23 20L32 16L46 17L31 19L27 23Z")],
    [white,wings("M17 7L22 3L30 3ZM25 10L31 7L47 7ZM30 17L37 15L47 17Z")],
    [gold,"M2 24L15 14L31 24L15 34Z"],
    [ink,"M6 24L15 17L27 24L15 31Z"],
    [mint,"M9 24L15 19L23 24L15 29Z"+wings("M1 17L5 17L5 22L1 22Z")],
    [white,"M13 24L15 21L19 24L15 27Z"],
  ],
};

/** 未加载原画时，给战场、蛇身编组及合体动画提供同轮廓的即时贴图。 */
export function drawAircraft(c:CanvasRenderingContext2D, id:AircraftId):void {
  c.save();
  c.scale(2,2);
  c.translate(-24,-24);
  for(const [color,path] of AIRCRAFT_ART[id]) {
    c.fillStyle=color;
    c.fill(new Path2D(path),"evenodd");
  }
  c.restore();
}
