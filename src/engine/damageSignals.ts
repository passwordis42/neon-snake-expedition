import { RESTART } from "../config/segments";
import type { Game, Seg } from "./Game";

export function restartLevel(s:Seg) {
  return Math.round((s.kind==="ultimate"?RESTART.ultimate:RESTART.weapon)*100);
}

/** 按实体跟踪停机。修理、苹果、过关和无人机共用一次重启提示，换装与出售不触发。 */
export class DamageSignals {
  private down=new Map<number,string>();
  private identity(s:Seg){return s.weaponId??s.support??s.kind;}
  offline(s:Seg) { this.down.set(s.id,this.identity(s)); }
  sync(g:Game) {
    if(!g.run || g.range)return;
    for(const s of g.run.segs) if(s.paralyzed)this.offline(s);
    for(const [id,kind] of this.down) {
      const s=g.run.segs.find(s=>s.id===id);
      if(s?.paralyzed)continue;
      this.down.delete(id);
      if(!s || s.hp<=0 || this.identity(s)!==kind)continue;
      g.audio.reconnect();
      g.fxs.ring(s.x,s.y,0x91ffd9,s.radius,s.radius+16,.32,.85);
    }
  }
}

export function drawShieldBreak(g:Game,s:Seg) {
  if(!s.shieldFlash || s.shield || s.paralyzed)return;
  const t=Math.min(1,s.shieldFlash/.35), head=s.kind==="head";
  const radius=s.radius+6+(g.settings.reduceMotion?4:14*(1-t));
  const pen=g.headMark, color=head?0x98f7ff:0x929fff;
  // 蛇头六段，蛇身四段。盘踞保留独立的橙色破绽圈。
  const n=head?6:4;
  for(let i=0;i<n;i++){
    const a=s.ang+i*Math.PI*2/n, arc=Math.PI/n;
    const r=radius+(i%2?2:0);
    g.strokeArc(pen,s.x,s.y,r,a-arc*.7,a+arc*.58,{width:head?3.2:2.5,color,alpha:t});
    const b=a+arc*.58;
    pen.moveTo(s.x+r*Math.cos(b),s.y+r*Math.sin(b)).lineTo(s.x+(r-6)*Math.cos(b+.09),s.y+(r-6)*Math.sin(b+.09)).stroke({width:2,color:0xf2fcff,alpha:t});
  }
}
