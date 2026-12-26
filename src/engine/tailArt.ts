import { Texture } from "pixi.js";
import { tailCanvas, tailModel } from "../assets/tailModel";
import type { TailId } from "../gameplay/tail";
import type { Game } from "./Game";

/** 尾座与机载武器共用贴图。用挂架编号区分僚机，不能以型号为精灵键。 */
export function drawEdge(g: Game, id: TailId, x: number, y: number, a: number, len: number,
  radius: number, color: number, mount = 0, progress = 0) {
  const t = g.settings.reduceMotion ? 0 : mount ? g.run!.runT : progress;
  const phase = id === "saw" ? Math.floor(t * (mount ? 18 : 4)) % 4 : 0;
  const key = "melee/" + id + phase;
  if (!g.registry.textures.has(key)) {
    const texture = Texture.from(tailCanvas(id, phase));
    texture.source.autoGenerateMipmaps = true;
    g.registry.textures.set(key, texture);
  }
  // 刀枪随实际攻击长度伸展。重锤、盾、飞轮按命中半径缩放，余长由伸缩杆补齐。
  const { contact, halfSpan } = tailModel(id);
  const pole = id === "disc" || id === "hammer" || id === "aegis";
  // 缩小尾武本体，保持刃尖接触点，余长由纤细伸缩杆衔接。
  const scale = mount ? 1 : .72;
  const height = 100 * radius / halfSpan * scale;
  const slender = id === "saber" || id === "lance";
  const width = pole ? height : Math.min(len * 100 / contact * scale, height * (slender ? 2.55 : 1.55));
  const center = len + width * (0.5 - contact / 100);
  const dx = Math.cos(a), dy = Math.sin(a);
  const u = x + dx * center, v = y + dy * center;
  const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
  const rail = Math.max(0, center - width * 0.28);
  if (rail > 4) {
    const weight = Math.min(9, height * .16);
    // 暗色套筒、钢轨侧光和内嵌导光条。伸缩时卡箍随原脉冲位置移动。
    const band = (from:number, to:number, width:number, paint:number, offset=0) => {
      const ox=x-dy*weight*offset, oy=y+dx*weight*offset;
      g.fx.moveTo(ox+from*dx, oy+from*dy).lineTo(ox+to*dx, oy+to*dy)
        .stroke({ width:weight*width, color:paint });
    };
    band(0,rail,1,0x070e19);
    band(0,rail,.74,0x465263);
    band(0,rail,.16,0xc4d3dc,-.28);
    band(0,rail,.23,color,.06);
    if (rail > 26) {
      const at=rail*(.48 + pulse*.3);
      const r=Math.min(rail*.16, weight*.7);
      band(at-r,at+r,1.29,0x0b111b);
      band(at-r*.67,at+r*.67,1.14,0x939fab);
      band(at-r*.34,at+r*.34,1.14,0x354152);
    }
  }
  const rot = id === "disc" ? a + t * (mount ? 6 : Math.PI * 2) : a;
  g.sprites.put("melee:" + mount, key, u, v, rot, width, 1, true, height);
  g.fxs.draw("glow", "under", u, v, a, width * 1.65, radius * 4.2 * scale, color, .35 + .15 * pulse);

  // 动效不改变实际刃尖和碰撞位置。非放大版飞机保留外轮廓。
  // 白色刃尖只由长刀外三分之一的实际增伤命中触发，随刀尖而非敌人移动。
  if (id==="saber" && color===0xffffff && !mount) {
    g.fxs.draw("star","over",x+dx*len,y+dy*len,a,38,26,0xffffff,1);
    g.fxs.draw("streak","over",x+dx*len,y+dy*len,a,len/3,5,0xffffff,.95,1);
  }
  if (len < 40) return;
  if (id === "aegis" || id === "disc") {
    const angle = id === "disc" ? rot : a;
    const half = id === "disc" ? .75 : 1.04;
    const r = radius + 4 + pulse * 2;
    g.fx.moveTo(u + r * Math.cos(angle - half), v + r * Math.sin(angle - half))
      .arc(u, v, r, angle - half, angle + half).stroke({ width:2, color, alpha:.75 });
  } else {
    const at = len - width * (.09 + .23 * pulse);
    const size = 8 + 5 * pulse;
    g.fxs.draw("star", "over", x + dx * at, y + dy * at, a, size * 1.4, size, color, .75);
  }
}
