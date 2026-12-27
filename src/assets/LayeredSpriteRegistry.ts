import { drawOrbitBlade } from "./orbitBlade";
import { Texture } from "pixi.js";
import { GRADE_PADDING, plateWeapon } from "./weaponGrade";
import type { Tier } from "../gameplay/weaponMods";
import { SNAKE_IDS, type SnakeId } from "../config/snakes";
import { BASE_WEAPON_IDS, EVOS, isAirborne, type WeaponId } from "../config/weapons";
import { drawBoss, drawCutin, drawDeployedMine, drawHead, drawHull, drawOverlay, drawTurret } from "./procedural";
import { drawEnemy, drawFloorTile, drawHazardSprite, drawPickup, drawSegmentPart, ENEMY_TYPES } from "./proceduralWorld";
import { assetBase } from "./assetUrl";

/** 构建时写入的原画清单，省掉一次启动请求 */
const PRESENT: ReadonlySet<string> = new Set(__PRESENT_ASSETS__);

export const V2_ENEMIES = [
  "grunt", "runner", "shooter", "splitter", "mini", "tank", "bomber", "ghost",
  "charger", "summoner", "sniperE", "worm", "goldbug", "shielder", "medicDrone", "elite_commander",
] as const;

export const V2_PICKUPS = ["apple", "xp", "coin", "crate", "relic", "portal"] as const;
export const V2_TILES = ["ch1_neon", "ch2_lava", "ch3_void", "ch4_waste"] as const;
export const V2_HAZARDS = ["boost_pad", "lava_vent", "warp_gate", "emp_tower", "supply_station"] as const;
export const V2_SEGMENTS = ["tail_thruster", "seg_joint", "tail_neon", "tail_lava", "tail_thunder", "tail_frost", "tail_gold"] as const;
export const V3_BOSSES_P2 = ["boss_beetle_p2", "boss_furnace_p2", "boss_void_p2", "boss_mech_python_p2", "boss_abyss_eye_p2"] as const;
export const V3_PARTS = ["part_turret", "part_core", "part_shield_gen", "part_wreck"] as const;
export const V3_VFX = ["hit_spark", "explosion_ring", "dash_trail", "shield_dome", "heal_pulse"] as const;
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
export const V10_PROTO_MEDALS = ["proto_standard", "proto_rush", "proto_firepower", "proto_tactical"] as const;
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

const ALIAS: Record<string, string> = {
  "pickups/gem": "pickups/xp",
  "floors/0": "tiles/ch1_neon",
  "floors/1": "tiles/ch2_lava",
  "floors/2": "tiles/ch3_void",
  "floors/3": "tiles/ch4_waste",
  "hazards/boost": "hazards/boost_pad",
  "hazards/vent": "hazards/lava_vent",
  "hazards/gate": "hazards/warp_gate",
  "hazards/tower": "hazards/emp_tower",
  "hazards/supply": "hazards/supply_station",
};

const ALIAS_OF = new Map<string, string[]>();
for (const [from, to] of Object.entries(ALIAS)) ALIAS_OF.set(to, [...(ALIAS_OF.get(to) || []), from]);

/** combat：第一波会用到；later：后续章节与首领；page：只给页面元素用，进不了 WebGL。 */
export type AssetTier = "combat" | "later" | "page";

export interface AssetSpec {
  key: string;
  tier: AssetTier;
  draw: () => HTMLCanvasElement;
  /** 原画不在清单里时直接跳过，不画占位图 */
  optional: boolean;
}

