import type { Game, Seg } from "./Game";
import type { ScreenBox } from "../gameplay/camera";
import { clamp } from "../gameplay/math";

const LIFE = 1.15, PULSE = .36, STACK = .28, LIMIT = 4;
type Hit = { part: Seg; at: number; shield: number; hp: number; broken: boolean; down: boolean };

// 特效贴着命中节的外缘。蓝弧向外散开，红色尖角向内收，不遮住机体。
function drawPulse(g:Game, hit:Hit, age:number) {
  const {x,y,radius}=hit.part, pen=g.headMark, px=1/g.zoom;
  const alpha=1-age/PULSE, motion=g.settings.reduceMotion ? 0 : alpha*alpha;
  // 破盾已有 drawShieldBreak 的碎片。脱落或停机的节不再绘制碎片，补两道短弧。
  if(hit.shield && (!hit.broken || hit.down)) {
    const r=radius+(9-6*motion)*px, span=hit.broken ? .34 : .9;
    for(const a of [-Math.PI/2,Math.PI/2]) {
      g.strokeArc(pen,x,y,r,a-span,a+span,{width:2.5*px,color:0x55e5ff,alpha});
    }
  }
  if(hit.hp) {
    const inner=radius+(1+5*motion)*px, outer=inner+8*px, half=3*px;
    const count=g.fxs.density<.5 ? 2 : 4;
    for(let i=0;i<count;i++) {
      const a=Math.PI/4+i*2*Math.PI/count, c=Math.cos(a), s=Math.sin(a);
      pen.moveTo(x+inner*c,y+inner*s)
        .lineTo(x+outer*c-half*s,y+outer*s+half*c)
        .lineTo(x+outer*c+half*s,y+outer*s-half*c).closePath();
    }
    pen.fill({color:0xff405f,alpha});
  }
}

function amount(n: number) {
  // 只对显示值取整，微量扣减不能显示成 -0。
  return n < .05 ? "<0.1" : String(Math.round(n * 10) / 10);
}

function intersects(a: ScreenBox, b: ScreenBox) {
  return a.left < b.right+2 && a.right > b.left-2 && a.top < b.bottom+2 && a.bottom > b.top-2;
}

// 固定屏幕尺寸，避开蛇头、随身血条和先显示的受击数字。
function place(x:number, y:number, gap:number, height:number, width:number, g:Game, busy:ScreenBox[], head:boolean) {
  const cx = clamp(x, width/2+3, g.viewW-width/2-3);
  const offsets = [[cx,y-gap-height],[cx,y+gap],[x-gap-width/2,y-height/2],
    [x+gap+width/2,y-height/2],[cx,y-gap-height-24],[cx,y+gap+24]];
  const bars = head && g.headVitals.bounds;
  if (bars) {
    const top = (bars.top+bars.bottom-height)/2;
    offsets.unshift([bars.right+4+width/2,top],[bars.left-4-width/2,top]);
  }
  for (const [mid,dy] of offsets) {
    const left=Math.round(mid-width/2), top=Math.round(dy);
    const box={ left, top, right:left+width, bottom:top+height };
    if (left<2 || top<2 || box.right>g.viewW-2 || box.bottom>g.viewH-2 ||
        busy.some(b=>intersects(b,box)) || g.fieldMarkers.hudBounds.some(b=>intersects(b,box))) continue;
    return box;
  }
}

/** 蛇身受击独立于对敌伤害飘字，避免相互合并。只暂存真实扣减，不写入断点。 */
export class SegmentHits {
  private hits: Hit[] = [];
  private labels: HTMLDivElement[] = [];

  clear() {
    this.hits.length=0;
    for(const label of this.labels) label.hidden=true;
  }

  record(part:Seg, at:number, shield:number, hp:number) {
    if (shield<=0 && hp<=0) return;
    const i=this.hits.findIndex(e=>e.part===part);
    const last=i>=0 ? this.hits.splice(i,1)[0] : undefined;
    if (last && at-last.at<=STACK) {
      shield+=last.shield;
      hp+=last.hp;
    }
    // 范围攻击常同时扫过数节。先给蛇头排位，后来的蛇身数字不能挤掉它。
    const index = this.hits[0]?.part.kind==="head" ? 1 : 0;
    this.hits.splice(index,0,{part,at,shield,hp,broken:shield>0 && !part.shield,down:part.kind!=="head" && part.hp<=0});
    if(this.hits.length>LIMIT) this.hits.pop();
  }

  draw(g:Game, layer:HTMLElement) {
    if (!this.hits.length) return;
    const r=g.run;
    if (!r || g.range || (g.state!=="play" && g.state!=="dying")) { this.clear(); return; }
    const effects=g.settings.hitFeedback==="fx";
    for(let i=this.hits.length-1; i>=0; i--) {
      if(r.runT-this.hits[i].at >= (effects ? PULSE : LIFE)) this.hits.splice(i,1);
    }
    if(effects) {
      for(const label of this.labels) label.hidden=true;
      for(const hit of this.hits) drawPulse(g,hit,r.runT-hit.at);
      return;
    }
    const z=g.zoom, h=r.segs[0];
    const hx=g.world.x+h.x*z, hy=g.world.y+h.y*z, hr=h.radius*z+3;
    const busy:ScreenBox[]=[{left:hx-hr,top:hy-hr,right:hx+hr,bottom:hy+hr}];
    if(g.headVitals.bounds) busy.push(g.headVitals.bounds);
    let used=0;
    for (const hit of this.hits) {
      const s=hit.part, age=r.runT-hit.at, x=g.world.x+s.x*z, y=g.world.y+s.y*z;
      if(x<0 || x>g.viewW || y<0 || y>g.viewH) continue;
      const radius=s.radius*z+4;
      if(age<.5) {
        const color=hit.hp>0 ? 0xff5672 : 0x55e5ff;
        g.headMark.circle(s.x,s.y,radius/z).stroke({width:2/z,color,alpha:1-age*2});
      }
      const nums=g.settings.dmgNumbers;
      const height=hit.shield && hit.hp ? 40 : 20;
      // 用蛇头半径留出纵向间距，蛇节跟到头侧时数字不会突然跳到左边。
      const gap=Math.max(radius+3,hr+4);
      const box=place(x,y,gap,height,nums?(hit.broken || hit.down ? 80 : 64):40,g,busy,s===h);
      if(!box) continue;
      busy.push(box);
      let label=this.labels[used++];
      if(!label) {
        label=document.createElement("div");
        label.className="seg-loss";
        label.append(document.createElement("span"),document.createElement("span"));
        layer.append(label);
        this.labels.push(label);
      }
      const sh=label.children[0], hp=label.children[1];
      const shieldText=hit.shield ? (hit.broken?"破盾":"盾")+(nums?" −"+amount(hit.shield):"") : "";
      const lost=hit.down ? (s.kind==="heavy" || s.kind==="normal" ? "碎裂" : "停机") : "血";
      const hpText=hit.hp ? lost+(nums?" −"+amount(hit.hp):"") : "";
      if(sh.textContent!==shieldText) sh.textContent=shieldText;
      if(hp.textContent!==hpText) hp.textContent=hpText;
      label.classList.toggle("head-loss",s===h);
      label.hidden=false;
      label.style.width=(box.right-box.left)+"px";
      label.style.opacity=String(Math.min(1,(LIFE-age)*4));
      label.style.transform="translate("+box.left+"px,"+box.top+"px)";
    }
    for(let i=used;i<this.labels.length;i++) this.labels[i].hidden=true;
  }
}
