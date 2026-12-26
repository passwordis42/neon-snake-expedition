import { RARITY } from "../config/perks";
import type { WeaponId } from "../config/weapons";
import type { Tier } from "../gameplay/weaponMods";

// 炮口、轴座、翼刃仍按原图 96 单位对齐。只在四边扩出空间给新增的实体装甲。
export const GRADE_PADDING = 120/96;
type Plating = Exclude<Tier,0>;
type Path = number[];
const alloys = {
  1: { shade:"#123755", mid:"#1179ac", rim:"#baf7ff", strip:"#0dcaff", rgb:[.21,.79,1] },
  2: { shade:"#361466", mid:"#7934c6", rim:"#f5d7ff", strip:"#d564ff", rgb:[.70,.32,1] },
  3: { shade:"#562411", mid:"#c26a10", rim:"#fff5b1", strip:"#ffb316", rgb:[1,.65,.13] },
} as const;

/** 保留原武器的弹头、能源和磨损纹理，只改变中性金属的表面材质。 */
function anodize(ctx:CanvasRenderingContext2D,tier:Plating) {
  const layer=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
  const rgb=alloys[tier].rgb, data=layer.data;
  for(let i=0;i<data.length;i+=4) {
    if(data[i+3]<8) continue;
    const hi=Math.max(data[i],data[i+1],data[i+2]);
    const lo=Math.min(data[i],data[i+1],data[i+2]);
    if(hi<21 || hi-lo>63) continue;
    const mix=Math.max(0,1-(hi-lo)/64)*(.61+tier*.08);
    const light=Math.min(1,hi/190),value=hi*(1.42+light*.1);
    for(let k=0;k<3;k++) {
      const metal=value*rgb[k]+Math.max(0,hi-145)*1.45;
      data[i+k]+=(metal-data[i+k])*mix;
    }
  }
  ctx.putImageData(layer,0,0);
}

