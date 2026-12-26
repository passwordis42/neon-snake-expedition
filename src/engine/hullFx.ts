import { copyCount } from "../gameplay/armament";
import { RARITY } from "../config/perks";
import type { Game, Seg } from "./Game";

type Action = "upgrade" | "merge" | "grow";
type Fit = { from?:Seg["grade"]; mods?:Seg["mods"]; id:number; weapon:Seg["weaponId"]; lv:number; grade:number; age:number; action:Action };
type Break = { x:number; y:number; age:number; angle:number; detached:boolean };

const metal=[0x445774,0x8c9cb1,0xff8440,0x536984];
const colors=RARITY.map(r=>parseInt(r.color.slice(1),16));

/** 装配跟随蛇节 ID 而非世界坐标。商店、选卡、地图飞行和暂停都不消耗装配时间。 */
export class HullFx {
  private fits=new Map<number,Fit>();
  private debris:Break[]=[];

  reset() {
    this.fits.clear();
    this.debris=[];
  }

  undo(segs:Seg[]) {
    for(const [id,fx] of this.fits) {
      const seg=segs.find(s=>s.id===id);
      if(!seg || fx.weapon!==seg.weaponId || fx.lv!==seg.weaponLv || fx.grade!==(seg.grade??0) || (fx.action==="upgrade" && fx.mods!==seg.mods)) this.fits.delete(id);
    }
  }

  assemble(s:Seg,action:Action,from?:Seg["grade"]) {
    const previous=this.fits.get(s.id);
    if (previous?.action==="merge" && previous.weapon===s.weaponId && action==="upgrade") {
      action="merge";
      from=previous.from;
    }
    this.fits.set(s.id,{id:s.id,weapon:s.weaponId,lv:s.weaponLv,grade:s.grade??0,mods:s.mods,age:0,action,from});
  }

  /** 装甲锁扣合上的一刻换成升阶后的机体。换装动作不影响结算中的实际品质。 */
  displayGrade(s:Seg) {
    const fit=this.fits.get(s.id);
    return fit?.action==="merge" && fit.weapon===s.weaponId && fit.grade===s.grade && fit.age<.36
      ? fit.from??s.grade : s.grade;
  }

  break(g:Game,s:Seg) {
    this.fits.delete(s.id);
    const detached=s.kind==="normal" || s.kind==="heavy";
    if(this.debris.length>=8) this.debris.shift();
    this.debris.push({x:s.x,y:s.y,age:0,angle:s.ang,detached});
    g.fxs.explosion(s.x,s.y,detached?49:57,0xff561f,0xffc35f,g.settings.reduceMotion?.43:.92);
  }

  tick(g:Game,dt:number) {
    if (!g.run || g.state!=="play" || g.flight.active || g.bossCutin) return;
    for (const [id,fx] of this.fits) {
      fx.age+=dt;
      if(fx.age>.8 || !g.run.segs.some(s=>s.id===id && s.weaponId===fx.weapon)) this.fits.delete(id);
    }
    for (let i=this.debris.length-1;i>=0;i--) {
      const b=this.debris[i];
      const before=b.age;
      b.age+=dt;
      if(b.age>.76) this.debris.splice(i,1);
      else if(before<.13 && b.age>=.13 && !g.settings.reduceMotion) {
        const dx=Math.cos(b.angle)*12,dy=Math.sin(b.angle)*12;
        g.fxs.sparks(b.x-dx,b.y-dy,0xffd596,7,174);
        g.fxs.smoke(b.x-dx,b.y-dy,0x302637,4,32,.53,1);
      }
    }
  }

  part(g:Game,x:number,y:number) {
    // 蓝晶外加一对金属卡脚，和生长条的配色一致。
    for(const d of [-1,1]) {
      g.fx.moveTo(x+3*d,y-8*d).lineTo(x+8*d,y-3*d).lineTo(x+8*d,y+2*d).stroke({width:2,color:0x71ffe1,alpha:.92});
    }
  }

