import { TAILS, type TailId } from "../gameplay/tail";
import { canvas } from "./drawUtil";

// 战场、编组与商店共用 100 × 100 机械切面。轴心线 y=50，朝右装配。
// contact 是计算碰撞的位置，搭配 halfSpan 可在加长尾座后保留锤、轮、盾的比例。
type Panel = [paint:string, path:string, outline?:number];
interface Model {
  contact:number;
  halfSpan:number;
  icon:string;
  panels:Panel[];
}

const shell = "#202d4b", steel = "#6984a5", silver = "#cedff7", light = "#f7ffff";
export const INK = "#070c20";
const trim = "tint";
const joint = (x:number, y:number, r:number): Panel[] => {
  const hex = (a:number) => `M${x-a} ${y}l${a*.5} ${-a*.87}h${a}l${a*.5} ${a*.87}l${-a*.5} ${a*.87}h-${a}Z`;
  return [[INK,hex(r)], [trim,hex(r*.72)], [light,hex(r*.37)]];
};
function rotor(fill:string, d:string, n:number): Panel {
  let sectors="";
  for (let i=0; i<n; i++) {
    const angle = i*Math.PI*2/n;
    const c = Math.cos(angle), s = Math.sin(angle);
    sectors += d.replace(/(-?\d+) (-?\d+)/g,(_,x,y)=> Math.round(50+c*x-s*y)+" "+Math.round(50+s*x+c*y));
  }
  return [fill,sectors];
}

const grip:Panel[] = [
  [shell,"M3 46L8 43H56V57H8L3 54Z",3],
  [steel,"M5 46H48V49H5Z"],
  [silver,"M4 47L8 44H13V56H8L4 53Z"],
  [trim,"M10 48H44L38 52H10Z"],
  [INK,"M19 44H23L18 56H14ZM28 44H32L27 56H23Z"],
];