/** 按型号和品质惰性烘焙。下列坐标以炮座中心为原点，正 X 指向炮口。 */
export function plateWeapon(id:WeaponId,tier:Plating,image:CanvasImageSource) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=240;
  const ctx=canvas.getContext("2d")!;
  ctx.translate(120,120);
  ctx.scale(2,2);
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(image,-48,-48,96,96);
  // 回旋刃的银色刃口是运动中的识别点，品质色留在轴爪、翼尖与副刃上。
  if (id !== "blade") anodize(ctx,tier);
  const {shade,mid,rim,strip}=alloys[tier];
  const glow=RARITY[tier].color;
  const epic=tier>=2,royal=tier===3;
  ctx.lineJoin="round";
  const line=(p:Path,color:string,w:number)=>{
    ctx.beginPath();ctx.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2) ctx.lineTo(p[i],p[i+1]);
    ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
  };
  const panel=(p:Path)=>{
    const ys=p.filter((_,i)=>i%2);
    const steel=ctx.createLinearGradient(0,Math.min(...ys),0,Math.max(...ys));
    steel.addColorStop(0,rim);steel.addColorStop(.17,glow);steel.addColorStop(.32,mid);
    steel.addColorStop(.56,shade);steel.addColorStop(.85,mid);steel.addColorStop(1,rim);
    ctx.beginPath();ctx.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2) ctx.lineTo(p[i],p[i+1]);
    ctx.closePath();ctx.fillStyle=steel;ctx.fill();
    ctx.strokeStyle="#06121e";ctx.lineWidth=2.5;ctx.stroke();
    line(p.slice(0,6),rim,1.5);
  };
  const lamp=(p:Path,w=4)=>{
    line(p,"#081229",w+3);
    ctx.shadowColor=strip;ctx.shadowBlur=7;
    line(p,strip,w+1);ctx.shadowBlur=0;line(p,rim,w*.47);
  };
  const mirror=(draw:()=>void)=>{
    for(const side of [1,-1]) {ctx.save();ctx.scale(1,side);draw();ctx.restore();}
  };
  const spin=(n:number,start:number,draw:()=>void)=>{
    for(let i=0;i<n;i++) {ctx.save();ctx.rotate(start+i*2*Math.PI/n);draw();ctx.restore();}
  };
  const bolt=(x:number,y:number,r:number)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle="#091322";ctx.fill();
    ctx.lineWidth=1.6;ctx.strokeStyle=rim;ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,r*.52,0,2*Math.PI);ctx.fillStyle=strip;ctx.fill();
  };
  // 成对的肩甲沿每款武器现有的受力面布置。使用不同翼根、倾角、翼尖和长度。
  const rail=(x:number,y:number,length:number,sweep:number,width:number)=>{
    ctx.save();ctx.translate(x,y);
    const l=length,h=width;
    if(epic) {
      const dx=sweep,dy=royal?22:14;
      panel([0,2,l*.82,4,l*.6+dx,h+dy-4,l*.17+dx,h+dy,l*.1+dx,h+dy-5]);
      lamp([l*.56,h-1,l*.32+dx,h+dy-5],3.5);
      if(royal) {
        panel([l*.64,h-3,l,h*.4,l+dx*.32,h+10,l*.45+dx*.6,h+17]);
        line([l*.68,h+4,l+dx*.32,h+10],rim,2.4);
      }
    }
    panel([0,3,6,0,l-6,0,l,h*.4,l-6,h,3,h]);
    lamp([6,h*.55,l-9,h*.55],Math.min(h*.39,5));
    bolt(l-6,h*.45,2.9);
    ctx.restore();
  };
  const crown=(x:number,y:number,r:number)=>{
    ctx.save();ctx.translate(x,y);
    if(royal) {
      panel([-r*1.75,0,-r*.4,-r,r*.8,-r*.72,r*1.5,0,r*.8,r*.72,-r*.4,r]);
      lamp([-r,0,-r*.42,0],3);
    }
    bolt(0,0,r*(epic?.78:.6));
    ctx.restore();
  };

  switch(id) {
    case "blade":
      spin(4,0,()=>{
        panel([-7,-11,-9,-24,-4,-28,1,-23,4,-15]);
        lamp([-4,-23,-2,-16],3.6);
        if(epic) {
          panel([-11,-22,-19,-24,-31,-19,-23,-15,-15,-13]);
          line([-29,-19,-21,-21,-15,-19],rim,2.4);
        }
        if(royal) {
          panel([1,-28,11,-37,22,-38,14,-34,8,-23]);
          lamp([6,-28,10,-33,16,-36],3.6);
        }
      });
      break;
    case "mine":
      spin(4,Math.PI*.25,()=>{
        const x=royal?54:epic?48:41;
        panel([16,-8,x-8,-11,x,-5,x,6,x-8,10,17,7]);
        lamp([24,0,x-5,0],5);
        if(epic) bolt(x-5,0,4);
      });
      if(royal) spin(4,0,()=>lamp([38,-7,38,7],4));
      break;
    case "shockwave":
      spin(2,Math.PI/2,()=>{
        panel([15,-9,32,-12,epic?47:39,0,32,12,15,9]);
        lamp([23,-5,32,0,23,5],4);
        if(epic) {
          panel([26,-24,37,-20,royal?55:46,0,37,20,26,24,38,0]);
          line([31,-21,royal?52:44,0,31,21],rim,3);
        }
      });break;
    case "plasma":
      spin(4,Math.PI/4,()=>{
        const x=royal?54:epic?47:40;
        panel([21,-13,35,-16,x,-6,x,7,35,16,21,13,28,0]);
        lamp([30,-10,x-5,0,30,10],4);
        if(royal) bolt(41,0,5);
      });break;
    case "boomerang":
      mirror(()=>{
        panel([-17,4,3,6,17,15,14,28,-3,17,-21,13]);
        lamp([-13,9,1,12,10,19],4);
        if(epic) {
          const tip=royal?-44:-30;
          panel([5,16,14,28,-9,39,tip,42,-17,31]);
          lamp([5,25,-6,32,tip+9,39],3.6);
        }
      });break;
    case "laser":
      mirror(()=>{
        rail(-29,13,30,-18,10);
        if(epic) {
          panel([-8,14,6,11,royal?44:30,22,-12,23]);
          lamp([-4,17,royal?32:18,20],3);
        }
      });break;
    case "tesla":
      mirror(()=>{
        rail(-39,10,24,-7,11);
        panel([-20,21,-12,17,-2,20,1,34,-20,35]);
        lamp([-14,24,-6,30],4);
        if(royal) bolt(5,32,7);
      });break;
    case "flamer":
      mirror(()=>{
        rail(-38,20,38,6,13);
        if(epic) {
          panel([3,8,15,11,31,royal?37:27,9,23]);
          lamp([11,15,25,royal?31:24],3);
        }
      });break;
    case "missile":
      mirror(()=>rail(-42,14,34,-6,14));crown(-10,0,8);break;
    case "shotgun":
      mirror(()=>{ctx.rotate(.19);rail(-36,19,28,-12,12);});
      if(epic) crown(-18,0,8);break;
    case "blaster":
      mirror(()=>{
        rail(-30,14,41,-14,12);
        if(royal) lamp([14,14,28,11],4);
      });break;
    case "sniper":
      mirror(()=>{
        rail(-44,10,31,-5,10);
        if(epic) panel([-18,5,19,6,royal?35:23,13,-13,14]);
        if(royal) lamp([-7,10,23,10],3);
      });break;
    case "poison":
      mirror(()=>rail(-30,13,32,12,12));if(royal)crown(-32,0,8);break;
    case "frost":
      mirror(()=>{
        rail(-41,14,26,8,12);
        if(epic) {
          panel([-13,16,6,17,royal?41:28,31,2,27]);
          lamp([-4,21,royal?31:18,27],3.8);
        }
      });break;
    case "kite":
      spin(2,Math.PI/2,()=>{
        panel([18,-8,32,-17,45,0,32,17,18,8]);
        lamp([26,-7,36,0,26,7],3.8);
        if(epic) {
          panel([28,-12,27,-26,royal?53:43,-36,41,-19]);
          panel([28,12,27,26,royal?53:43,36,41,19]);
        }
      });break;
    case "swift":
      mirror(()=>rail(-36,8,24,-18,10));if(royal)crown(-8,0,7);break;
    case "maul":
      mirror(()=>rail(-39,16,32,-15,11));if(epic)crown(-10,0,8);break;
    case "sawwing":
      mirror(()=>rail(-39,18,25,-10,10));if(royal)crown(-16,0,6);break;
    case "kestrel":
      mirror(()=>rail(-29,12,36,-24,11));if(royal)crown(-14,0,7);break;
    case "harrier":
      mirror(()=>{
        rail(-39,20,28,-9,11);
        if(epic) lamp([0,25,15,25],3.5);
      });break;
  }
  return canvas;
}
