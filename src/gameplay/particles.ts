import { PERF_CAPS } from "../config/r5";

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: number;
  size: number;
  alive: boolean;
}

export class ParticlePool {
  readonly cap: number;
  readonly slots: Particle[];

  constructor(cap: number = PERF_CAPS.particles) {
    this.cap = Math.min(PERF_CAPS.particles, Math.max(1, cap));
    this.slots = Array.from({ length: this.cap }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      color: 0xffffff,
      size: 2,
      alive: false,
    }));
  }

  get length(): number {
    let n = 0;
    for (const p of this.slots) if (p.alive) n++;
    return n;
  }

  spawn(x: number, y: number, vx: number, vy: number, life: number, color: number, size: number): Particle | null {
    let slot = this.slots.find((p) => !p.alive);
    if (!slot) {
      slot = this.slots[0];
      let oldest = slot.life;
      for (const p of this.slots) {
        if (p.life < oldest) {
          oldest = p.life;
          slot = p;
        }
      }
    }
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.life = life;
    slot.max = life;
    slot.color = color;
    slot.size = size;
    slot.alive = true;
    return slot;
  }

  tick(dt: number): void {
    for (const p of this.slots) {
      if (!p.alive) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) p.alive = false;
    }
  }

  forEachAlive(fn: (p: Particle) => void): void {
    for (const p of this.slots) if (p.alive) fn(p);
  }

  clear(): void {
    for (const p of this.slots) p.alive = false;
  }
}

export interface DamageFloat {
  x: number; y: number; text: string; t: number; color: string; scale: number;
  burst?: { hits:number; damage:number };
}

/** 同一爆区的地雷、破片和殉爆合并为一条。窗口从第一击开始，持续输出不会无限续期。 */
export function mergeBlastFloat(floats:DamageFloat[], x:number, y:number, damage:number) {
  const near = floats.find(f=>f.burst && f.t>.46 && (x-f.x)**2+(y-f.y)**2<=160**2);
  if (near?.burst) {
    near.burst.damage+=damage;
    near.burst.hits++;
    near.text=`${Math.round(near.burst.damage)} · ${near.burst.hits}击`;
    return;
  }
  floats.push({x,y,text:String(Math.round(damage)),color:"#ffda83",scale:1,t:.7,burst:{hits:1,damage}});
  if(floats.length>40) floats.shift();
}

export function mergeFloats(
  floats: DamageFloat[],
  x: number,
  y: number,
  value: number,
  color: string,
  scale: number,
): void {
  const hit = floats.find((f) => !f.burst && Math.abs(f.x - x) < 10 && Math.abs(f.y - y) < 10 && f.t > 0.45);
  if (hit) {
    const prev = Number(hit.text) || 0;
    hit.text = String(Math.round(prev + value));
    hit.scale = Math.max(hit.scale, scale);
    hit.color = color === "#ffe27a" || hit.color === "#ffe27a" ? "#ffe27a" : hit.color;
    hit.t = Math.max(hit.t, 0.55);
    return;
  }
  floats.push({ x, y, text: String(Math.round(value)), t: 0.7, color, scale });
  if (floats.length > 40) floats.shift();
}