const models:Record<TailId,Model> = {
  blade: {
    contact:94, halfSpan:23, icon:"translate(50 50) rotate(-90) translate(-51 -50)",
    panels:[
      [shell,"M4 50L19 37H50L75 50L50 63H19Z",3],
      [steel,"M9 50L24 40L18 50L24 60Z"],
      [trim,"M13 50L28 40L90 8L72 36L46 50L72 64L90 92L28 60Z",4],
      [light,"M24 47L90 8L72 25ZM24 53L90 92L72 75Z"],
      [shell,"M32 42L68 32L61 42L94 50L61 58L68 68L32 58L18 50Z",3],
      [steel,"M32 42L65 33L55 44L25 50Z"],
      [silver,"M31 43L65 33L56 39L30 47ZM37 56L56 57L62 64Z"],
      [shell,"M40 42L45 40L41 46L36 47ZM48 40L53 38L49 44L44 45Z"],
      [trim,"M46 50L65 44L95 50L65 56Z"],
      [light,"M55 50L68 47L91 50Z"],
      ...joint(32,50,11),
    ]
  },
  saber: {
    contact:95, halfSpan:13, icon:"translate(50 50) scale(1.15) rotate(-37) translate(-53 -46)",
    panels:[
      ...grip,
      [trim,"M26 53L40 36L74 34L97 25L88 42Q71 57 37 61Z",3],
      ["#0a84bc","M38 42L73 37L91 31L75 44L33 54Z"],
      [shell,"M34 42L69 38L57 43L46 43L38 53H34Z"],
      [silver,"M40 39L66 37L59 39L39 42Z"],
      [trim,"M47 46L50 44L47 50L44 51ZM53 45L56 43L53 49L50 50Z"],
      [light,"M33 56Q79 48 96 26L87 42Q72 55 38 60Z"],
      [shell,"M21 32L39 39L44 47L34 53L32 64L20 69L26 52L22 46Z",3],
      [silver,"M23 34L40 41L35 45L25 42ZM28 54L33 55L24 66Z"],
      ...joint(32,49,8),
    ]
  },
  axe: {
    contact:91, halfSpan:39, icon:"translate(50 50) rotate(-43) translate(-58 -46)",
    panels:[
      ...grip,
      [trim,"M27 10L57 17L90 8Q107 45 79 65L64 49L61 34L41 27Z",4],
      ["#cf4b28","M32 14L63 21L82 16Q93 35 79 53L67 40L61 29L44 26Z"],
      [light,"M90 9Q105 43 79 64L75 58Q97 35 90 9Z"],
      [shell,"M44 39L52 23L79 21L69 37L72 53L56 62H43L37 56Z",3],
      [steel,"M41 47L54 25L70 24L61 35L52 36Z"],
      [trim,"M42 57H64L56 76L30 87L43 69Z",3],
      [light,"M61 60L56 74L31 86L51 70Z"],
      [silver,"M43 45L54 25L69 24L65 29H55ZM68 38L61 57L71 52Z"],
      [shell,"M71 23L82 20L79 25L70 27ZM71 30L80 28L76 32L69 34Z"],
      [steel,"M46 60H56L45 72Z"],
      ...joint(56,49,13),
    ]
  },
  saw: {
    contact:94, halfSpan:21, icon:"translate(50 50) scale(1.07) rotate(-43) translate(-50 -50)",
    panels:[
      ...grip,
      [trim,"M20 34L78 32Q97 32 97 50Q97 68 78 68H20Z",3],
      [INK,"M21 40L77 38Q91 38 91 50Q91 62 77 62H21Z"],
      [steel,"M28 42H78Q86 42 86 50Q86 58 78 58H27Z"],
      [light,"M33 43H74L63 46H31Z"],
      [shell,"M11 35L24 27L43 32L36 62L27 72L10 66L16 52Z",3],
      [trim,"M12 36L25 30L40 34L37 41L23 39L17 47ZM14 64L18 57H32L27 67Z"],
      [INK,"M39 48H77L70 54H39Z"],
      [trim,"M43 49H66L59 52H43Z"],
      [silver,"M42 56H49L46 60H39ZM51 56H58L55 60H48ZM60 56H67L64 60H57Z"],
      [steel,"M13 39L22 38L17 49L14 46ZM35 40L40 36L35 58L30 61Z"],
      ...joint(27,50,10), ...joint(78,50,8),
    ]
  },
  hammer: {
    contact:74, halfSpan:42, icon:"translate(50 50) rotate(-45) translate(-62 -50)",
    panels:[
      ...grip,
      [shell,"M49 8H89V92H49L41 80L50 65L41 56V44L50 35L41 20Z",4],
      [steel,"M48 21L88 13V37H60ZM48 79L88 87V63H60Z"],
      [trim,"M37 7H93V22H42L37 17ZM37 93H93V78H42L37 83Z",3],
      [light,"M40 9H91L83 15H40ZM40 91H91L83 85H40Z"],
      [silver,"M54 27L65 26L62 38ZM54 73L65 74L62 62Z"],
      [shell,"M68 24H81L87 30V35H76ZM68 76H81L87 70V65H76Z"],
      [silver,"M79 26H83L85 31H81ZM79 74H83L85 69H81Z"],
      [shell,"M51 49L59 35H83L94 49L83 65H59Z",3],
      [steel,"M54 49L60 38H65L59 49L62 59ZM81 61L89 49L79 55Z"],
      [trim,"M60 51L72 32H83L74 45H84L65 68L70 51Z"],
      [light,"M65 48L73 35H78Z"],
    ]
  },
  lance: {
    contact:98, halfSpan:12, icon:"translate(50 50) scale(1.21) rotate(-45) translate(-51 -50)",
    panels:[
      ...grip,
      [trim,"M33 27L48 37L61 33L98 50L61 67L48 63L33 73L39 50Z",3],
      [shell,"M24 50L45 39L92 50L45 61Z",2],
      ["#108fc7","M53 37L61 38L95 50L61 62L53 63L67 50Z"],
      [trim,"M32 50L58 44L97 50L58 56Z"],
      [light,"M44 49L62 47L96 50L60 51ZM36 32L48 39L39 40ZM36 68L48 61L39 60Z"],
      [steel,"M29 43L43 39L52 50L43 61L29 57L35 50Z",2],
      [silver,"M31 44L42 41L49 49L41 45L34 47Z"],
      ...joint(41,50,7),
    ]
  },
  hook: {
    contact:93, halfSpan:27, icon:"translate(50 50) rotate(-49) translate(-54 -53)",
    panels:[
      ...grip,
      [trim,"M24 42L56 35L72 16L65 36Q100 40 93 68Q87 91 58 82L41 91L36 65L64 70L53 74Q76 81 78 62L71 53L27 59Z",4],
      ["#c52a68","M41 49L66 42Q98 44 87 70Q83 79 75 81Q96 51 41 49Z"],
      [light,"M44 40L56 36L70 18L61 39ZM43 58L72 52L80 62Q79 46 43 58ZM41 87L37 67L54 69L44 71Z"],
      [shell,"M19 43L41 36L49 48L40 64L19 58Z",3],
      [silver,"M21 44L40 38L44 43H32L22 50ZM27 58L39 61L45 50Z"],
      [shell,"M51 43L55 40L52 50H48ZM57 42L61 40L58 50H54Z"],
      ...joint(34,50,10),
    ]
  },
  disc: {
    contact:50, halfSpan:46, icon:"",
    panels:[
      [INK,"M8 50A42 42 0 1 1 92 50A42 42 0 1 1 8 50Z"],
      rotor(trim,"M-7 -14Q-19 -25 -13 -44Q22 -55 42 -21L20 -25L13 -9Z",3),
      rotor(light,"M-11 -43Q19 -53 42 -21L26 -25Q11 -41 -11 -43Z",3),
      rotor("#d35216","M-10 -41L-2 -21L17 -14L20 -25Z",3),
      rotor(steel,"M-18 -32L-24 -25L-15 -11L-9 -15Z",3),
      rotor(silver,"M-18 -32L-24 -25L-20 -21L-16 -28Z",3),
      rotor(shell,"M-8 -35L5 -27L4 -24L-7 -31ZM-6 -28L4 -22L2 -19L-5 -23Z",3),
      ...joint(50,50,19),
      [INK,"M42 50L55 42V58Z"],
    ]
  },
  aegis: {
    contact:65, halfSpan:45, icon:"rotate(90 50 50)",
    panels:[
      [trim,"M5 50L19 6L64 12L79 25L96 50L79 75L64 88L19 94Z",4],
      ["#149879","M10 50L21 12L68 19L90 50L68 81L21 88Z"],
      [shell,"M16 50L30 20L59 25L80 50L59 75L30 80Z",3],
      [light,"M5 50L19 6L24 12L12 50L24 87L19 94ZM22 9L65 13L90 44L59 17Z"],
      [steel,"M21 50L33 25L54 28L45 33L27 50Z"],
      [silver,"M21 50L33 25L38 27L24 53ZM27 60L41 73L33 74Z"],
      [steel,"M57 29L75 50L57 71L60 62L69 50L60 38Z"],
      [shell,"M21 14L38 16L32 19H23ZM21 86L38 84L32 81H23Z"],
      [trim,"M30 50L48 31L72 50L48 69Z"],
      ["#098470","M30 50H72L48 69Z"],
      [light,"M32 50L48 32L52 46L69 50L50 53L48 68L42 52Z"],
    ]
  },
};