/** 同一档内按数组顺序下载，越靠前越早用到。 */
export function assetPlan(): AssetSpec[] {
  const list: AssetSpec[] = [];
  const add = (tier: AssetTier, key: string, draw: () => HTMLCanvasElement, optional = true) => list.push({ key, tier, draw, optional });
  const relic = () => drawPickup("relic");
  const crate = () => drawPickup("crate");

  for (const id of SNAKE_IDS) add("combat", `heads/${id}`, () => drawHead(id), false);
  for (const kind of ["normal", "weapon", "heavy", "ultimate"] as const) add("combat", `hulls/${kind}`, () => drawHull(kind), false);
  V2_TILES.forEach((id, i) => add(i === 0 ? "combat" : "later", `tiles/${id}`, () => drawFloorTile(i), false));
  for (const id of BASE_WEAPON_IDS) add("combat", `turrets/${id}`, () => drawTurret(id), false);
  for (const type of ENEMY_TYPES) add("combat", `enemies/${type}`, () => drawEnemy(type), false);
  for (const kind of V2_PICKUPS) add("combat", `pickups/${kind}`, () => drawPickup(kind), false);
  add("combat", "pickups/magnet", () => drawPickup("magnet"), false);
  for (const kind of V2_SEGMENTS) add("combat", `segments/${kind}`, () => drawSegmentPart(kind === "seg_joint" ? "seg_joint" : "tail_thruster"));
  for (const kind of ["damage", "paralyzed"] as const) add("combat", `overlays/${kind}`, () => drawOverlay(kind), false);
  add("combat", "projectiles/mine_deployed", drawDeployedMine, false);
  for (const kind of V4_PROJECTILES) add("combat", `projectiles/${kind}`, crate);
  V2_HAZARDS.forEach((kind) => {
    const art = kind === "boost_pad" ? "boost" : kind === "lava_vent" ? "vent" : kind === "warp_gate" ? "gate" : kind === "emp_tower" ? "tower" : "supply";
    add(kind === "boost_pad" || kind === "supply_station" ? "combat" : "later", `hazards/${kind}`, () => drawHazardSprite(art), false);
  });
  V4_DECALS.forEach((kind, i) => add(i === 0 ? "combat" : "later", `decals/${kind}`, () => drawFloorTile(0)));
  V8_PROPS.forEach((kind, i) => add(i === 0 ? "combat" : "later", `props/${kind}`, crate));
  for (const kind of V3_VFX) add("combat", `vfx/${kind}`, relic);
  for (const kind of V5_VFX_HI) add(kind === "boss_warning_emblem" ? "later" : "combat", `vfx_hi/${kind}`, relic);

  for (const kind of V4_AURAS) add("later", `auras/${kind}`, relic);
  for (const kind of V9_VFX) add("later", `vfx/${kind}`, relic);
  for (const kind of V3_PROPS) add("later", `props/${kind}`, crate);
  ["beetle", "furnace", "void", "python", "abyss"].forEach((id, i) => add("later", `bosses/${id}`, () => drawBoss(i), false));
  for (const kind of V3_PARTS) add("later", `boss_parts/${kind}`, crate);
  for (const kind of V10_VFX) add("later", `vfx/${kind}`, relic);
  V3_BOSSES_P2.forEach((kind, i) => add("later", `bosses_p2/${kind}`, () => drawBoss(i)));
  for (const e of EVOS) add("later", `turrets/${e.to}`, () => drawTurret(e.to), false);

  for (const kind of V5_PORTRAITS) add("page", `portraits/${kind}`, () => drawHead("neon"));
  add("page", "bg/title_emblem", () => drawFloorTile(0));
  for (const kind of [...V10_PROTO_MEDALS, ...V8_MEDALS, ...V9_MEDALS]) add("page", `medals/${kind}`, relic);
  for (const id of SNAKE_IDS) add("page", `cutins/${id}`, () => drawCutin(id), false);
  add("page", "bg/hangar_hero", () => drawFloorTile(0));
  for (const kind of V7_ZONES) add("page", `zones/${kind}`, () => drawFloorTile(0));
  for (const kind of V9_CUTINS) add("page", `cutins/${kind}`, () => drawCutin("neon"));
  for (const kind of V4_CUTINS) add("page", `boss_cutins/${kind}`, () => drawCutin("neon"));
  for (const kind of V6_MEDALS) add("page", `medals/${kind}`, relic);
  for (const kind of V7_BANNERS) add("page", `bg/${kind}`, () => drawFloorTile(0));
  return list;
}

const LANES: Record<AssetTier, number> = { combat: 12, later: 6, page: 4 };

export class LayeredSpriteRegistry {
  textures = new Map<string, Texture>();
  source = new Map<string, "file" | "procedural">();
  images = new Map<string, CanvasImageSource>();
  /** 每张战斗贴图就绪时回调，用来提前上传显存 */
  onTexture: ((key: string, tex: Texture) => void) | null = null;
  private readonly plan = assetPlan();
  private readonly specs = new Map(this.plan.map((s) => [s.key, s]));
  private readonly left: Record<AssetTier, number> = { combat: 0, later: 0, page: 0 };
  private readonly stubs = new Map<string, Texture>();
  private readonly pages: HTMLImageElement[] = [];
  private loading: Promise<void> | null = null;
  private worldDone!: () => void;
  /** 战场贴图全部就绪 */
  readonly worldReady = new Promise<void>((resolve) => (this.worldDone = resolve));

  constructor(private readonly present: ReadonlySet<string> = PRESENT, private readonly baseUrl = assetBase()) {
    for (const s of this.plan) this.left[s.tier]++;
  }

