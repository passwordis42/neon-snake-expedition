/** 把偏暗的机甲原画提亮并加一圈本色轮廓光，进场时烘焙一次，战斗中零额外开销。 */

import { Texture } from "pixi.js";

export interface SkinSpec {
  /** 轮廓光颜色；不填则只提亮 */
  rim?: number;
  /** 高对比描边按轮廓向外扩展，首领外形大，描边所占比例更小。 */
  outline?: "foe" | "boss";
  /** 叠加自身的强度，0 为原样 */
  gain: number;
  /** 复用同一张原画时的整体染色 */
  tint?: number;
}

const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

function size(img: CanvasImageSource): [number, number] {
  const i = img as HTMLImageElement;
  return [i.naturalWidth || (img as HTMLCanvasElement).width || 0, i.naturalHeight || (img as HTMLCanvasElement).height || 0];
}

function layer(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

export interface Skin {
  key: string;
  tex: Texture;
  /** 轮廓留白让贴图变大，显示宽度要乘回来 */
  grow: number;
}

export class SkinShop {
  private readonly cache = new Map<string, Skin>();

  constructor(private readonly image: (key: string) => CanvasImageSource | null) {}

  get(key: string, spec: SkinSpec): Skin | null {
    const id = `skin/${key}|${spec.rim ?? ""}|${spec.gain}|${spec.tint ?? ""}` + (spec.outline ? "/" + spec.outline : "");
    const hit = this.cache.get(id);
    if (hit) return hit;
    const img = this.image(key);
    if (!img) return null;
    const [w, h] = size(img);
    if (!w || !h) return null;
    const skin = this.bake(id, img, w, h, spec);
    this.cache.set(id, skin);
    return skin;
  }

  clear(): void {
    this.cache.clear();
  }

  private bake(key: string, img: CanvasImageSource, w: number, h: number, spec: SkinSpec): Skin {
    const pad = spec.rim === undefined ? 0 : Math.ceil(Math.max(w, h) * (spec.outline === "foe" ? .11 : .06));
    const [body, gb] = layer(w, h);
    gb.drawImage(img, 0, 0, w, h);
    gb.globalCompositeOperation = "lighter";
    gb.globalAlpha = spec.gain;
    gb.drawImage(img, 0, 0, w, h);
    if (spec.tint !== undefined) {
      gb.globalCompositeOperation = "source-atop";
      gb.globalAlpha = 0.42;
      gb.fillStyle = css(spec.tint);
      gb.fillRect(0, 0, w, h);
    }
    const [out, g] = layer(w + pad * 2, h + pad * 2);
    if (spec.rim !== undefined) {
      const rim = (reach: number, color: number) => {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          g.drawImage(body, pad + Math.cos(a) * reach, pad + Math.sin(a) * reach);
        }
        g.globalCompositeOperation = "source-in";
        g.fillStyle = css(color);
        g.fillRect(0, 0, out.width, out.height);
        g.globalCompositeOperation = "source-over";
      };
      rim(pad * (spec.outline ? .73 : .62), spec.rim);
      if (spec.outline) {
        // 红色外缘加一道暗衬，让亮色地表上的小敌人也能辨认。只在首次使用时烘焙。
        const [inside, ctx] = layer(out.width, out.height);
        ctx.drawImage(out, 0, 0);
        g.clearRect(0, 0, out.width, out.height);
        rim(pad * .97, 0x350618);
        g.drawImage(inside, 0, 0);
      }
    }
    g.drawImage(body, pad, pad);
    const tex = Texture.from(out);
    tex.source.autoGenerateMipmaps = true;
    return { key, tex, grow: out.width / w };
  }
}
