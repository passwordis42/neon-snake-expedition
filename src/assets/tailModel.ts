import { TAILS, type TailId } from "../gameplay/tail";
import { canvas } from "./drawUtil";

// 挂架、刃尖与碰撞沿 100 × 100 画布的 y=50 轴从左到右排列。
// 卡片只调整摆放角度，战场和编组直接使用同一张贴图。
const models = {
  blade:  {contact:94,halfSpan:23,icon:"translate(50 50) scale(.94) rotate(-90) translate(-50 -50)"},
  saber:  {contact:95,halfSpan:13,icon:"translate(55 54) scale(1.14) rotate(-37) translate(-51 -46)"},
  axe:    {contact:91,halfSpan:39,icon:"translate(50 44) scale(.94) rotate(-32) translate(-59 -47)"},
  saw:    {contact:94,halfSpan:21,icon:"translate(50 50) rotate(-43) translate(-47 -50)"},
  hammer: {contact:74,halfSpan:42,icon:"translate(50 50) scale(.82) rotate(-44) translate(-60 -50)"},
  lance:  {contact:98,halfSpan:12,icon:"translate(53 47) scale(1.20) rotate(-45) translate(-51 -50)"},
  hook:   {contact:93,halfSpan:27,icon:"translate(50 50) rotate(-40) translate(-54 -51)"},
  disc:   {contact:50,halfSpan:46,icon:""},
  aegis:  {contact:65,halfSpan:45,icon:"rotate(90 50 50)"},
};
export function tailModel(id:TailId) { return models[id]; }

const textures = new Map<string,HTMLCanvasElement>();
export function tailCanvas(id:TailId, phase=0):HTMLCanvasElement {
  // 链锯仅外齿有四帧动画。所有材质与磨痕只在首次使用时烘焙。
  const frame = id === "saw" ? phase % 4 : 0;
  const key = id + frame;
  const cached = textures.get(key);
  if (cached) return cached;
  const [cv,c] = canvas(200,200);
  c.scale(2,2);
  forge(c, id, frame);
  c.globalCompositeOperation="source-atop";
  c.drawImage(brushing(),0,0,100,100);
  textures.set(key,cv);
  return cv;
}

// 共享一层确定的拉丝与刀痕。只取贴图已有的透明度，链锯切帧时不会跳噪点。
let grain: HTMLCanvasElement | undefined;
function brushing() {
  if (grain) return grain;
  const [cv,c]=canvas(200,200);
  let seed=295;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pixels=c.createImageData(200,200);
  for (let i=0;i<pixels.data.length;i+=4) {
    const light=random()>.56;
    pixels.data.fill(light?255:0,i,i+3);
    pixels.data[i+3]=random()*(light?22:33);
  }
  c.putImageData(pixels,0,0);
  for (let i=0;i<310;i++) {
    const x=200*random(),y=200*random(),d=1+random()*5;
    c.strokeStyle=i%4?"#0b142339":"#ffffff62";
    c.lineWidth=.55+random();
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(x+d,y-1.5*d);
    c.stroke();
  }
  return grain=cv;
}

