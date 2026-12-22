import { Texture } from "pixi.js";
import { SNAKE_IDS, type SnakeId } from "../config/snakes";
import { BASE_WEAPON_IDS, EVOS, type WeaponId } from "../config/weapons";
import { drawBoss, drawCutin, drawHead, drawHull, drawOverlay, drawTurret } from "./procedural";
import { drawEnemy, drawFloorTile, drawHazardSprite, drawPickup, drawSegmentPart, ENEMY_TYPES } from "./proceduralWorld";
import { assetBase } from "./assetUrl";

export const V2_ENEMIES = [
  "grunt", "runner", "shooter", "splitter", "mini", "tank", "bomber", "ghost",
  "charger", "summoner", "sniperE", "worm", "goldbug", "shielder", "medicDrone", "elite_commander",
] as const;

export const V2_PICKUPS = ["apple", "xp", "coin", "crate", "relic", "portal"] as const;
export const V2_TILES = ["ch1_neon", "ch2_lava", "ch3_void", "ch4_waste"] as const;
export const V2_HAZARDS = ["barricade", "boost_pad", "lava_vent", "warp_gate", "emp_tower", "supply_station"] as const;
export const V2_SEGMENTS = ["tail_thruster", "seg_joint", "tail_neon", "tail_lava", "tail_thunder", "tail_frost", "tail_gold"] as const;
export const V3_BOSSES_P2 = ["boss_beetle_p2", "boss_furnace_p2", "boss_void_p2", "boss_mech_python_p2", "boss_abyss_eye_p2"] as const;
export const V3_PARTS = ["part_turret", "part_core", "part_shield_gen", "part_wreck"] as const;
export const V3_VFX = ["hit_spark", "explosion_ring", "coil_burst", "dash_trail", "shield_dome", "heal_pulse"] as const;
export const V3_PROPS = ["orbital_drop", "black_market"] as const;
export const V4_CUTINS = ["cutin_boss_beetle", "cutin_boss_furnace", "cutin_boss_void", "cutin_boss_mech_python", "cutin_boss_abyss_eye"] as const;
export const V4_AURAS = ["aura_frenzy", "aura_split", "aura_fortress", "aura_vamp"] as const;
export const V4_DECALS = ["decal_ch1_neon", "decal_ch2_lava", "decal_ch3_void", "decal_ch4_waste"] as const;
export const V4_PROJECTILES = ["proj_missile", "proj_blade", "proj_plasma"] as const;
export const V5_PORTRAITS = ["portrait_neon", "portrait_lava", "portrait_thunder", "portrait_frost", "portrait_gold"] as const;
export const V5_VFX_HI = ["boss_warning_emblem", "emp_shock", "fusion_burst", "overclock_wave"] as const;
export const V6_MEDALS = ["rank_s", "rank_a", "rank_b", "medal_heat10", "medal_endless", "ach_basic", "ach_build", "ach_skill", "ach_endgame", "ach_endless"] as const;
export const V7_ZONES = ["zone_combat", "zone_elite", "zone_supply", "zone_mystery"] as const;
export const V7_BANNERS = ["victory_banner", "defeat_banner"] as const;
export const V8_PROPS = ["mech_capacitor", "mech_thermal_vent", "mech_cryo_pylon", "mech_gravity_anchor"] as const;
export const V8_MEDALS = ["medal_daily"] as const;
export const V9_VFX = ["mut_emp_field", "mut_mirror_shield", "mut_split_core", "mut_berserk_overdrive"] as const;
export const V9_MEDALS = ["medal_bounty"] as const;
export const V9_CUTINS = ["evo_overdrive_banner"] as const;
export const V10_PROTO_MEDALS = ["proto_standard", "proto_coil", "proto_firepower", "proto_tactical"] as const;
export const V10_VFX = ["boss_weakpoint_reticle"] as const;

