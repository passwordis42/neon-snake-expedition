import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { VitalVisibility, VITALS, vitalsBox } from "../gameplay/headVitals";
import type { ScreenBox } from "../gameplay/camera";
import { clamp } from "../gameplay/math";
import type { Game } from "./Game";

const BLUE = 0x53dfff, GREEN = 0x60ffac, RED = 0xff4568;
const BAR = 56;

function gauge(y:number, height:number, color:number) {
  const bar = new Sprite(Texture.WHITE);
  bar.position.set(16,y);
  bar.height = height;
  bar.tint = color;
  return bar;
}

function value(y:number, color:number) {
  const text = new Text({text:"0", resolution:2, style:{
    fontFamily:"Arial, sans-serif", fontWeight:"bold", fontSize:12, fill:color,
  }});
  text.anchor.set(1,.5);
  text.position.set(94,y);
  return text;
}

/** 单个常驻容器。缩放只影响与机体的间距，读数和刻度保持屏幕尺寸。 */
export class HeadVitals {
  readonly root = new Container();
  private visibility = new VitalVisibility();
  private shield = gauge(4,6,BLUE);
  private health = gauge(15,7,GREEN);
  private loss = gauge(15,7,0xffba67);
  private shieldText = value(7,0xb4efff);
  private hpText = value(18,0xd2ffe7);
  private cross = new Graphics().rect(6,14,3,9).rect(3,17,9,3).fill(0xffffff);
  bounds?: ScreenBox;

  constructor() {
    this.root.visible = false;
    this.root.eventMode = "none";
    const frame = new Graphics()
      .poly([0,5,5,0,98,0,98,21,93,26,0,26]).fill({color:0x050d1b,alpha:.93})
      .stroke({width:1,color:0x6883a1,alpha:.76})
      .rect(16,4,BAR,6).fill(0x18405a)
      .rect(16,15,BAR,7).fill(0x193b36)
      .poly([3,4,7.5,2.5,12,4,11,9,7.5,12,4,9]).fill(BLUE)
      .poly([5,5,7.5,4.3,10,5,9.3,8,7.5,10,5.7,8]).fill(0x142637);
    const ticks = new Graphics();
    for (let x=16+BAR/4; x<16+BAR; x+=BAR/4) {
      ticks.rect(x,4,1,6).rect(x,15,1,7);
    }
    ticks.fill({color:0x030b18,alpha:.55});
    this.root.addChild(frame,this.shield,this.loss,this.health,ticks,this.cross,this.shieldText,this.hpText);
  }

  sync(g:Game, hud:readonly ScreenBox[]) {
    this.bounds = undefined;
    this.root.visible = false;
    const r = g.run, h = r?.segs[0];
    if (!r || !h || g.range || h.hp <= 0 || (g.state !== "play" && g.state !== "pause")) return;
    const alpha = this.visibility.alpha(h,r.runT);
    if (alpha <= 0) return;
    const z = g.zoom;
    const box = vitalsBox(g.world.x+h.x*z, g.world.y+h.y*z, z, g.viewW, g.viewH,
      g.camPad,hud,g.coil.s.phase==="broken");
    this.bounds = box;
    this.root.position.set((box.left-g.world.x)/z,(box.top-g.world.y)/z);
    this.root.scale.set(box.scale/z);
    this.root.alpha = alpha;
    const low = h.hp < h.maxHp * VITALS.low;
    this.shield.width = BAR * clamp((h.shield ?? 0)/(h.shieldMax || 1),0,1);
    this.health.width = BAR * clamp(h.hp/h.maxHp,0,1);
    this.loss.width = BAR * clamp((h.hpLag ?? h.hp)/h.maxHp,0,1);
    this.health.tint = this.cross.tint = low ? RED : GREEN;
    this.shieldText.text = String(Math.ceil(h.shield ?? 0));
    this.hpText.text = String(Math.ceil(h.hp));
    this.hpText.tint = low ? 0xff8592 : 0xffffff;
    this.root.visible = true;
  }
}
