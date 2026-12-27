/** 逐帧声明式精灵：每帧按键登记要画的，没登记的回收复用，不反复创建和销毁。 */

import { Sprite, Texture, type Container } from "pixi.js";

interface Entry {
  sp: Sprite;
  stamp: number;
}

export class SpriteBook {
  private readonly live = new Map<string, Entry>();
  private readonly free: Sprite[] = [];
  private readonly ids = new WeakMap<object, number>();
  private nextId = 1;
  private stamp = 0;
  opacity = 1;

  constructor(private readonly layer: Container, private readonly texture: (key: string) => Texture) {}

  get size(): number {
    return this.live.size;
  }

  /** 没有自带编号的对象（掉落物、一次性特效）用它当键，移动时不会换成新精灵。 */
  idOf(o: object): number {
    let id = this.ids.get(o);
    if (!id) this.ids.set(o, (id = this.nextId++));
    return id;
  }

  begin(): void {
    this.stamp++;
  }

  /** pixels 为 true 时 size 是显示宽度，否则是缩放倍率 */
  put = (key: string, tex: string, x: number, y: number, rot: number, size = 0.55, alpha = 1, pixels = false, sizeH?: number): void => {
    const t = this.texture(tex);
    let e = this.live.get(key);
    if (!e) {
      const sp = this.free.pop() || new Sprite({ anchor: 0.5 });
      this.layer.addChild(sp);
      this.live.set(key, (e = { sp, stamp: 0 }));
    }
    e.stamp = this.stamp;
    const sp = e.sp;
    if (sp.texture !== t) sp.texture = t;
    sp.position.set(x, y);
    sp.rotation = rot;
    if (pixels) sp.scale.set(size / t.orig.width, (sizeH ?? size) / t.orig.height);
    else sp.scale.set(size);
    sp.alpha = alpha * this.opacity;
  };

  end(): void {
    for (const [key, e] of this.live) {
      if (e.stamp === this.stamp) continue;
      this.live.delete(key);
      this.layer.removeChild(e.sp);
      e.sp.texture = Texture.EMPTY;
      this.free.push(e.sp);
    }
  }
}