  /** 按 combat → later → page 依次下载；重复调用返回同一个 Promise。 */
  load(): Promise<void> {
    this.loading ??= (async () => {
      for (const tier of ["combat", "later", "page"] as const) {
        const queue = this.plan.filter((s) => s.tier === tier);
        const lane = async () => {
          for (let spec = queue.shift(); spec; spec = queue.shift()) {
            await this.fetchOne(spec);
            this.left[tier]--;
          }
        };
        await Promise.all(Array.from({ length: LANES[tier] }, lane));
        if (tier === "later") this.worldDone();
      }
    })();
    return this.loading;
  }

  isCombatReady(): boolean {
    return this.left.combat === 0;
  }

  /** 所有会画进战场的贴图都齐了 */
  isWorldReady(): boolean {
    return this.left.combat + this.left.later === 0;
  }

  isFullyReady(): boolean {
    return this.isWorldReady() && this.left.page === 0;
  }

  progress(tiers: readonly AssetTier[]): number {
    const total = this.plan.filter((s) => tiers.includes(s.tier)).length;
    return total ? 1 - tiers.reduce((n, t) => n + this.left[t], 0) / total : 1;
  }

  /** 还没下载完时先给手绘占位图，绝不返回白块。 */
  get(key: string): Texture {
    return this.textures.get(key) || this.stub(key);
  }

  image(key: string): CanvasImageSource | null {
    return this.images.get(key) || null;
  }

  /** 按型号与品质复用，编组、转场和实战使用同一张合成贴图。 */
  private readonly plated = new Map<string,{key:string;size:number}>();
  turret(id:WeaponId, grade:Tier=0) {
    const key="turrets/"+id;
    const layered=grade && BASE_WEAPON_IDS.includes(id);
    const name=layered ? key+"@"+grade : key;
    const cached=this.plated.get(name);
    if(cached) return cached;
    const base=this.images.get(key);
    if(!base) return {key,size:1};
    if(layered && grade) {
      const art=plateWeapon(id,grade,base);
      const texture=Texture.from(art);
      texture.source.autoGenerateMipmaps=true;
      this.textures.set(name,texture);
      this.images.set(name,art);
    }
    const view={key:name,size:layered ? GRADE_PADDING : 1};
    this.plated.set(name,view);
    return view;
  }

  fileKeys(): string[] {
    return [...this.source.entries()].filter(([, src]) => src === "file").map(([key]) => key);
  }

  hasFile(key: string): boolean {
    return this.source.get(key) === "file";
  }

  private stub(key: string): Texture {
    const hit = this.stubs.get(key);
    if (hit) return hit;
    const spec = this.specs.get(ALIAS[key] || key);
    const tex = spec ? Texture.from(spec.draw()) : Texture.EMPTY;
    this.stubs.set(key, tex);
    return tex;
  }

  private urlOf(key: string): string | null {
    for (const rel of [`${key}.webp`, `webp/${key}.webp`, `${key}.png`, `webp/${key}.png`]) {
      if (!this.present.has(rel)) continue;
      // 战场炮塔与箱体沿用原文件名，旧存档玩家也应加载重绘版本。
      const rev = key.startsWith("turrets/") && isAirborne(key.slice(8) as WeaponId) ? "?v=9.23.0"
        : key.startsWith("turrets/") || key === "pickups/crate" ? "?v=9.4.0" : "";
      return this.baseUrl + rel + rev;
    }
    return null;
  }

  private async fetchOne(spec: AssetSpec): Promise<void> {
    const url = this.urlOf(spec.key);
    if (!url && spec.optional) return;
    if (spec.tier === "page") {
      if (url && (await this.fetchPage(url))) this.source.set(spec.key, "file");
      return;
    }
    const image = url ? (await tryLoad(url)) || (await tryLoad(url)) : null;
    const art = image && spec.key === "turrets/blade" ? drawOrbitBlade(image) : image || spec.draw();
    const tex = Texture.from(art);
    for (const key of [spec.key, ...(ALIAS_OF.get(spec.key) || [])]) {
      this.textures.set(key, tex);
      this.images.set(key, art);
      this.source.set(key, image ? "file" : "procedural");
    }
    this.onTexture?.(spec.key, tex);
  }

  private fetchPage(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const img = new Image();
      img.fetchPriority = "low";
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
      this.pages.push(img);
    });
  }
}

async function tryLoad(url: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.type && !blob.type.startsWith("image/") && blob.type !== "application/octet-stream") return null;
    return await createImageBitmap(blob);
  } catch {
    return null;
  }
}

export type { SnakeId };