  draw(g:Game) {
    if(!g.run) return;
    const pen=g.headMark, calm=g.settings.reduceMotion;
    for(const s of g.run.segs) {
      const fit=this.fits.get(s.id);
      if(s.kind==="weapon" && !s.paralyzed) {
        // 支架上的双侧锁扣显示品质，背部小铆钉数表示合成进度。
        const f=Math.cos(s.ang), h=Math.sin(s.ang), color=colors[s.grade??0];
        const pair=s.weaponId && !s.trial && (s.grade??0)<3 && copyCount(g.run.segs,s.weaponId,s.grade)===2;
        for(const d of [-1,1]) {
          const x=s.x-h*d*16,y=s.y+f*d*16;
          pen.moveTo(x-f*6,y-h*6).lineTo(x+f*4,y+h*4).stroke({color:0x091623,width:5});
          pen.moveTo(x-f*5,y-h*5).lineTo(x+f*3,y+h*3).stroke({color,width:2});
          if(pair) pen.circle(x-f*9,y-h*9,1.8).fill({color});
        }
      }
      if(!fit || fit.age===0) continue;
      const merge=fit.action==="merge", k=fit.age/.8;
      const tone=fit.action==="grow"?0x6cffe7:s.kind==="ultimate"?0xffe35c:colors[fit.grade];
      const travel=Math.max(0,1-k/.55)**2, fade=Math.min(1,k*10,(1-k)*4);
      // 三片武器虚影向轴座归位，随后两侧锁扣压合，焊点迸火。没有全屏蒙层。
      if(merge && s.weaponId && !calm && k<.55) {
        const source=g.registry.turret(s.weaponId,fit.from);
        for(let i=0;i<3;i++) {
          const a=s.ang+2.094*i-travel*.84, r=13+travel*55;
          const x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r;
          const alpha=Math.min(fade,travel*10);
          g.sprites.put("forge"+s.id+"-"+i,source.key,x,y,s.aim+travel*(i-1),27*source.size,alpha*.9,true);
          g.fxs.draw("streak","over",x,y,a,23,5,tone,alpha,.15);
        }
      }
      for(const d of [-1,1]) {
        const a=s.ang+(d===1?1:-1)*Math.PI/2;
        const c=Math.cos(a),f=Math.sin(a);
        const dist=17+(calm?0:travel*(merge?32:17));
        const x=s.x+c*dist,y=s.y+f*dist;
        const rail=(color:number,width:number)=>pen.moveTo(x+f*13-c*6,y-c*13-f*6)
          .lineTo(x+f*8,y-c*8).lineTo(x-f*8,y+c*8).lineTo(x-f*13-c*6,y+c*13-f*6)
          .stroke({color,width,alpha:fade});
        rail(0x101c33,7);rail(tone,4);rail(0xffffff,1.3);
        if(k>.44 && k<.86) {
          const t=(k-.44)/.42;
          g.fxs.draw("star","over",x,y,a+t,26,19,tone,Math.sin(t*Math.PI));
          if (!calm) for(let j=-2;j<=2;j++){
            const angle=a+j*.55, len=t*(j%2?22:32);
            pen.moveTo(x+Math.cos(angle)*len,y+Math.sin(angle)*len)
              .lineTo(x+Math.cos(angle)*(len+7),y+Math.sin(angle)*(len+7)).stroke({width:2,color:tone,alpha:1-t});
          }
        }
      }
    }
    for(const b of this.debris){
      const t=b.age/.76, alpha=1-t*t;
      for(let j=0;j<(calm?3:10);j++) {
        const a=b.angle+j*2.4, radius=14+(calm?8:(1-(1-t)**3)*(30+(j%4)*12));
        const x=b.x+Math.cos(a)*radius,y=b.y+Math.sin(a)*radius+(calm?0:29*t*t);
        const roll=a+(j%2?1:-1)*t*6, c=Math.cos(roll), f=Math.sin(roll);
        const width=(j%3+3)*(1-.5*t);
        pen.moveTo(x-c*width,y-f*width).lineTo(x-f*width,y+c*width)
          .lineTo(x+c*width*2,y+f*width*2).lineTo(x+f*width*.4,y-c*width*.4).closePath()
          .fill({color:metal[j%4],alpha});
        pen.moveTo(x-f*width,y+c*width).lineTo(x+c*width*2,y+f*width*2)
          .stroke({width:1.5,color:b.detached?0xffbd65:0xff6055,alpha});
      }
    }
  }
}