type Paint = string | CanvasGradient;
function forge(c:CanvasRenderingContext2D, id:TailId, frame:number) {
  const ink="#090f18", deep="#1d2430", rim="#f1faff";
  const tint="#"+TAILS[id].color.toString(16).padStart(6,"0");
  function ramp(x:number,y:number,u:number,v:number,...colors:string[]) {
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    return g;
  }
  // 同一组冷钢、钛刃、铣槽。亮面跨越相邻装甲，暗缝和高光在小图上保留剪影。
  const body=ramp(20,12,80,81,"#111722","#627280","#323c48","#161f29","#485366","#131b28");
  const plate=ramp(19,27,93,67,"#414957","#d3e1ef","#798493","#414b59","#cbd8df","#656a73");
  const edge=ramp(39,66,86,30,"#8599ac","#ffffff","#92abbc","#effaff","#6e8199","#fff");
  const power=ramp(18,22,83,76,tint,tint,tint,"#ffffff",tint,tint,tint,tint,tint,tint);
  function part(path:string|Path2D, fill:Paint, outline=0) {
    const p=typeof path==="string"?new Path2D(path):path;
    if (outline) {
      c.strokeStyle=ink;
      c.lineWidth=outline*2;
      c.stroke(p);
    }
    c.fillStyle=fill;
    c.fill(p);
  }
  function glow(path:string|Path2D, outline=0) {
    c.save();
    c.shadowColor=tint;
    c.shadowBlur=8;
    part(path,power,outline);
    c.restore();
  }
  function pair(draw:()=>void) {
    draw();
    c.save();
    c.translate(0,100);
    c.scale(1,-1);
    draw();
    c.restore();
  }
  function circle(x:number,y:number,r:number) {
    const p=new Path2D();
    p.arc(x,y,r,0,Math.PI*2);
    return p;
  }
  function rivet(x:number,y:number,r=1.5) {
    part(circle(x,y,r),plate,.65);
    part(circle(x,y,r*.56),deep);
  }
  function bearing(x:number,y:number,r:number) {
    const ring=ramp(x-r,y-r,x+r,y+r,ink,rim,"#778495",deep,"#8492a1");
    part(circle(x,y,r),ring,2);
    part(circle(x,y,r*.91),body,.5);
    part(circle(x,y,r*.79),deep,.8);
    part(circle(x,y,r*.61),ring);
    for(let i=0; i<4; i++) {
      const a=Math.PI*(.25+i/2);
      part(circle(x+.82*r*Math.cos(a),y+.82*r*Math.sin(a),.095*r),ink);
    }
    glow(circle(x,y,r*.43),.9);
    part(circle(x-r*.08,y-r*.11,r*.21),"white");
  }
  function vents(x:number,y:number,count:number) {
    c.save();
    c.translate(x,y);
    for(let i=0;i<count;i++) {
      part("M0 0H2L1 4H-1Z",ink);
      part("M2 0L1 4H1.8Z","#cad6e0");
      c.translate(3.5,0);
    }
    c.restore();
  }
  function socket(end:number) {
    const shaft=ramp(0,43,0,57,deep,"#92a1ab",rim,"#71808f","#323b49",ink,"#5d7081");
    part(`M5 44H${end}V56H5L2 54V46Z`,shaft,2);
    part("M8 42H17L20 45V55L17 58H8L6 56V44Z",body,1.5);
    part("M8 43H16L18 46H7ZM7 54H18L16 57H8Z",plate);
    glow("M10 43H13V57H10Z",1);
  }

  switch(id) {
    case "blade":
      socket(42);
      // 两瓣弯月，暗部留空，让双刃在尾焰上仍可分辨。
      pair(()=>{
        part("M21 42L30 29L48 23Q72 17 96 39Q65 29 51 45L36 48Z",body,2);
        part("M25 38Q62 3 96 39Q67 19 43 36L30 45Z",edge);
        part("M37 40Q63 17 96 39Q66 27 49 43Z",plate);
        glow("M44 41Q64 22 94 38Q66 29 51 43Z");
        part("M11 35L31 31L47 38L36 48L25 47Z",body,1.7);
        part("M11 35L30 32L45 38L29 36L24 41Z",plate);
        part("M20 37L29 36L37 39L29 40Z",rim);
        part("M47 32L55 29L49 35L44 36Z",deep);
        part("M52 42Q67 30 88 37Q65 32 52 44Z",rim);
        rivet(30,39,1.3);
      });
      part("M17 50L30 42L55 50L30 58Z",plate,1.4);
      bearing(31,50,8.2);
      break;

    case "saber":
      socket(38);
      part("M23 45C55 44 77 42 97 27Q87 56 28 59Z",body,1.9);
      part("M26 45Q78 43 97 27Q83 49 25 54Z",plate);
      part("M32 55Q81 48 97 27Q87 54 28 59Z",edge);
      glow("M32 51Q81 47 96 29Q83 50 30 56Z",.7);
      part("M30 46L62 42L53 46L30 50Z",deep);
      part("M15 39L26 39L38 49L27 61L25 71L19 61L21 50Z",body,1.8);
      part("M15 39L26 39L37 49L24 44L20 49ZM20 60L29 55L25 70Z",plate);
      part("M24 42L32 35L45 37L34 44L30 48Z",plate,1.4);
      glow("M29 42L34 38L43 37L32 43Z");
      part("M40 55Q83 47 97 27Q85 48 40 57Z",rim);
      part("M34 48L50 46L45 49L32 51Z",plate);
      vents(35,45,4);
      rivet(24,62);
      bearing(25,51,7.5);
      break;

    case "axe":
      socket(69);
      part("M36 42L53 31L44 18L31 14Q95 7 94 84L72 67L66 52L50 61Z",body,2);
      part("M31 14Q95 7 94 84L84 67Q84 27 31 14Z",edge);
      part("M47 19Q84 26 85 69L70 55L62 31Z",plate);
      glow("M48 18Q85 26 89 72L81 61Q76 31 48 18Z",1);
      part("M47 34L43 22L61 30L67 47L57 47Z",plate,1.4);
      part("M46 25L52 33L61 34L56 29ZM59 36L63 44L59 42L55 36Z",deep);
      part("M30 43L51 35L70 48L53 61L30 56Z",body,1.7);
      part("M30 43L51 35L43 43L32 47ZM30 56L43 56L53 61Z",plate);
      part("M39 57L59 55L49 70L26 81L34 70Z",body,2);
      part("M48 64L59 56L49 70L26 81Z",edge);
      glow("M36 72L41 61L46 60L44 66Z");
      bearing(51,49,10.3);
      rivet(35,49);
      part("M35 14Q91 8 94 84Q88 12 35 14Z",rim);
      part("M43 71L49 64L48 68Z",deep);
      rivet(70,47);
      rivet(66,39,1.3);
      rivet(47,64,1.1);
      break;

    case "saw":
      socket(39);
      // 锯齿沿履带往上、下两侧相反方向运行，链轮不随相位移动。
      for (let i=0;i<2;i++) {
        c.save();
        if (i) { c.translate(111,100); c.rotate(Math.PI); }
        for(let n=0;n<6;n++) {
          c.save();
          c.translate(25+n*9+frame*2.25,0);
          part("M0 37L9 26L8 33L11 37Z",edge,1.25);
          c.restore();
        }
        c.restore();
      }
      part("M22 36H80A14 14 0 0 1 80 64H22Z",plate,2.4);
      part("M26 39H80A11 11 0 0 1 80 61H26Z",body,1);
      glow("M30 45H81L86 50L81 55H30Z",2);
      part("M38 48L68 49V51L38 52Z",deep);
      for(let x=47;x<=70;x+=6) pair(()=>rivet(x,39,1.1));
      part("M44 43H73L68 45H43ZM44 57H73L68 55H43Z",plate);
      bearing(80,50,8);
      pair(()=>{
        part("M8 41L16 30H33L43 40L38 51H17Z",body,1.8);
        part("M8 41L16 30H33L29 35H19L15 43Z",plate);
        glow("M14 39L18 34H27L23 38Z");
        rivet(34,37);
      });
      bearing(28,50,10);
      break;

    case "hammer":
      socket(66);
      pair(()=>{
        part("M46 45V15H79V45Z",body,2);
        part("M49 34V18H54V34ZM70 34V18H75V34Z",edge,1);
        glow("M60 35V21H65V35Z",1.4);
        part("M30 14L36 8H89L95 14V26L86 32H39L30 24Z",body,2);
        part("M31 14L36 8H89L94 14L84 12H41Z",edge);
        part("M33 16L42 10L46 26L40 31L31 24ZM79 10H89L94 14V26L87 30L81 26Z",plate,1);
        part("M47 13H78L75 26H51Z",deep,1.3);
        glow("M50 16H75L73 22H52Z");
        part("M60 14H64V24H60Z",deep);
        part("M31 14L36 8H89L94 14L89 10H37Z",rim);
        vents(56,26,4);
        rivet(38,21);
        rivet(88,21);
      });
      part("M28 43L43 34H80L89 44V56L80 66H43L28 57Z",body,2);
      pair(()=>{
        part("M28 43L43 34H79L70 39L47 40L31 48Z",plate);
        glow("M71 42H79L84 47H75Z");
      });
      bearing(58,50,14);
      rivet(40,50,2);
      vents(74,48,3);
      break;

    case "lance":
      socket(49);
      pair(()=>{
        part("M17 29L50 34L98 50H26L33 44Z",body,1.5);
        part("M17 29L50 34L98 50L46 38L34 40Z",edge);
        part("M37 38L50 38L93 49L44 44Z",plate,1);
        glow("M31 45L48 43L94 50H37Z");
        part("M11 44L20 38L37 44L43 50H17Z",body,1.5);
        part("M11 44L20 38L37 44L22 42L15 46Z",plate);
      });
      pair(()=>{
        part("M40 33L98 50L62 41Z",rim);
        part("M27 31L40 34L36 36Z",deep);
        part("M29 41L47 36L40 44L32 46Z",body,1);
        rivet(36,41,1.4);
        rivet(21,42,1);
      });
      part("M12 50L23 43L49 50L23 57Z",plate,1.6);
      glow("M16 50L24 46L39 50L24 54Z",1.2);
      break;

    case "hook":
      socket(63);
      part("M20 44L58 38L68 31L63 20L80 26Q104 49 85 72Q65 93 36 77L28 83L33 60L56 71L47 74Q79 81 80 54L64 50L52 56L21 56Z",body,2);
      part("M63 20L80 26Q104 49 85 72Q73 85 51 82Q112 74 75 32Z",edge);
      part("M19 43L55 39L68 32L75 43L63 50H20Z",plate,1.4);
      part("M28 83L33 60L56 71L36 68Z",edge);
      glow("M33 62Q70 92 82 56L88 51Q85 87 44 77L41 70Z",.8);
      glow("M26 48L55 44L62 41L56 49L26 53Z",1.3);
      part("M14 41L22 39L31 46L26 60L14 57Z",body,1.6);
      part("M14 41L22 39L31 46L21 44L14 46Z",plate);
      part("M65 21Q105 46 78 77Q110 47 65 21Z",rim);
      part("M31 43L51 40L46 51L32 54Z",body,1.2);
      vents(33,44,4);
      rivet(83,60);
      rivet(73,74);
      bearing(74,43,10);
      rivet(21,49,2);
      break;

    case "disc":
      c.save();
      for (let i=0;i<4;i++) {
        part("M35 50L24 38L41 25L60 44Z",body,1.8);
        part("M28 26L43 23L37 14Q69 -7 91 27Q67 13 56 37L46 42Z",plate,1.9);
        part("M37 14Q69 -7 91 27Q69 7 42 21Z",edge);
        glow("M44 22Q66 7 89 26Q66 16 53 33Z",.8);
        part("M37 30L42 22L51 31L59 47L43 42Z",body,1.4);
        part("M37 30L42 22L46 27L40 34Z",plate);
        part("M37 14Q69 -7 91 27Q68 -4 39 17Z",rim);
        part("M28 27L42 19L40 26L33 32Z",plate,1.3);
        rivet(44,31);
        rivet(35,26,1);
        c.translate(100,0);
        c.rotate(Math.PI/2);
      }
      c.restore();
      bearing(50,50,15);
      break;

    case "aegis":
      part("M12 21L39 5L77 15L91 50L77 85L39 95L12 79Z",body,2.3);
      pair(()=>{
        part("M12 21L39 5L77 15L91 50H83L72 22L40 12L12 30Z",edge);
        glow("M15 26L40 12L72 22L83 50H77L68 27L41 18L17 33Z",1);
        part("M20 38L40 22L64 30L75 50H36Z",plate,1.8);
        part("M23 38L41 27L49 33L40 33L31 42Z",body,1);
        part("M28 41L50 32L69 44V50H21Z",body,1.5);
        part("M13 23L22 18L31 29L23 39L12 37Z",plate,1.5);
        part("M39 5L77 15L91 50L75 17L41 8Z",rim);
        part("M37 11L49 15L47 28L38 29L31 22Z",body,1.4);
        vents(37,18,3);
        rivet(21,28,2);
        rivet(64,22);
      });
      part("M20 50L44 31L67 37L83 50L67 63L44 69Z",plate,2);
      part("M21 50L45 36L69 42L81 50L69 58L45 64Z",deep);
      glow("M32 50L49 38L73 50L49 62Z");
      part("M32 50L49 38L49 50ZM49 50L73 50L49 62Z",tint);
      rivet(68,42);
      rivet(68,58);
      part("M42 50L49 44L62 50L49 56Z",rim);
      break;
  }
}