export const REQUIRED_HANDDRAWN = [
  ...V2_ENEMIES.map((id) => `enemies/${id}`),
  ...V2_PICKUPS.map((id) => `pickups/${id}`),
  ...V2_HAZARDS.map((id) => `hazards/${id}`),
  ...V2_TILES.map((id) => `tiles/${id}`),
  ...V2_SEGMENTS.map((id) => `segments/${id}`),
  ...V3_BOSSES_P2.map((id) => `bosses_p2/${id}`),
  ...V3_PARTS.map((id) => `boss_parts/${id}`),
  ...V3_VFX.map((id) => `vfx/${id}`),
  ...V3_PROPS.map((id) => `props/${id}`),
  "bg/hangar_hero",
  ...V4_CUTINS.map((id) => `boss_cutins/${id}`),
  ...V4_AURAS.map((id) => `auras/${id}`),
  ...V4_DECALS.map((id) => `decals/${id}`),
  ...V4_PROJECTILES.map((id) => `projectiles/${id}`),
  "bg/title_emblem",
  ...V5_PORTRAITS.map((id) => `portraits/${id}`),
  ...V5_VFX_HI.map((id) => `vfx_hi/${id}`),
  ...V6_MEDALS.map((id) => `medals/${id}`),
  ...V7_ZONES.map((id) => `zones/${id}`),
  ...V7_BANNERS.map((id) => `bg/${id}`),
  ...V8_PROPS.map((id) => `props/${id}`),
  ...V8_MEDALS.map((id) => `medals/${id}`),
  ...V9_VFX.map((id) => `vfx/${id}`),
  ...V9_MEDALS.map((id) => `medals/${id}`),
  ...V9_CUTINS.map((id) => `cutins/${id}`),
  ...V10_PROTO_MEDALS.map((id) => `medals/${id}`),
  ...V10_VFX.map((id) => `vfx/${id}`),
] as const;

export const CRITICAL_HOME_KEYS = [
  "bg/title_emblem",
  "bg/hangar_hero",
  ...V5_PORTRAITS.map((id) => `portraits/${id}`),
  "medals/medal_daily",
  ...V10_PROTO_MEDALS.map((id) => `medals/${id}`),
] as const;

const ALIAS: Record<string, string> = {
  "pickups/gem": "pickups/xp",
  "floors/0": "tiles/ch1_neon",
  "floors/1": "tiles/ch2_lava",
  "floors/2": "tiles/ch3_void",
  "floors/3": "tiles/ch4_waste",
  "hazards/cover": "hazards/barricade",
  "hazards/boost": "hazards/boost_pad",
  "hazards/vent": "hazards/lava_vent",
  "hazards/gate": "hazards/warp_gate",
  "hazards/tower": "hazards/emp_tower",
  "hazards/supply": "hazards/supply_station",
};

export class LayeredSpriteRegistry {
  textures = new Map<string, Texture>();
  source = new Map<string, "file" | "procedural">();
  images = new Map<string, CanvasImageSource>();
  private present = new Set<string>();
  private baseUrl = assetBase();
  criticalReady = false;
  deferredReady = false;
  private deferredPromise: Promise<void> | null = null;

  async load(baseUrl = assetBase()): Promise<void> {
    await this.loadCritical(baseUrl);
    await this.loadDeferred();
  }

  async loadCritical(baseUrl = assetBase()): Promise<void> {
    this.baseUrl = baseUrl;
    this.present = await loadPresent(`${baseUrl}present.json`);
    const jobs: Promise<void>[] = [];
    jobs.push(this.loadOptional("bg/hangar_hero", `${baseUrl}bg/hangar_hero.png`, () => drawFloorTile(0)));
    jobs.push(this.loadOptional("bg/title_emblem", `${baseUrl}bg/title_emblem.png`, () => drawFloorTile(0)));
    for (const kind of V5_PORTRAITS) {
      jobs.push(this.loadOptional(`portraits/${kind}`, `${baseUrl}portraits/${kind}.png`, () => drawHead("neon")));
    }
    jobs.push(this.loadOptional("medals/medal_daily", `${baseUrl}medals/medal_daily.png`, () => drawPickup("relic")));
    for (const kind of V10_PROTO_MEDALS) {
      jobs.push(this.loadOptional(`medals/${kind}`, `${baseUrl}medals/${kind}.png`, () => drawPickup("relic")));
    }
    for (const id of SNAKE_IDS) {
      jobs.push(this.loadOrDraw(`heads/${id}`, `${baseUrl}heads/${id}.png`, () => drawHead(id)));
    }
    await Promise.all(jobs);
    this.applyAliases();
    this.criticalReady = true;
  }

  async loadDeferred(): Promise<void> {
    if (this.deferredReady) return;
    if (this.deferredPromise) return this.deferredPromise;
    this.deferredPromise = this.loadDeferredNow();
    return this.deferredPromise;
  }

  isCombatReady(): boolean {
    return this.deferredReady;
  }

  isFullyReady(): boolean {
    return this.criticalReady && this.deferredReady;
  }

