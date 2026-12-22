import { Texture } from "pixi.js";
import { SNAKE_IDS, type SnakeId } from "../config/snakes";
import { BASE_WEAPON_IDS, EVOS, type WeaponId } from "../config/weapons";
import { drawBoss, drawCutin, drawHead, drawHull, drawOverlay, drawTurret } from "./procedural";
import { drawEnemy, drawFloorTile, drawHazardSprite, drawPickup, ENEMY_TYPES } from "./proceduralWorld";
import { assetBase } from "./assetUrl";

export class LayeredSpriteRegistry {
  textures = new Map<string, Texture>();
  source = new Map<string, "file" | "procedural">();
  images = new Map<string, CanvasImageSource>();
  private present = new Set<string>();

  async load(baseUrl = assetBase()): Promise<void> {
    this.present = await loadPresent(`${baseUrl}present.json`);
    const jobs: Promise<void>[] = [];
    for (const id of SNAKE_IDS) {
      jobs.push(this.loadOrDraw(`heads/${id}`, `${baseUrl}heads/${id}.png`, () => drawHead(id)));
      jobs.push(this.loadOrDraw(`cutins/${id}`, `${baseUrl}cutins/${id}.png`, () => drawCutin(id)));
    }
    for (const kind of ["normal", "heavy", "weapon", "ultimate"] as const) {
      jobs.push(this.loadOrDraw(`hulls/${kind}`, `${baseUrl}hulls/${kind}.png`, () => drawHull(kind)));
    }
    jobs.push(this.loadOrDraw("overlays/damage", `${baseUrl}overlays/damage.png`, () => drawOverlay("damage")));
    jobs.push(this.loadOrDraw("overlays/paralyzed", `${baseUrl}overlays/paralyzed.png`, () => drawOverlay("paralyzed")));
    const turrets: WeaponId[] = [...BASE_WEAPON_IDS, ...EVOS.map((e) => e.to)];
    for (const id of turrets) {
      jobs.push(this.loadOrDraw(`turrets/${id}`, `${baseUrl}turrets/${id}.png`, () => drawTurret(id)));
    }
    const bosses = ["beetle", "furnace", "void", "python", "abyss"];
    for (let i = 0; i < 5; i++) {
      jobs.push(this.loadOrDraw(`bosses/${bosses[i]}`, `${baseUrl}bosses/${bosses[i]}.png`, () => drawBoss(i)));
    }
    for (const type of ENEMY_TYPES) {
      jobs.push(this.loadOrDraw(`enemies/${type}`, `${baseUrl}enemies/${type}.png`, () => drawEnemy(type)));
    }
    for (const kind of ["gem", "coin", "apple", "crate"] as const) {
      jobs.push(this.loadOrDraw(`pickups/${kind}`, `${baseUrl}pickups/${kind}.png`, () => drawPickup(kind)));
    }
    for (let i = 0; i < 4; i++) {
      jobs.push(this.loadOrDraw(`floors/${i}`, `${baseUrl}floors/${i}.png`, () => drawFloorTile(i)));
    }
    for (const kind of ["boost", "cover", "vent", "gate", "tower"] as const) {
      jobs.push(this.loadOrDraw(`hazards/${kind}`, `${baseUrl}hazards/${kind}.png`, () => drawHazardSprite(kind)));
    }
    await Promise.all(jobs);
  }

  get(key: string): Texture {
    return this.textures.get(key) || Texture.WHITE;
  }

  image(key: string): CanvasImageSource | null {
    return this.images.get(key) || null;
  }

  fileKeys(): string[] {
    return [...this.source.entries()].filter(([, src]) => src === "file").map(([key]) => key);
  }

  private async loadOrDraw(key: string, url: string, draw: () => HTMLCanvasElement): Promise<void> {
    const relPng = key + ".png";
    const relWebp = key + ".webp";
    let file: { tex: Texture; image: CanvasImageSource } | null = null;
    if (this.present.has(relWebp)) file = await tryLoad(url.replace(/\.png$/, ".webp"));
    else if (this.present.has(relPng)) file = await tryLoad(url);
    if (file) {
      this.textures.set(key, file.tex);
      this.images.set(key, file.image);
      this.source.set(key, "file");
      return;
    }
    const canvas = draw();
    const tex = Texture.from(canvas);
    this.textures.set(key, tex);
    this.images.set(key, canvas);
    this.source.set(key, "procedural");
  }
}

async function loadPresent(url: string): Promise<Set<string>> {
  try {
    const res = await fetch(url);
    if (!res.ok) return new Set();
    const list = (await res.json()) as string[];
    return new Set(list);
  } catch {
    return new Set();
  }
}

async function tryLoad(url: string): Promise<{ tex: Texture; image: CanvasImageSource } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.type && !blob.type.startsWith("image/") && blob.type !== "application/octet-stream") return null;
    const bmp = await createImageBitmap(blob);
    return { tex: Texture.from(bmp), image: bmp };
  } catch {
    return null;
  }
}

export type { SnakeId };