// 锯链按四个相位缓存。移动的是外齿，轴心和电机不随链条漂移。
function teeth(phase:number):Panel {
  let d="";
  for (let i=0; i<6; i++) {
    const x=30+i*9+phase*2;
    d+=`M${x} 34l7 -9l2 10ZM${113-x} 66l-7 9l-2 -10Z`;
  }
  return [trim,d,2];
}

const chain = Array.from({length:4}, (_,phase) => ({
  ...models.saw, panels:[teeth(phase), ...models.saw.panels]
}));
export function tailModel(id:TailId, phase=0): Model {
  return id==="saw" ? chain[phase] : models[id];
}
export function tailPaint(id:TailId, paint:string):string {
  return paint === trim ? "#" + TAILS[id].color.toString(16).padStart(6,"0") : paint;
}

const textures = new Map<string,HTMLCanvasElement>();
export function tailCanvas(id:TailId, phase=0):HTMLCanvasElement {
  const key=id+phase;
  let image=textures.get(key);
  if (!image) {
    const [cv, ctx]=canvas(200,200);
    ctx.scale(2,2);
    ctx.strokeStyle=INK;
    for (const [paint,d,width] of tailModel(id,phase).panels) {
      const p=new Path2D(d);
      ctx.fillStyle=tailPaint(id,paint);
      ctx.fill(p);
      if (width) { ctx.lineWidth=width; ctx.stroke(p); }
    }
    image=cv;
    textures.set(key,cv);
  }
  return image;
}