  private async loadDeferredNow(): Promise<void> {
    const baseUrl = this.baseUrl;
    const jobs: Array<() => Promise<void>> = [];
    for (const id of SNAKE_IDS) {
      jobs.push(() => this.loadOrDraw(`cutins/${id}`, `${baseUrl}cutins/${id}.png`, () => drawCutin(id)));
    }
    for (const kind of ["normal", "heavy", "weapon", "ultimate"] as const) {
      jobs.push(() => this.loadOrDraw(`hulls/${kind}`, `${baseUrl}hulls/${kind}.png`, () => drawHull(kind)));
    }
    jobs.push(() => this.loadOrDraw("overlays/damage", `${baseUrl}overlays/damage.png`, () => drawOverlay("damage")));
    jobs.push(() => this.loadOrDraw("overlays/paralyzed", `${baseUrl}overlays/paralyzed.png`, () => drawOverlay("paralyzed")));
    const turrets: WeaponId[] = [...BASE_WEAPON_IDS, ...EVOS.map((e) => e.to)];
    for (const id of turrets) {
      jobs.push(() => this.loadOrDraw(`turrets/${id}`, `${baseUrl}turrets/${id}.png`, () => drawTurret(id)));
    }
    const bosses = ["beetle", "furnace", "void", "python", "abyss"];
    for (let i = 0; i < 5; i++) {
      jobs.push(() => this.loadOrDraw(`bosses/${bosses[i]}`, `${baseUrl}bosses/${bosses[i]}.png`, () => drawBoss(i)));
    }
    for (const type of ENEMY_TYPES) {
      jobs.push(() => this.loadOrDraw(`enemies/${type}`, `${baseUrl}enemies/${type}.png`, () => drawEnemy(type)));
    }
    for (const kind of ["gem", "coin", "apple", "crate"] as const) {
      jobs.push(() => this.loadOrDraw(`pickups/${kind}`, `${baseUrl}pickups/${kind}.png`, () => drawPickup(kind)));
    }
    for (const kind of V2_PICKUPS) {
      jobs.push(() => this.loadOptional(`pickups/${kind}`, `${baseUrl}pickups/${kind}.png`, () => drawPickup(kind === "xp" ? "gem" : kind)));
    }
    for (let i = 0; i < 4; i++) {
      jobs.push(() => this.loadOrDraw(`floors/${i}`, `${baseUrl}floors/${i}.png`, () => drawFloorTile(i)));
    }
    for (let i = 0; i < V2_TILES.length; i++) {
      jobs.push(() => this.loadOptional(`tiles/${V2_TILES[i]}`, `${baseUrl}tiles/${V2_TILES[i]}.png`, () => drawFloorTile(i)));
    }
    for (const kind of ["boost", "cover", "vent", "gate", "tower"] as const) {
      jobs.push(() => this.loadOrDraw(`hazards/${kind}`, `${baseUrl}hazards/${kind}.png`, () => drawHazardSprite(kind)));
    }
    for (const kind of V2_HAZARDS) {
      const fallback = kind === "barricade" ? "cover" : kind === "boost_pad" ? "boost" : kind === "lava_vent" ? "vent" : kind === "warp_gate" ? "gate" : kind === "emp_tower" ? "tower" : "supply";
      jobs.push(() => this.loadOptional(`hazards/${kind}`, `${baseUrl}hazards/${kind}.png`, () => drawHazardSprite(fallback)));
    }
    for (const kind of V2_SEGMENTS) {
      jobs.push(() => this.loadOptional(`segments/${kind}`, `${baseUrl}segments/${kind}.png`, () => drawSegmentPart(kind === "seg_joint" ? "seg_joint" : "tail_thruster")));
    }
    for (const kind of V3_BOSSES_P2) {
      jobs.push(() => this.loadOptional(`bosses_p2/${kind}`, `${baseUrl}bosses_p2/${kind}.png`, () => drawBoss(V3_BOSSES_P2.indexOf(kind))));
    }
    for (const kind of V3_PARTS) {
      jobs.push(() => this.loadOptional(`boss_parts/${kind}`, `${baseUrl}boss_parts/${kind}.png`, () => drawPickup("crate")));
    }
    for (const kind of V3_VFX) {
      jobs.push(() => this.loadOptional(`vfx/${kind}`, `${baseUrl}vfx/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V3_PROPS) {
      jobs.push(() => this.loadOptional(`props/${kind}`, `${baseUrl}props/${kind}.png`, () => drawPickup("crate")));
    }
    for (const kind of V4_CUTINS) {
      jobs.push(() => this.loadOptional(`boss_cutins/${kind}`, `${baseUrl}boss_cutins/${kind}.png`, () => drawCutin("neon")));
    }
    for (const kind of V4_AURAS) {
      jobs.push(() => this.loadOptional(`auras/${kind}`, `${baseUrl}auras/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V4_DECALS) {
      jobs.push(() => this.loadOptional(`decals/${kind}`, `${baseUrl}decals/${kind}.png`, () => drawFloorTile(0)));
    }
    for (const kind of V4_PROJECTILES) {
      jobs.push(() => this.loadOptional(`projectiles/${kind}`, `${baseUrl}projectiles/${kind}.png`, () => drawPickup("crate")));
    }
    for (const kind of V5_VFX_HI) {
      jobs.push(() => this.loadOptional(`vfx_hi/${kind}`, `${baseUrl}vfx_hi/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V6_MEDALS) {
      jobs.push(() => this.loadOptional(`medals/${kind}`, `${baseUrl}medals/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V7_ZONES) {
      jobs.push(() => this.loadOptional(`zones/${kind}`, `${baseUrl}zones/${kind}.png`, () => drawFloorTile(0)));
    }
    for (const kind of V7_BANNERS) {
      jobs.push(() => this.loadOptional(`bg/${kind}`, `${baseUrl}bg/${kind}.png`, () => drawFloorTile(0)));
    }
    for (const kind of V8_PROPS) {
      jobs.push(() => this.loadOptional(`props/${kind}`, `${baseUrl}props/${kind}.png`, () => drawPickup("crate")));
    }
    for (const kind of V8_MEDALS) {
      if (kind === "medal_daily") continue;
      jobs.push(() => this.loadOptional(`medals/${kind}`, `${baseUrl}medals/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V9_VFX) {
      jobs.push(() => this.loadOptional(`vfx/${kind}`, `${baseUrl}vfx/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V9_MEDALS) {
      jobs.push(() => this.loadOptional(`medals/${kind}`, `${baseUrl}medals/${kind}.png`, () => drawPickup("relic")));
    }
    for (const kind of V9_CUTINS) {
      jobs.push(() => this.loadOptional(`cutins/${kind}`, `${baseUrl}cutins/${kind}.png`, () => drawCutin("neon")));
    }
    for (const kind of V10_VFX) {
      jobs.push(() => this.loadOptional(`vfx/${kind}`, `${baseUrl}vfx/${kind}.png`, () => drawPickup("relic")));
    }
    const batch = 8;
    for (let i = 0; i < jobs.length; i += batch) {
      await Promise.all(jobs.slice(i, i + batch).map((job) => job()));
      await idleYield();
    }
    this.applyAliases();
    this.deferredReady = true;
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

  hasFile(key: string): boolean {
    return this.source.get(key) === "file";
  }

  private applyAliases(): void {
    for (const [from, to] of Object.entries(ALIAS)) {
      if (this.source.get(to) === "file") {
        const tex = this.textures.get(to);
        const img = this.images.get(to);
        if (tex && img) {
          this.textures.set(from, tex);
          this.images.set(from, img);
          this.source.set(from, "file");
        }
      }
    }
  }

  private presentHas(rel: string): boolean {
    return this.present.has(rel) || this.present.has(`webp/${rel}`);
  }

  private fileUrl(baseUrl: string, rel: string): string {
    if (this.present.has(rel)) return `${baseUrl}${rel}`;
    if (this.present.has(`webp/${rel}`)) return `${baseUrl}webp/${rel}`;
    return `${baseUrl}${rel}`;
  }

  private async loadOptional(key: string, url: string, draw: () => HTMLCanvasElement): Promise<void> {
    const relPng = key + ".png";
    const relWebp = key + ".webp";
    if (!this.presentHas(relWebp) && !this.presentHas(relPng)) return;
    await this.loadOrDraw(key, url, draw);
  }

  private async loadOrDraw(key: string, url: string, draw: () => HTMLCanvasElement): Promise<void> {
    const relPng = key + ".png";
    const relWebp = key + ".webp";
    const alias = ALIAS[key];
    const baseUrl = url.slice(0, url.lastIndexOf(key));
    let file: { tex: Texture; image: CanvasImageSource } | null = null;
    if (this.presentHas(relWebp)) file = await tryLoad(this.fileUrl(baseUrl, relWebp));
    else if (this.presentHas(relPng)) file = await tryLoad(this.fileUrl(baseUrl, relPng));
    else if (alias) {
      if (this.presentHas(alias + ".webp")) file = await tryLoad(this.fileUrl(baseUrl, alias + ".webp"));
      else if (this.presentHas(alias + ".png")) file = await tryLoad(this.fileUrl(baseUrl, alias + ".png"));
    }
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

async function idleYield(): Promise<void> {
  await new Promise<void>((resolve) => {
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
    if (typeof ric === "function") ric(() => resolve(), { timeout: 48 });
    else setTimeout(resolve, 0);
  });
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
