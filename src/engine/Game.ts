import { Application, Container, Graphics, Sprite } from "pixi.js";
import { LayeredSpriteRegistry } from "../assets/LayeredSpriteRegistry";
import { APPLE, ARENA, COIL, MOVE, SUBGUN } from "../config/movement";
import {
  BOSSES,
  CAMPAIGN,
  CHAPTERS,
  HEAT_AFFIXES,
  POCKETS,
  WAVES_PER_CH,
  bossKindFor,
  chapterOf,
  isBossWave,
  waveDuration,
  waveLabel,
  type PocketId,
} from "../config/campaign";
import { ENEMY, enemyPool, scaleDmg, scaleHp } from "../config/enemies";
import { META } from "../config/meta";
import { PERKS, RARITY } from "../config/perks";
import {
  SEG,
  normalMaxHp,
  scoreToGrow,
  weaponMaxHp,
  type SegKind,
} from "../config/segments";
import { SNAKES, SNAKE_IDS, type SnakeId } from "../config/snakes";
import {
  BASE_WEAPON_IDS,
  EVOS,
  WEAPONS,
  computeSynergy,
  findEvolution,
  weaponCooldown,
  weaponDamage,
  type WeaponId,
} from "../config/weapons";
import { detectCoil, coilDamage, insideCoil, shouldExecute } from "../gameplay/coil";
import { fuseNormals, heavySubgunMul } from "../gameplay/fusion";
import { applyAppleHeal, appleHealAmount, missingHp, repairAll } from "../gameplay/heal";
import { applyDashEnergy, currentSpeed, steerHeading } from "../gameplay/movement";
import { PathTrail, sampleBody } from "../gameplay/path";
import { circlesHit, clamp, dist, pick, rand, rnd, segDist } from "../gameplay/math";
import { SaveManager } from "../save/SaveManager";
import { AudioBus } from "./audio";
import { Input } from "./input";
import { svgIcon } from "../ui/icons";

type GameState = "menu" | "play" | "pause" | "ui" | "cutin" | "dying";

interface Seg {
  id: number;
  kind: SegKind;
  hp: number;
  maxHp: number;
  radius: number;
  invuln: number;
  armor: number;
  paralyzed: boolean;
  weaponId: WeaponId | null;
  weaponLv: number;
  cd: number;
  overclock: number;
  x: number;
  y: number;
  ang: number;
  aim: number;
}

interface Enemy {
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  spd: number;
  dmg: number;
  r: number;
  color: string;
  xp: number;
  gold: number;
  elite: boolean;
  boss: boolean;
  kind: number;
  ang: number;
  atk: number;
  slowT: number;
  freezeT: number;
  vulnT: number;
  poisonT: number;
  poisonDps: number;
  flash: number;
  dead: boolean;
  segs?: { x: number; y: number; hp: number; maxHp: number }[];
  trail?: { x: number; y: number }[];
  windup?: number;
  charge?: number;
  cx?: number;
  cy?: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  r: number;
  pierce: number;
  color: string;
  alpha: number;
  enemy?: boolean;
  homing?: boolean;
  slow?: number;
  freeze?: number;
  aoe?: number;
  flame?: boolean;
  orb?: boolean;
  boomer?: boolean;
  ret?: boolean;
  out?: number;
  trav?: number;
  seg?: number;
  hit: Set<number>;
}

interface Pickup {
  x: number;
  y: number;
  kind: "gem" | "coin" | "apple" | "crate";
  v: number;
  weaponId?: WeaponId;
  pull?: boolean;
  vx?: number;
  vy?: number;
}

interface Hazard {
  kind: "boost" | "cover" | "vent" | "gate" | "tower";
  x: number;
  y: number;
  w: number;
  h: number;
  hp?: number;
  dir?: number;
  t?: number;
  warn?: number;
  pair?: number;
  cd?: number;
}

interface Zone {
  x: number;
  y: number;
  r: number;
  t: number;
  dps: number;
  color: string;
  kind: string;
}

interface Run {
  char: SnakeId;
  segs: Seg[];
  heading: number;
  energy: number;
  gold: number;
  score: number;
  xp: number;
  level: number;
  pendingLv: number;
  wave: number;
  kills: number;
  ult: number;
  perks: Record<string, number>;
  revive: boolean;
  wavesCleared: number;
  bosses: number;
  goldEarned: number;
  endless: boolean;
  endlessCleared: number;
  heat: boolean[];
  coilCd: number;
  uid: number;
}

const $ = (id: string) => document.getElementById(id)!;

export class Game {
  app = new Application();
  world = new Container();
  fx = new Graphics();
  registry = new LayeredSpriteRegistry();
  save = new SaveManager();
  audio = new AudioBus();
  input = new Input();
  trail = new PathTrail();
  state: GameState = "menu";
  run: Run | null = null;
  enemies: Enemy[] = [];
  bullets: Bullet[] = [];
  pickups: Pickup[] = [];
  hazards: Hazard[] = [];
  zones: Zone[] = [];
  portals: { x: number; y: number; type: PocketId; life: number }[] = [];
  altars: { x: number; y: number; life: number }[] = [];
  ghosts: { x: number; y: number; t: number }[] = [];
  lava: { x: number; y: number; t: number }[] = [];
  cam = { x: ARENA.width / 2, y: ARENA.height / 2 };
  time = 0;
  waveT = 0;
  waveDur = 40;
  phase: "fight" | "rest" | "pocket" = "fight";
  blood = 0;
  spawnAcc = 0;
  eventT = 12;
  crateT = 8;
  station = { x: ARENA.width / 2, y: ARENA.height / 2 };
  pocket: { type: PocketId; t: number; won: boolean } | null = null;
  stash: unknown = null;
  banner = "";
  bannerT = 0;
  cutin: { title: string; sub: string; color: string; t: number; snake: SnakeId } | null = null;
  sprites = new Map<string, Sprite>();
  hudTick = 0;
  shopSel = -1;
  dragFrom = -1;
  last = 0;
  empT = 0;
  ultFx: { type: string; t: number; tick: number } | null = null;
  viewW = 1280;
  viewH = 720;
  zoom = 1;

  async boot(): Promise<void> {
    this.audio.setEnabled(this.save.data.sound);
    await this.app.init({
      resizeTo: window,
      background: 0x07060d,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(2, window.devicePixelRatio || 1),
    });
    $("stage").appendChild(this.app.canvas);
    this.world.addChild(this.fx);
    this.app.stage.addChild(this.world);
    await this.registry.load("./assets/");
    this.input.attach(this.app.canvas);
    this.bindUi();
    this.showMenu();
    this.last = performance.now();
    this.app.ticker.add(() => this.frame());
    this.exposeDebug();
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize(): void {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.zoom = Math.max(0.92, Math.min(1.45, Math.min(this.viewW / 980, this.viewH / 640)));
  }

  bindUi(): void {
    $("pauseBtn").onclick = () => this.togglePause();
    $("soundBtn").onclick = () => {
      this.save.data.sound = !this.save.data.sound;
      this.audio.setEnabled(this.save.data.sound);
      this.save.persist();
    };
    $("nextBtn").onclick = () => this.beginWaveIntro();
    $("boostBtn").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.input.dashing = true;
    });
    $("boostBtn").addEventListener("pointerup", () => {
      this.input.dashing = false;
    });
    $("ultBtn").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.tryUlt();
    });
    const stick = $("stick");
    const knob = $("stickKnob");
    const setStick = (cx: number, cy: number) => {
      const r = stick.getBoundingClientRect();
      let x = cx - (r.left + r.width / 2);
      let y = cy - (r.top + r.height / 2);
      const l = Math.hypot(x, y) || 1;
      const m = Math.min(1, l / 42);
      x = (x / l) * m;
      y = (y / l) * m;
      this.input.stickX = x;
      this.input.stickY = y;
      this.input.stickActive = true;
      knob.style.left = `${39 + x * 28}px`;
      knob.style.top = `${39 + y * 28}px`;
    };
    stick.addEventListener("pointerdown", (e) => {
      stick.setPointerCapture(e.pointerId);
      setStick(e.clientX, e.clientY);
    });
    stick.addEventListener("pointermove", (e) => {
      if (this.input.stickActive) setStick(e.clientX, e.clientY);
    });
    const endStick = () => {
      this.input.stickActive = false;
      this.input.stickX = 0;
      this.input.stickY = 0;
      knob.style.left = "39px";
      knob.style.top = "39px";
    };
    stick.addEventListener("pointerup", endStick);
    stick.addEventListener("pointercancel", endStick);
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyP" || e.code === "Escape") this.togglePause();
      if (e.code === "KeyM") $("soundBtn").click();
      if ((e.code === "KeyE" || e.code === "KeyQ") && this.state === "play") this.tryUlt();
      if (e.code === "KeyN" && this.phase === "rest") this.beginWaveIntro();
      if (!overlayHidden() && /^Digit[1-9]$/.test(e.code)) {
        const el = document.querySelector(`[data-hot="${e.code.slice(5)}"]`) as HTMLElement | null;
        el?.click();
      }
    });
    $("overlay").addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
      if (!el) return;
      this.onAct(el.dataset.act || "", el.dataset.arg || "");
    });
  }

  frame(): void {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    if (this.state === "cutin" && this.cutin) {
      this.cutin.t -= dt;
      if (this.cutin.t <= 0) {
        this.cutin = null;
        this.state = "play";
      }
    } else if (this.state === "play" && this.run) {
      this.updatePlay(dt);
    } else if (this.state === "dying" && this.run) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.runEnd(this.run.wave >= CAMPAIGN);
    }
    this.renderWorld();
    this.hudTick += dt;
    if (this.hudTick > 0.08) {
      this.hudTick = 0;
      this.renderHud();
    }
  }

  updatePlay(dt: number): void {
    const R = this.run!;
    const head = R.segs[0];
    const want = this.input.desiredHeading(head.x, head.y, this.cam.x, this.cam.y, this.viewW, this.viewH, this.zoom);
    if (want !== null) R.heading = steerHeading(R.heading, want, dt);
    const dashing = this.input.dashing && R.energy > 0;
    R.energy = applyDashEnergy(R.energy, this.input.dashing, dt);
    let spd = currentSpeed(dashing, R.energy, 1 + 0.06 * (R.perks.agile || 0));
    spd *= this.boostMul(head.x, head.y);
    head.x = clamp(head.x + Math.cos(R.heading) * spd * dt, ARENA.margin, ARENA.width - ARENA.margin);
    head.y = clamp(head.y + Math.sin(R.heading) * spd * dt, ARENA.margin, ARENA.height - ARENA.margin);
    this.trail.push(head.x, head.y);
    this.syncBody();
    if (dashing && R.char === "neon") this.ghosts.push({ x: head.x, y: head.y, t: 1.5 });
    if (R.char === "ember") this.lava.push({ x: R.segs[R.segs.length - 1].x, y: R.segs[R.segs.length - 1].y, t: 1.8 });
    this.updateHazards(dt);
    this.updateWeapons(dt);
    this.updateBullets(dt);
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateCoil(dt);
    this.updatePassives(dt);
    this.updateUltFx(dt);
    if (this.pocket) this.updatePocket(dt);
    else this.updateWave(dt);
    const k = 1 - Math.exp(-dt * MOVE.cameraLerp);
    this.cam.x += (head.x - this.cam.x) * k;
    this.cam.y += (head.y - this.cam.y) * k;
    const halfW = this.viewW / (2 * this.zoom);
    const halfH = this.viewH / (2 * this.zoom);
    this.cam.x = clamp(this.cam.x, halfW, ARENA.width - halfW);
    this.cam.y = clamp(this.cam.y, halfH, ARENA.height - halfH);
    for (const s of R.segs) s.invuln = Math.max(0, s.invuln - dt);
    R.coilCd = Math.max(0, R.coilCd - dt);
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.empT = Math.max(0, this.empT - dt);
    this.ghosts = this.ghosts.filter((g) => (g.t -= dt) > 0);
    this.lava = this.lava.filter((g) => (g.t -= dt) > 0);
  }

  syncBody(): void {
    const R = this.run!;
    const posed = sampleBody(
      this.trail,
      R.segs.map((s) => s.kind),
    );
    for (let i = 0; i < R.segs.length; i++) {
      R.segs[i].x = posed[i].x;
      R.segs[i].y = posed[i].y;
      R.segs[i].ang = posed[i].ang;
    }
    R.segs[0].x = this.trail.points[this.trail.points.length - 1]?.x ?? R.segs[0].x;
    R.segs[0].y = this.trail.points[this.trail.points.length - 1]?.y ?? R.segs[0].y;
    R.segs[0].ang = R.heading;
  }

  boostMul(x: number, y: number): number {
    for (const h of this.hazards) {
      if (h.kind !== "boost") continue;
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        const along = Math.cos(this.run!.heading - (h.dir || 0));
        if (along > 0.35) return 1.35;
      }
    }
    return 1;
  }

  dmgMul(): number {
    const R = this.run!;
    let m = 1 + 0.06 * this.save.meta("dmg") + 0.12 * (R.perks.power || 0) + 0.4 * (R.perks.overlord || 0);
    m *= 1 + 0.01 * (R.perks.longbody || 0) * R.segs.length;
    if (R.perks.overheat && R.segs[0].hp < R.segs[0].maxHp * 0.4) m *= 1.5;
    if (R.char === "midas") m *= 1 + Math.min(0.4, Math.floor(R.gold / 50) * 0.04);
    return m;
  }

  fireSubguns(dt: number): void {
    const R = this.run!;
    let delay = 0;
    const beat = 1;
    for (let i = 1; i < R.segs.length; i++) {
      const s = R.segs[i];
      if (s.kind !== "normal" && s.kind !== "heavy") continue;
      s.cd -= dt;
      if (s.cd > 0) continue;
      const t = this.nearest(s.x, s.y, SUBGUN.range);
      if (!t) {
        s.cd = 0.12;
        continue;
      }
      const a = Math.atan2(t.y - s.y, t.x - s.x);
      const shots = s.kind === "heavy" ? SUBGUN.heavyShots : 1;
      const dmg = SUBGUN.damage * this.dmgMul() * (s.kind === "heavy" ? heavySubgunMul(s.overclock) : 1);
      for (let k = 0; k < shots; k++) {
        this.spawnBullet(s.x, s.y, a + (k - (shots - 1) / 2) * 0.12, {
          spd: SUBGUN.bulletSpeed,
          dmg,
          r: 4,
          color: "#9ad7c8",
          alpha: SUBGUN.bulletAlpha,
          life: SUBGUN.range / SUBGUN.bulletSpeed,
        });
      }
      s.cd = SUBGUN.cooldown * beat + delay;
      delay += SUBGUN.staggerMs / 1000;
      s.aim = a;
    }
  }

  updateWeapons(dt: number): void {
    const R = this.run!;
    this.fireSubguns(dt);
    for (let i = 1; i < R.segs.length; i++) {
      const s = R.segs[i];
      if ((s.kind !== "weapon" && s.kind !== "ultimate") || !s.weaponId || s.paralyzed) continue;
      const left = R.segs[i - 1]?.weaponId || null;
      const right = R.segs[i + 1]?.weaponId || null;
      const syn = computeSynergy(i, s.weaponId, left, right);
      let rate = 1 + 0.1 * (R.perks.rapid || 0) + 0.3 * (R.perks.ammo || 0);
      if (R.char === "volt" && (left || right)) rate *= 1.1;
      if (s.weaponId === "blade" || s.weaponId === "thousand") this.tickBlades(s, i, syn.dmgMul);
      s.cd -= dt * rate;
      if (s.cd > 0) continue;
      const fired = this.fireWeapon(s, i, syn);
      s.cd = fired ? weaponCooldown(s.weaponId, s.weaponLv) * syn.cdMul : 0.12;
    }
    if (R.perks.drone) {
      (R as Run & { droneT?: number }).droneT = ((R as Run & { droneT?: number }).droneT || 0) - dt;
      if (((R as Run & { droneT?: number }).droneT || 0) <= 0) {
        const h = R.segs[0];
        const t = this.nearest(h.x, h.y, 280);
        if (t) this.spawnBullet(h.x, h.y, Math.atan2(t.y - h.y, t.x - h.x), { spd: 540, dmg: 12 * this.dmgMul(), r: 4, color: "#7dff9a", alpha: 0.8, life: 0.6 });
        (R as Run & { droneT?: number }).droneT = 0.35;
      }
    }
    if (R.perks.thunder) {
      (R as Run & { thT?: number }).thT = ((R as Run & { thT?: number }).thT || 2) - dt;
      if (((R as Run & { thT?: number }).thT || 0) <= 0) {
        const t = this.nearest(R.segs[0].x, R.segs[0].y, 320);
        if (t) this.hurtEnemy(t, 50 * this.dmgMul());
        (R as Run & { thT?: number }).thT = 2;
      }
    }
  }

  tickBlades(s: Seg, _i: number, dmgMul: number): void {
    const n = s.weaponId === "thousand" ? 6 : 1 + Math.floor(s.weaponLv / 2);
    const rad = WEAPONS[s.weaponId!].range;
    const dmg = weaponDamage(s.weaponId!, s.weaponLv) * this.dmgMul() * dmgMul;
    for (let k = 0; k < n; k++) {
      const a = this.time * 5 + k * ((Math.PI * 2) / n);
      const bx = s.x + Math.cos(a) * rad;
      const by = s.y + Math.sin(a) * rad;
      for (const e of this.enemies) {
        if (!e.dead && circlesHit(bx, by, 10, e.x, e.y, e.r)) this.hurtEnemy(e, dmg * 0.08);
      }
    }
  }

  fireWeapon(s: Seg, index: number, syn: ReturnType<typeof computeSynergy>): boolean {
    const id = s.weaponId!;
    const def = WEAPONS[id];
    const range = def.range * syn.rangeMul * (1 + 0.15 * (this.run!.perks.eagle || 0));
    const dmg = weaponDamage(id, s.weaponLv) * this.dmgMul() * syn.dmgMul;
    const t = id === "mine" || id === "shockwave" || id === "plague" ? this.nearest(s.x, s.y, Math.max(range, 140)) : this.nearest(s.x, s.y, range);
    const aim = t ? Math.atan2(t.y - s.y, t.x - s.x) : s.ang;
    s.aim = aim;
    const extra = this.run!.perks.multi || 0;
    const hitOpt = { syn, slowed: syn.superconduct };
    switch (id) {
      case "blaster": {
        if (!t) return false;
        const n = 1 + (s.weaponLv >= 3 ? 1 : 0) + (s.weaponLv >= 5 ? 1 : 0) + extra;
        for (let i = 0; i < n; i++) this.spawnBullet(s.x, s.y, aim + (i - (n - 1) / 2) * 0.12, { spd: 620, dmg, r: 5, color: def.color, alpha: 0.85, life: range / 620 });
        this.audio.shoot();
        return true;
      }
      case "shotgun": {
        if (!t) return false;
        const n = 5 + s.weaponLv + extra;
        for (let i = 0; i < n; i++) this.spawnBullet(s.x, s.y, aim + rnd(-0.38, 0.38), { spd: rnd(420, 560), dmg, r: 4, color: def.color, alpha: 0.85, life: range / 480 });
        return true;
      }
      case "laser":
      case "zero": {
        if (!t) return false;
        const beams = id === "zero" ? 3 : 1;
        for (let k = 0; k < beams; k++) this.beam(s.x, s.y, aim + (k - (beams - 1) / 2) * 0.22, range, id === "zero" ? 18 : 10, dmg, def.color, id === "zero" ? 1.5 : 0);
        return true;
      }
      case "missile":
      case "cluster": {
        if (!t) return false;
        this.spawnBullet(s.x, s.y, aim, { spd: 280, dmg, r: 7, color: def.color, alpha: 0.9, life: 2.4, homing: true, aoe: id === "cluster" ? 90 : 64 });
        return true;
      }
      case "tesla":
      case "stormgun": {
        if (!t) return false;
        if (id === "stormgun") this.spawnBullet(s.x, s.y, aim + rnd(-0.08, 0.08), { spd: 700, dmg, r: 4, color: def.color, alpha: 0.9, life: range / 700, pierce: 1 });
        this.hurtEnemy(t, dmg, hitOpt);
        this.chain(t, id === "tesla" ? 2 + s.weaponLv : 2, dmg * 0.7);
        return true;
      }
      case "flamer":
      case "dragon": {
        if (!t) return false;
        const n = id === "dragon" ? 6 : 2;
        for (let i = 0; i < n; i++) this.spawnBullet(s.x, s.y, aim + rnd(-0.28, 0.28), { spd: rnd(260, 340), dmg, r: 8, color: def.color, alpha: 0.7, life: range / 300, flame: true, pierce: 8, aoe: id === "dragon" ? 36 : 0 });
        return true;
      }
      case "frost": {
        if (!t) return false;
        this.spawnBullet(s.x, s.y, aim, { spd: 480, dmg, r: 6, color: def.color, alpha: 0.85, life: range / 480, pierce: 1 + s.weaponLv, slow: 1.6 });
        return true;
      }
      case "mine": {
        const tail = this.run!.segs[this.run!.segs.length - 1];
        this.zones.push({ x: tail.x, y: tail.y, r: 28, t: 18, dps: 0, color: def.color, kind: "mine:" + dmg });
        return true;
      }
      case "sniper": {
        if (!t) return false;
        this.spawnBullet(s.x, s.y, aim, { spd: 980, dmg, r: 5, color: def.color, alpha: 0.95, life: range / 980, pierce: 2 + s.weaponLv });
        return true;
      }
      case "boomerang": {
        if (!t) return false;
        this.spawnBullet(s.x, s.y, aim, { spd: 380, dmg, r: 10, color: def.color, alpha: 0.9, life: 3, pierce: 99, boomer: true, out: range, trav: 0, seg: index });
        return true;
      }
      case "poison": {
        if (!t) return false;
        this.spawnBullet(s.x, s.y, aim, { spd: 360, dmg: 0, r: 6, color: def.color, alpha: 0.9, life: dist(s.x, s.y, t.x, t.y) / 360, aoe: 70 });
        this.zones.push({ x: t.x, y: t.y, r: 70, t: 3.2, dps: dmg, color: def.color, kind: "poison" });
        return true;
      }
      case "plasma": {
        if (!t) return false;
        this.spawnBullet(s.x, s.y, aim, { spd: 180, dmg, r: 16, color: def.color, alpha: 0.85, life: range / 180, pierce: 99, orb: true });
        return true;
      }
      case "shockwave":
      case "plague": {
        if (!t) return false;
        for (const e of this.enemies) {
          if (e.dead || dist(e.x, e.y, s.x, s.y) > range + e.r) continue;
          this.hurtEnemy(e, dmg, hitOpt);
          if (id === "plague") {
            e.poisonT = 3;
            e.poisonDps = dmg * 0.3;
          }
          const d = dist(e.x, e.y, s.x, s.y) || 1;
          e.x += ((e.x - s.x) / d) * 36;
          e.y += ((e.y - s.y) / d) * 36;
        }
        return true;
      }
      case "thousand": {
        if (!t) return false;
        for (let i = 0; i < 6; i++) this.spawnBullet(s.x, s.y, (i / 6) * Math.PI * 2, { spd: 340, dmg: dmg * 0.8, r: 10, color: def.color, alpha: 0.9, life: 0.7, pierce: 99 });
        return true;
      }
      case "starbreaker": {
        if (!t) return false;
        this.beam(s.x, s.y, aim, 1800, 22, dmg, "#ffffff", 0);
        return true;
      }
      default:
        return false;
    }
  }

  beam(x: number, y: number, a: number, len: number, width: number, dmg: number, _color: string, freeze: number): void {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (segDist(e.x, e.y, x, y, x2, y2) < e.r + width) this.hurtEnemy(e, dmg, { freeze });
    }
  }

  chain(src: Enemy, n: number, dmg: number): void {
    let cur = src;
    const used = new Set<number>([src.id]);
    for (let i = 0; i < n; i++) {
      let best: Enemy | null = null;
      let bd = 180 * 180;
      for (const e of this.enemies) {
        if (e.dead || used.has(e.id)) continue;
        const d = (e.x - cur.x) ** 2 + (e.y - cur.y) ** 2;
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (!best) break;
      used.add(best.id);
      this.hurtEnemy(best, dmg);
      cur = best;
    }
  }

  spawnBullet(
    x: number,
    y: number,
    a: number,
    o: { spd: number; dmg: number; r: number; color: string; alpha: number; life: number; pierce?: number; homing?: boolean; aoe?: number; flame?: boolean; orb?: boolean; boomer?: boolean; out?: number; trav?: number; seg?: number; slow?: number; enemy?: boolean },
  ): void {
    this.bullets.push({
      x,
      y,
      vx: Math.cos(a) * o.spd,
      vy: Math.sin(a) * o.spd,
      life: o.life,
      dmg: o.dmg,
      r: o.r,
      pierce: (o.pierce || 0) + (o.enemy ? 0 : this.run?.perks.pierce || 0),
      color: o.color,
      alpha: o.alpha,
      enemy: o.enemy,
      homing: o.homing,
      aoe: o.aoe,
      flame: o.flame,
      orb: o.orb,
      boomer: o.boomer,
      out: o.out,
      trav: o.trav,
      seg: o.seg,
      slow: o.slow,
      hit: new Set(),
    });
  }

  updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.homing) {
        const t = this.nearest(b.x, b.y, 420);
        if (t) {
          const want = Math.atan2(t.y - b.y, t.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          const na = cur + clamp(want - cur, -6 * dt, 6 * dt);
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(na) * sp;
          b.vy = Math.sin(na) * sp;
        }
      }
      if (b.boomer) {
        b.trav = (b.trav || 0) + Math.hypot(b.vx, b.vy) * dt;
        if (!b.ret && (b.trav || 0) >= (b.out || 200)) {
          b.ret = true;
          b.hit.clear();
        }
        if (b.ret && this.run) {
          const p = this.run.segs[b.seg || 0] || this.run.segs[0];
          const a = Math.atan2(p.y - b.y, p.x - b.x);
          b.vx = Math.cos(a) * 420;
          b.vy = Math.sin(a) * 420;
          if (dist(p.x, p.y, b.x, b.y) < 18) {
            this.bullets.splice(i, 1);
            continue;
          }
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0;
      if (b.enemy) {
        if (this.empT > 0) {
          this.bullets.splice(i, 1);
          continue;
        }
        if (this.run) {
          for (const s of this.run.segs) {
            if (s.paralyzed && s.kind !== "head") continue;
            if (circlesHit(b.x, b.y, b.r, s.x, s.y, s.radius)) {
              this.hurtSeg(s, b.dmg);
              dead = true;
              break;
            }
          }
        }
      } else {
        for (const e of this.enemies) {
          if (e.dead || b.hit.has(e.id)) continue;
          if (circlesHit(b.x, b.y, b.r, e.x, e.y, e.r) || e.segs?.some((sg) => circlesHit(b.x, b.y, b.r, sg.x, sg.y, e.r * 0.8))) {
            if (b.aoe) {
              this.explode(b.x, b.y, b.aoe, b.dmg);
              if (b.flame) this.zones.push({ x: b.x, y: b.y, r: 40, t: 1.6, dps: b.dmg * 0.5, color: "#ff7a22", kind: "fire" });
              dead = true;
              break;
            }
            this.hurtEnemy(e, b.dmg, { slow: b.slow });
            b.hit.add(e.id);
            if (b.pierce-- <= 0 && !b.orb) {
              dead = true;
              break;
            }
          }
        }
        for (const h of this.hazards) {
          if ((h.kind === "cover" || h.kind === "tower") && (h.hp || 0) > 0 && b.x >= h.x && b.x <= h.x + h.w && b.y >= h.y && b.y <= h.y + h.h) {
            h.hp = (h.hp || 0) - b.dmg;
            if ((h.hp || 0) <= 0 && h.kind === "tower") this.empT = 2;
            dead = true;
          }
        }
      }
      if (dead) this.bullets.splice(i, 1);
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t -= dt;
      if (z.kind.startsWith("mine:")) {
        const dmg = Number(z.kind.slice(5));
        if (this.enemies.some((e) => !e.dead && dist(e.x, e.y, z.x, z.y) < z.r + e.r)) {
          this.explode(z.x, z.y, 70, dmg);
          z.t = 0;
        }
      } else {
        for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, z.x, z.y) < z.r + e.r) this.hurtEnemy(e, z.dps * dt);
        if (this.run && z.kind === "vent") {
          for (const s of this.run.segs) if (dist(s.x, s.y, z.x, z.y) < z.r + s.radius) this.hurtSeg(s, 18 * dt);
        }
      }
      if (z.t <= 0) this.zones.splice(i, 1);
    }
  }

  explode(x: number, y: number, r: number, dmg: number): void {
    for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, x, y) < r + e.r) this.hurtEnemy(e, dmg);
  }

  nearest(x: number, y: number, range: number): Enemy | null {
    let best: Enemy | null = null;
    let bd = range * range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  hurtEnemy(e: Enemy, dmg: number, opt?: { slow?: number; freeze?: number; syn?: ReturnType<typeof computeSynergy> }): void {
    if (e.dead) return;
    if (Math.random() < 0.05 + 0.08 * (this.run?.perks.crit || 0)) dmg *= 2;
    if (e.vulnT > 0) dmg *= 1.5;
    if (e.freezeT > 0 && this.run?.char === "frost") dmg *= 1.35;
    if (opt?.syn?.superconduct && e.slowT > 0) dmg *= 1.25;
    if (opt?.syn?.detonate && e.poisonT > 0) dmg += 35;
    e.hp -= dmg;
    e.flash = 0.08;
    if (opt?.slow) e.slowT = Math.max(e.slowT, opt.slow);
    if (opt?.freeze) e.freezeT = Math.max(e.freezeT, e.boss ? opt.freeze * 0.3 : opt.freeze);
    this.audio.hit();
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    if (this.run) this.run.kills++;
    if (e.xp) this.pickups.push({ x: e.x, y: e.y, kind: "gem", v: e.xp * (this.blood > 0 ? 2 : 1) });
    if (e.gold && Math.random() < e.gold + 0.2) this.pickups.push({ x: e.x + 8, y: e.y, kind: "coin", v: 1 + Math.floor((this.run?.wave || 0) / 3) });
    if (e.type === "goldbug") {
      for (let i = 0; i < 18; i++) this.pickups.push({ x: e.x + rnd(-30, 30), y: e.y + rnd(-30, 30), kind: "coin", v: 3 });
      this.dropCrate(e.x, e.y);
    }
    if (e.type === "splitter") for (let i = 0; i < 2; i++) this.spawnEnemy("mini");
    if (e.elite && !e.boss) this.dropCrate(e.x, e.y);
    if (e.boss) this.onBossDead(e);
    if (this.run?.perks.vamp && Math.random() < 0.04 * (this.run.perks.vamp || 0)) this.run.segs[0].hp = Math.min(this.run.segs[0].maxHp, this.run.segs[0].hp + 3);
  }

  onBossDead(e: Enemy): void {
    if (!this.run) return;
    this.run.bosses++;
    this.save.data.stats.bosses++;
    this.save.persist();
    this.dropCrate(e.x, e.y);
    if (e.kind === 3) {
      for (let i = 0; i < 8; i++) this.pickups.push({ x: e.x + rnd(-40, 40), y: e.y + rnd(-40, 40), kind: "apple", v: 1 });
    }
    if (this.pocket) {
      this.pocket.won = true;
      this.pocket.t = Math.min(this.pocket.t, 2);
    } else this.endWave(true);
  }

  hurtSeg(s: Seg, dmg: number): void {
    if (!this.run || s.invuln > 0) return;
    if (this.input.dashing && this.run.perks.dashInv) return;
    const armor = this.save.meta("armor") + (this.run.perks.armor || 0) + s.armor;
    const dealt = Math.max(1, dmg - armor);
    s.hp -= dealt;
    s.invuln = s.kind === "head" ? SEG.head.invuln : s.kind === "weapon" ? SEG.weapon.invuln : s.kind === "ultimate" ? SEG.ultimate.invuln : SEG.normal.invuln;
    this.audio.hurt();
    if (this.run.char === "ember") {
      for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, s.x, s.y) < 70) this.hurtEnemy(e, 8);
    }
    if (this.run.perks.thorns) {
      for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, s.x, s.y) < 40) this.hurtEnemy(e, 25 * this.dmgMul());
    }
    if (s.hp <= 0) this.breakSeg(s);
  }

  breakSeg(s: Seg): void {
    const R = this.run!;
    if (s.kind === "head") {
      if (R.perks.phoenix) {
        R.perks.phoenix--;
        repairAll(R.segs);
        this.showBanner("凤凰涅槃");
        return;
      }
      if (R.revive) {
        R.revive = false;
        s.hp = Math.ceil(s.maxHp / 2);
        this.showBanner("不死图腾");
        return;
      }
      this.state = "dying";
      this.bannerT = 1.2;
      this.showBanner("远征失败");
      return;
    }
    if (s.kind === "normal" || s.kind === "heavy") {
      R.segs = R.segs.filter((x) => x.id !== s.id);
      this.syncBody();
      return;
    }
    s.hp = 0;
    s.paralyzed = true;
  }

  updateEnemies(dt: number): void {
    if (!this.run) return;
    const h = this.run.segs[0];
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.flash -= dt;
      e.slowT -= dt;
      e.freezeT -= dt;
      e.vulnT -= dt;
      if (e.poisonT > 0) {
        e.poisonT -= dt;
        e.hp -= e.poisonDps * dt;
        if (e.hp <= 0) {
          this.killEnemy(e);
          continue;
        }
      }
      if (e.freezeT > 0 && !e.boss) continue;
      const dx = h.x - e.x;
      const dy = h.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      const sp = e.spd * (e.slowT > 0 ? 0.55 : 1);
      if (e.boss) this.bossAI(e, dt, ux, uy, d);
      else if (e.type === "shooter" || e.type === "sniperE") {
        const dir = d < 180 ? -1 : d > 260 ? 1 : 0;
        e.x += ux * dir * sp * dt;
        e.y += uy * dir * sp * dt;
        e.atk -= dt;
        if (e.atk <= 0 && d < 420) {
          e.atk = e.type === "sniperE" ? 2.4 : 1.8;
          this.spawnBullet(e.x, e.y, Math.atan2(dy, dx), { spd: e.type === "sniperE" ? 420 : 240, dmg: e.dmg, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
        }
      } else if (e.type === "goldbug") {
        e.x += (-ux * 0.8 + Math.cos(this.time + e.id)) * sp * dt;
        e.y += (-uy * 0.8 + Math.sin(this.time + e.id)) * sp * dt;
      } else if (e.type === "worm" || (e.boss && e.kind === 3)) {
        this.moveWorm(e, dt, sp, h.x, h.y);
      } else {
        e.x += ux * sp * dt;
        e.y += uy * sp * dt;
      }
      e.x = clamp(e.x, 20, ARENA.width - 20);
      e.y = clamp(e.y, 20, ARENA.height - 20);
      for (const s of this.run.segs) {
        if (s.paralyzed && s.kind !== "head") continue;
        if (circlesHit(e.x, e.y, e.r, s.x, s.y, s.radius)) {
          if (s.kind === "head") this.hurtEnemy(e, 16 * this.dmgMul() * (1 + (this.run.perks.ram || 0)));
          this.hurtSeg(s, e.dmg * (s.kind === "head" ? 1 : 0.7));
          break;
        }
      }
      if (e.type === "bomber" && dist(e.x, e.y, h.x, h.y) < 28) this.killEnemy(e);
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  moveWorm(e: Enemy, dt: number, sp: number, tx: number, ty: number): void {
    const want = Math.atan2(ty - e.y, tx - e.x);
    e.ang += clamp(want - e.ang, -2.2 * dt, 2.2 * dt);
    e.x += Math.cos(e.ang) * sp * dt;
    e.y += Math.sin(e.ang) * sp * dt;
    e.trail = e.trail || [];
    e.trail.push({ x: e.x, y: e.y });
    if (e.trail.length > 80) e.trail.shift();
    const n = e.segs?.length || 0;
    e.segs = [];
    for (let i = 1; i <= n; i++) {
      const p = e.trail[Math.max(0, e.trail.length - 1 - i * 6)];
      e.segs.push({ x: p.x, y: p.y, hp: 1, maxHp: 1 });
    }
  }

  bossAI(e: Enemy, dt: number, ux: number, uy: number, d: number): void {
    if (e.kind === 3) this.moveWorm(e, dt, e.spd, this.run!.segs[0].x, this.run!.segs[0].y);
    else if ((e.charge || 0) > 0) {
      e.charge = (e.charge || 0) - dt;
      e.x += (e.cx || 0) * 280 * dt;
      e.y += (e.cy || 0) * 280 * dt;
    } else if ((e.windup || 0) > 0) {
      e.windup = (e.windup || 0) - dt;
      if ((e.windup || 0) <= 0) e.charge = 0.7;
    } else {
      e.x += ux * e.spd * dt;
      e.y += uy * e.spd * dt;
    }
    e.atk -= dt;
    if (e.atk > 0) return;
    e.atk = 2.1;
    if (e.kind === 0) {
      e.windup = 0.55;
      e.cx = ux;
      e.cy = uy;
      for (let i = 0; i < 8; i++) this.spawnBullet(e.x, e.y, (i / 8) * Math.PI * 2, { spd: 180, dmg: e.dmg * 0.6, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
    } else if (e.kind === 1) {
      for (let i = 0; i < 10; i++) this.spawnBullet(e.x, e.y, this.time + i * 0.4, { spd: 160, dmg: e.dmg * 0.55, r: 6, color: "#ff7a22", alpha: 1, life: 3.2, enemy: true });
      if (Math.random() < 0.5) this.spawnEnemy("bomber");
    } else if (e.kind === 2) {
      for (let i = -1; i <= 1; i++) this.spawnBullet(e.x, e.y, Math.atan2(uy, ux) + i * 0.35, { spd: 260, dmg: e.dmg, r: 7, color: "#c9b6ff", alpha: 1, life: 2.4, enemy: true });
      this.run!.segs[0].x -= ux * 18;
      this.run!.segs[0].y -= uy * 18;
    } else if (e.kind === 3) {
      e.segs?.forEach((s, i) => {
        if (i % 2 === 0) this.spawnBullet(s.x, s.y, Math.atan2(this.run!.segs[0].y - s.y, this.run!.segs[0].x - s.x), { spd: 200, dmg: e.dmg * 0.5, r: 5, color: "#2dffd2", alpha: 1, life: 2.5, enemy: true });
      });
    } else {
      for (let i = 0; i < 4; i++) this.spawnBullet(e.x, e.y, this.time * 1.4 + (i * Math.PI) / 2, { spd: 170, dmg: e.dmg * 0.7, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
      if (Math.random() < 0.5) this.spawnEnemy("ghost");
    }
    void d;
  }

  spawnEnemy(type: string, elite = false, pos?: { x: number; y: number }): Enemy | null {
    const D = ENEMY[type];
    if (!D || !this.run) return null;
    const h = this.run.segs[0];
    const a = Math.random() * Math.PI * 2;
    const p = pos || { x: clamp(h.x + Math.cos(a) * rnd(420, 620), 40, ARENA.width - 40), y: clamp(h.y + Math.sin(a) * rnd(420, 620), 40, ARENA.height - 40) };
    const w = this.run.wave;
    const hp = D.hp * scaleHp(w) * (elite ? 5 : 1);
    const e: Enemy = {
      id: this.run.uid++,
      type,
      x: p.x,
      y: p.y,
      hp,
      maxHp: hp,
      spd: D.spd * (elite ? 0.9 : 1),
      dmg: D.dmg * scaleDmg(w) * (elite ? 1.4 : 1),
      r: D.r * (elite ? 1.4 : 1),
      color: D.color,
      xp: D.xp * (elite ? 6 : 1),
      gold: D.gold * (elite ? 8 : 1),
      elite,
      boss: false,
      kind: 0,
      ang: 0,
      atk: rnd(0.6, 1.8),
      slowT: 0,
      freezeT: 0,
      vulnT: 0,
      poisonT: 0,
      poisonDps: 0,
      flash: 0,
      dead: false,
    };
    if (type === "worm") {
      e.trail = [];
      e.segs = Array.from({ length: 6 }, () => ({ x: p.x, y: p.y, hp: 1, maxHp: 1 }));
    }
    this.enemies.push(e);
    return e;
  }

  spawnBoss(kind: number): void {
    if (!this.run) return;
    const B = BOSSES[kind];
    const hpMul = this.run.heat[1] ? 1.25 : 1;
    const hp = (this.run.wave < CAMPAIGN ? B.hp : 40000 * Math.pow(1.25, Math.floor((this.run.wave - CAMPAIGN) / 5))) * hpMul;
    const e: Enemy = {
      id: this.run.uid++,
      type: "boss",
      x: this.run.segs[0].x + 280,
      y: this.run.segs[0].y,
      hp,
      maxHp: hp,
      spd: B.speed,
      dmg: B.dmg,
      r: B.radius,
      color: B.color,
      xp: 40,
      gold: 20,
      elite: true,
      boss: true,
      kind,
      ang: 0,
      atk: 1.5,
      slowT: 0,
      freezeT: 0,
      vulnT: 0,
      poisonT: 0,
      poisonDps: 0,
      flash: 0,
      dead: false,
    };
    if (kind === 3) {
      e.trail = [];
      e.segs = Array.from({ length: 12 }, (_, i) => ({ x: e.x - i * 28, y: e.y, hp: hp / 18, maxHp: hp / 18 }));
    }
    this.enemies.push(e);
    this.showBanner(B.name + " 降临");
  }

  updatePickups(dt: number): void {
    if (!this.run) return;
    const h = this.run.segs[0];
    const mag = 90 + 24 * this.save.meta("magnet") + 36 * (this.run.perks.magnet || 0);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const d = dist(p.x, p.y, h.x, h.y);
      if (p.kind === "gem" || p.kind === "coin") {
        if (d < mag) p.pull = true;
        if (p.pull) {
          p.x += ((h.x - p.x) / (d || 1)) * 420 * dt;
          p.y += ((h.y - p.y) / (d || 1)) * 420 * dt;
        }
      }
      if (d < 26) {
        this.collect(p);
        this.pickups.splice(i, 1);
      }
    }
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const p = this.portals[i];
      p.life -= dt;
      if (p.life <= 0) this.portals.splice(i, 1);
      else if (dist(p.x, p.y, h.x, h.y) < 36) {
        this.enterPocket(p.type);
        return;
      }
    }
    for (let i = this.altars.length - 1; i >= 0; i--) {
      const a = this.altars[i];
      a.life -= dt;
      if (a.life <= 0) this.altars.splice(i, 1);
      else if (dist(a.x, a.y, h.x, h.y) < 34) {
        this.altars.splice(i, 1);
        this.useAltar();
      }
    }
    if (this.phase === "rest" && dist(h.x, h.y, this.station.x, this.station.y) < 70) this.showShop();
  }

  collect(p: Pickup): void {
    const R = this.run!;
    if (p.kind === "gem") {
      R.score += p.v * (1 + 0.1 * this.save.meta("xp") + 0.15 * (R.perks.scholar || 0));
      R.xp += p.v;
      while (R.xp >= 6 + R.level * 4) {
        R.xp -= 6 + R.level * 4;
        R.level++;
        R.pendingLv++;
      }
      this.tryGrow();
      if (R.pendingLv > 0 && this.state === "play") this.openLevelUp();
    } else if (p.kind === "coin") {
      let g = p.v * (1 + 0.1 * this.save.meta("greed") + 0.15 * (R.perks.greedy || 0));
      if (R.char === "midas") g *= 1.3;
      if (R.perks.midas) g *= 2;
      const add = Math.max(1, Math.round(g));
      R.gold += add;
      R.goldEarned += add;
    } else if (p.kind === "apple") {
      const heat = R.heat[2];
      applyAppleHeal(R.segs, appleHealAmount(chapterOf(R.wave), heat));
      R.ult = Math.min(100, R.ult + (APPLE.ultCharge + 0.01 * (R.perks.harvest || 0) + 0.01 * (R.perks.ultpower || 0)) * 100);
      this.audio.pick();
    } else if (p.kind === "crate" && p.weaponId) {
      this.giveWeapon(p.weaponId, 1);
    }
  }

  tryGrow(): void {
    const R = this.run!;
    const need = scoreToGrow(R.segs.length);
    if (R.score < need) return;
    R.score -= need;
    this.addNormal();
    this.applyFusion(false);
  }

  addNormal(): void {
    const R = this.run!;
    const hp = normalMaxHp(R.wave);
    const tail = R.segs[R.segs.length - 1];
    R.segs.push({
      id: R.uid++,
      kind: "normal",
      hp,
      maxHp: hp,
      radius: SEG.normal.radius,
      invuln: 0,
      armor: 0,
      paralyzed: false,
      weaponId: null,
      weaponLv: 1,
      cd: 0.4,
      overclock: 0,
      x: tail.x,
      y: tail.y,
      ang: tail.ang,
      aim: 0,
    });
  }

  applyFusion(force: boolean): void {
    const R = this.run!;
    const fused = fuseNormals(
      R.segs.map((s) => ({ kind: s.kind, hp: s.hp, maxHp: s.maxHp, overclock: s.overclock })),
      R.wave,
      force,
    );
    if (fused.length === R.segs.length && !force) {
      for (let i = 0; i < fused.length; i++) {
        R.segs[i].overclock = fused[i].overclock;
        R.segs[i].maxHp = fused[i].maxHp;
        R.segs[i].hp = fused[i].hp;
      }
      return;
    }
    const rebuilt: Seg[] = [];
    let fi = 0;
    for (const f of fused) {
      const old = R.segs[fi];
      if (old && old.kind === f.kind) {
        old.overclock = f.overclock;
        old.maxHp = f.maxHp;
        old.hp = Math.min(f.maxHp, Math.max(old.hp, f.hp));
        rebuilt.push(old);
        fi++;
      } else if (f.kind === "heavy") {
        const tail = rebuilt[rebuilt.length - 1] || R.segs[0];
        rebuilt.push({
          id: R.uid++,
          kind: "heavy",
          hp: f.maxHp,
          maxHp: f.maxHp,
          radius: SEG.heavy.radius,
          invuln: 0,
          armor: SEG.heavy.armor,
          paralyzed: false,
          weaponId: null,
          weaponLv: 1,
          cd: 0.3,
          overclock: f.overclock,
          x: tail.x,
          y: tail.y,
          ang: tail.ang,
          aim: 0,
        });
      } else {
        if (old) rebuilt.push(old);
        fi++;
      }
    }
    if (rebuilt.length) R.segs = rebuilt;
    this.syncBody();
  }

  giveWeapon(id: WeaponId, lv: number): void {
    const R = this.run!;
    const owned = R.segs.filter((s) => s.weaponId).map((s) => ({ id: s.weaponId!, lv: s.weaponLv }));
    const same = R.segs.find((s) => s.weaponId === id && s.weaponLv < 5);
    if (same) {
      same.weaponLv = Math.min(5, same.weaponLv + lv);
      same.maxHp = weaponMaxHp(same.weaponLv);
      same.hp = same.maxHp;
      this.checkEvolve();
      this.showBanner(WEAPONS[id].name + " 升级");
      return;
    }
    const normal = R.segs.find((s, i) => i > 0 && s.kind === "normal");
    if (normal) {
      normal.kind = "weapon";
      normal.weaponId = id;
      normal.weaponLv = lv;
      normal.maxHp = weaponMaxHp(lv);
      normal.hp = normal.maxHp;
      normal.radius = SEG.weapon.radius;
      this.checkEvolve();
      this.showBanner("装备 " + WEAPONS[id].name);
      return;
    }
    const hp = weaponMaxHp(lv);
    const tail = R.segs[R.segs.length - 1];
    R.segs.push({
      id: R.uid++,
      kind: "weapon",
      hp,
      maxHp: hp,
      radius: SEG.weapon.radius,
      invuln: 0,
      armor: 0,
      paralyzed: false,
      weaponId: id,
      weaponLv: lv,
      cd: 0.3,
      overclock: 0,
      x: tail.x,
      y: tail.y,
      ang: tail.ang,
      aim: 0,
    });
    this.checkEvolve();
    void owned;
  }

  checkEvolve(): void {
    const R = this.run!;
    const owned = R.segs.filter((s) => s.weaponId).map((s) => ({ id: s.weaponId!, lv: s.weaponLv }));
    const ev = findEvolution(owned);
    if (!ev) return;
    const main = R.segs.find((s) => s.weaponId === ev.a);
    const partner = R.segs.find((s) => s.weaponId === ev.b);
    if (!main || !partner) return;
    main.kind = "ultimate";
    main.weaponId = ev.to;
    main.weaponLv = 5;
    main.maxHp = SEG.ultimate.hp;
    main.hp = main.maxHp;
    main.radius = SEG.ultimate.radius;
    main.armor = SEG.ultimate.armor;
    R.segs = R.segs.filter((s) => s.id !== partner.id);
    this.save.data.evos[ev.to] = true;
    this.save.persist();
    this.playCutin("究极合体", WEAPONS[ev.to].name, WEAPONS[ev.to].color);
    this.audio.evo();
    this.syncBody();
  }

  updateCoil(dt: number): void {
    void dt;
    const R = this.run!;
    if (R.coilCd > 0) return;
    const hit = detectCoil(R.segs.map((s) => ({ x: s.x, y: s.y })));
    if (!hit) return;
    R.coilCd = COIL.cooldown;
    const dmg = coilDamage(hit.segsInLoop);
    for (const e of this.enemies) {
      if (e.dead || !insideCoil(e.x, e.y, hit)) continue;
      this.hurtEnemy(e, dmg);
      if (shouldExecute(e.hp, e.maxHp, e.boss)) this.killEnemy(e);
      if (R.char === "frost") {
        e.freezeT = Math.max(e.freezeT, 2.5);
        e.vulnT = Math.max(e.vulnT, 2.5);
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if ((p.kind === "gem" || p.kind === "apple") && insideCoil(p.x, p.y, hit)) {
        this.collect(p);
        this.pickups.splice(i, 1);
      }
    }
    this.audio.coil();
    this.showBanner("盘绕绞杀");
  }

  updatePassives(dt: number): void {
    const R = this.run!;
    if (R.perks.regen) R.segs[0].hp = Math.min(R.segs[0].maxHp, R.segs[0].hp + 0.5 * dt);
    if (R.char === "neon") {
      for (const g of this.ghosts) for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, g.x, g.y) < 22) this.hurtEnemy(e, 10 * dt * 8);
    }
    if (R.char === "ember") {
      for (const z of this.lava) for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, z.x, z.y) < 20) this.hurtEnemy(e, 12 * dt);
    }
    if (R.char === "volt") {
      for (let i = 1; i < R.segs.length - 1; i++) {
        const a = R.segs[i];
        const b = R.segs[i + 1];
        if (a.weaponId && b.weaponId && Math.random() < dt * 0.4) {
          const t = this.nearest((a.x + b.x) / 2, (a.y + b.y) / 2, 160);
          if (t) this.hurtEnemy(t, 8);
        }
      }
    }
  }

  updateHazards(dt: number): void {
    const ch = chapterOf(this.run?.wave || 0);
    if (ch === 1) {
      for (const h of this.hazards) {
        if (h.kind !== "vent") continue;
        h.t = (h.t || 0) + dt;
        if ((h.t || 0) > 4.2) {
          h.t = 0;
          this.zones.push({ x: h.x + h.w / 2, y: h.y + h.h / 2, r: 54, t: 1.1, dps: 22, color: "#ff5a22", kind: "vent" });
        }
        h.warn = (h.t || 0) > 2.7 ? 1 : 0;
      }
    }
    if (ch === 2 && this.run) {
      const gates = this.hazards.filter((h) => h.kind === "gate");
      for (const g of gates) g.cd = Math.max(0, (g.cd || 0) - dt);
      const head = this.run.segs[0];
      for (const g of gates) {
        if ((g.cd || 0) > 0) continue;
        if (dist(head.x, head.y, g.x + 20, g.y + 20) < 28) {
          const other = gates.find((x) => x !== g && x.pair === g.pair);
          if (other) {
            head.x = other.x + 20;
            head.y = other.y + 20;
            this.trail.push(head.x, head.y);
            g.cd = 8;
            other.cd = 8;
          }
        }
      }
    }
  }

  updateWave(dt: number): void {
    if (!this.run) return;
    if (this.phase === "rest") {
      $("nextBtn").classList.remove("hidden");
      return;
    }
    $("nextBtn").classList.add("hidden");
    this.waveT += dt;
    const w = this.run.wave;
    const rate = (0.8 + w * 0.28) * (isBossWave(w) ? 0.45 : 1) * (this.blood > 0 ? 2 : 1);
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.enemies.length < 90) this.spawnEnemy(this.rollEnemy(w), Math.random() < 0.02 + w * 0.002);
    }
    this.crateT -= dt;
    if (this.crateT <= 0) {
      this.crateT = rnd(14, 20);
      this.dropCrate(rnd(200, ARENA.width - 200), rnd(200, ARENA.height - 200));
    }
    this.eventT -= dt;
    if (this.eventT <= 0 && !isBossWave(w)) {
      this.eventT = rnd(16, 26);
      this.randomEvent();
    }
    if (this.blood > 0) this.blood -= dt;
    if (this.pickups.filter((p) => p.kind === "apple").length < 10 + 2 * (this.run.perks.harvest || 0) && Math.random() < dt * 0.5) {
      this.pickups.push({ x: rnd(80, ARENA.width - 80), y: rnd(80, ARENA.height - 80), kind: "apple", v: 1 });
    }
    if (!isBossWave(w) && this.waveT >= this.waveDur) this.endWave(false);
  }

  rollEnemy(w: number): string {
    const p = enemyPool(w);
    let r = Math.random() * p.reduce((a, b) => a + b[1], 0);
    for (const [t, wt] of p) {
      r -= wt;
      if (r <= 0) return t;
    }
    return "grunt";
  }

  randomEvent(): void {
    const r = Math.random();
    if (r < 0.28) {
      const type = pick(Object.keys(POCKETS) as PocketId[]);
      this.portals.push({ x: rnd(200, ARENA.width - 200), y: rnd(200, ARENA.height - 200), type, life: 28 });
      this.showBanner("异世界入口 " + POCKETS[type].name);
    } else if (r < 0.52) {
      this.spawnEnemy("goldbug");
      this.showBanner("黄金甲虫出现");
    } else if (r < 0.76) {
      this.blood = 16;
      this.showBanner("血月降临");
    } else {
      this.altars.push({ x: rnd(200, ARENA.width - 200), y: rnd(200, ARENA.height - 200), life: 30 });
      this.showBanner("神秘祭坛出现");
    }
  }

  useAltar(): void {
    const r = Math.random();
    if (r < 0.5) {
      const ids = Object.keys(PERKS);
      this.addPerk(pick(ids));
      this.showBanner("祭坛祝福");
    } else if (r < 0.75) {
      repairAll(this.run!.segs);
      this.run!.ult = Math.min(100, this.run!.ult + 25);
      this.showBanner("祭坛治愈");
    } else {
      for (let i = 0; i < 3; i++) this.spawnEnemy(this.rollEnemy(this.run!.wave), true);
      this.showBanner("祭坛诅咒");
    }
  }

  enterPocket(type: PocketId): void {
    this.pocket = { type, t: POCKETS[type].dur, won: false };
    this.phase = "pocket";
    this.enemies = [];
    this.bullets = [];
    this.portals = [];
    if (type === "treasure") {
      for (let i = 0; i < 30; i++) this.pickups.push({ x: rnd(200, ARENA.width - 200), y: rnd(200, ARENA.height - 200), kind: "coin", v: 3 });
      for (let i = 0; i < 3; i++) this.spawnEnemy("tank", true);
    } else if (type === "orchard") {
      for (let i = 0; i < 28; i++) this.pickups.push({ x: rnd(200, ARENA.width - 200), y: rnd(200, ARENA.height - 200), kind: "apple", v: 1 });
    } else if (type === "cursed") this.spawnBoss(Math.min(4, chapterOf(this.run!.wave)));
    this.showBanner("进入 " + POCKETS[type].name);
  }

  updatePocket(dt: number): void {
    if (!this.pocket || !this.run) return;
    this.pocket.t -= dt;
    this.spawnAcc += dt * (this.pocket.type === "trial" ? 2.4 : 1.2);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      this.spawnEnemy(this.pocket.type === "orchard" ? "runner" : this.rollEnemy(this.run.wave), this.pocket.type === "trial" && Math.random() < 0.08);
    }
    if (this.pocket.t <= 0) this.exitPocket();
  }

  exitPocket(): void {
    const pk = this.pocket!;
    this.pocket = null;
    this.phase = "fight";
    this.enemies = [];
    this.bullets = [];
    if (pk.type === "trial") this.openRelic();
    else if (pk.type === "cursed" && pk.won) {
      const w = this.run!.segs.find((s) => s.weaponId && s.weaponLv < 5);
      if (w) {
        w.weaponLv = Math.min(5, w.weaponLv + 2);
        this.checkEvolve();
      }
    }
    this.showBanner("返回主世界");
  }

  dropCrate(x: number, y: number): void {
    this.pickups.push({ x, y, kind: "crate", v: 1, weaponId: pick(BASE_WEAPON_IDS) });
  }

  endWave(boss: boolean): void {
    if (!this.run) return;
    this.run.wavesCleared++;
    this.save.data.stats.bestWave = Math.max(this.save.data.stats.bestWave, this.run.wave + 1);
    this.save.persist();
    this.enemies = [];
    this.bullets = [];
    this.portals = [];
    this.altars = [];
    this.showBanner(boss ? "首领击破" : "波次完成");
    this.run.wave++;
    if (boss) {
      repairAll(this.run.segs);
      if (this.run.wave === CAMPAIGN && !this.run.endless) {
        this.showVictory();
        return;
      }
      this.openRelic();
      return;
    }
    this.phase = "rest";
    this.state = "play";
    this.showBanner("前往中央补给站");
  }

  startRun(): void {
    const char = this.save.data.char;
    const def = SNAKES[char];
    const headHp = def.hp + 15 * this.save.meta("hp");
    const segs: Seg[] = [
      {
        id: 1,
        kind: "head",
        hp: headHp,
        maxHp: headHp,
        radius: SEG.head.radius,
        invuln: 1.2,
        armor: 0,
        paralyzed: false,
        weaponId: null,
        weaponLv: 1,
        cd: 0,
        overclock: 0,
        x: ARENA.width / 2,
        y: ARENA.height / 2,
        ang: 0,
        aim: 0,
      },
    ];
    this.run = {
      char,
      segs,
      heading: 0,
      energy: 100,
      gold: 20 * this.save.meta("gold") + def.startGold,
      score: 0,
      xp: 0,
      level: 1,
      pendingLv: 0,
      wave: 0,
      kills: 0,
      ult: 20 * this.save.meta("ult"),
      perks: {},
      revive: this.save.meta("revive") > 0,
      wavesCleared: 0,
      bosses: 0,
      goldEarned: 0,
      endless: false,
      endlessCleared: 0,
      heat: [false, false, false],
      coilCd: 0,
      uid: 2,
    };
    for (const id of def.startWeapons) this.giveWeapon(id, 1);
    for (let i = 0; i < def.startNormals + this.save.meta("slots"); i++) this.addNormal();
    this.trail.reset(segs[0].x, segs[0].y);
    for (let i = 1; i < 40; i++) this.trail.push(segs[0].x - i * 6, segs[0].y);
    this.syncBody();
    this.save.data.stats.runs++;
    this.save.persist();
    this.buildArena(0);
    this.beginWaveIntro();
    this.showPlayChrome(true);
  }

  buildArena(chapter: number): void {
    this.hazards = [];
    this.zones = [];
    this.pickups = [];
    this.enemies = [];
    this.bullets = [];
    const addCover = (n: number) => {
      for (let i = 0; i < n; i++) this.hazards.push({ kind: "cover", x: rnd(180, ARENA.width - 260), y: rnd(180, ARENA.height - 260), w: 70, h: 46, hp: 80 });
    };
    if (chapter === 0) {
      for (let i = 0; i < 5; i++) this.hazards.push({ kind: "boost", x: 400 + i * 520, y: 500 + (i % 2) * 700, w: 220, h: 54, dir: 0 });
      addCover(10);
    } else if (chapter === 1) {
      for (let i = 0; i < 8; i++) this.hazards.push({ kind: "vent", x: rnd(240, ARENA.width - 240), y: rnd(240, ARENA.height - 240), w: 70, h: 70, t: rnd(0, 3) });
      addCover(6);
    } else if (chapter === 2) {
      this.hazards.push({ kind: "gate", x: 420, y: 420, w: 40, h: 40, pair: 1, cd: 0 });
      this.hazards.push({ kind: "gate", x: 3100, y: 1900, w: 40, h: 40, pair: 1, cd: 0 });
      this.hazards.push({ kind: "gate", x: 480, y: 1900, w: 40, h: 40, pair: 2, cd: 0 });
      this.hazards.push({ kind: "gate", x: 3000, y: 480, w: 40, h: 40, pair: 2, cd: 0 });
      addCover(6);
    } else {
      for (let i = 0; i < 6; i++) this.hazards.push({ kind: "tower", x: rnd(260, ARENA.width - 260), y: rnd(260, ARENA.height - 260), w: 36, h: 70, hp: 90 });
      addCover(6);
    }
    for (let i = 0; i < 12; i++) this.pickups.push({ x: rnd(100, ARENA.width - 100), y: rnd(100, ARENA.height - 100), kind: "apple", v: 1 });
  }

  beginWaveIntro(): void {
    if (!this.run) return;
    this.state = "ui";
    const w = this.run.wave;
    const boss = isBossWave(w);
    $("overlay").classList.remove("hidden", "play");
    $("overlay").innerHTML = `<div class="panel">
      <div class="sub">${w >= CAMPAIGN ? "无尽模式" : "第 " + (Math.floor(w / WAVES_PER_CH) + 1) + " 章"} · ${CHAPTERS[chapterOf(w)].name}</div>
      <h2>${boss ? "首领战 " + BOSSES[bossKindFor(w)].name : "波次 " + waveLabel(w)}</h2>
      <div class="sub">${boss ? "击败首领即可过关。" : "坚持 " + waveDuration(w) + " 秒。"} 自由移动，盘绕可触发绞杀。</div>
      <button data-act="go" data-hot="1">开始</button>
    </div>`;
  }

  startWave(): void {
    if (!this.run) return;
    const w = this.run.wave;
    this.phase = "fight";
    this.waveT = 0;
    this.waveDur = waveDuration(w);
    this.spawnAcc = 0;
    this.eventT = rnd(10, 16);
    this.crateT = 6;
    this.state = "play";
    $("overlay").classList.add("hidden");
    $("overlay").innerHTML = "";
    if (isBossWave(w)) this.spawnBoss(bossKindFor(w));
    else this.showBanner("波次 " + waveLabel(w));
    this.audio.wave();
    if (w === 0) this.dropCrate(this.run.segs[0].x + 180, this.run.segs[0].y);
  }

  tryUlt(): void {
    const R = this.run;
    if (!R || this.state !== "play" || R.ult < 100) return;
    R.ult = 0;
    this.playCutin("大招", SNAKES[R.char].ultName, SNAKES[R.char].color);
    this.audio.ult();
    const sc = this.dmgMul();
    if (R.char === "neon") {
      this.bullets = this.bullets.filter((b) => !b.enemy);
      for (const e of this.enemies) this.hurtEnemy(e, 280 * sc);
    } else if (R.char === "ember") this.ultFx = { type: "meteor", t: 6, tick: 0 };
    else if (R.char === "volt") this.ultFx = { type: "storm", t: 6, tick: 0 };
    else if (R.char === "frost") {
      for (const e of this.enemies) {
        e.freezeT = e.boss ? 2.5 : 5;
        e.vulnT = 5;
        this.hurtEnemy(e, 50 * sc);
      }
      this.bullets = this.bullets.filter((b) => !b.enemy);
    } else {
      for (const e of [...this.enemies]) {
        if (e.boss) this.hurtEnemy(e, e.maxHp * 0.12);
        else {
          this.pickups.push({ x: e.x, y: e.y, kind: "coin", v: 3 });
          this.killEnemy(e);
        }
      }
    }
  }

  updateUltFx(dt: number): void {
    if (!this.ultFx || !this.run) return;
    this.ultFx.t -= dt;
    this.ultFx.tick -= dt;
    if (this.ultFx.tick <= 0) {
      this.ultFx.tick = this.ultFx.type === "meteor" ? 0.12 : 0.22;
      if (this.ultFx.type === "meteor") {
        const x = this.cam.x + rnd(-this.viewW / 2, this.viewW / 2);
        const y = this.cam.y + rnd(-this.viewH / 2, this.viewH / 2);
        this.explode(x, y, 70, 90 * this.dmgMul());
      } else {
        const t = this.enemies.find((e) => !e.dead);
        if (t) this.hurtEnemy(t, 110 * this.dmgMul());
      }
    }
    if (this.ultFx.t <= 0) this.ultFx = null;
  }

  playCutin(title: string, sub: string, color: string): void {
    this.cutin = { title, sub, color, t: 1.15, snake: this.run?.char || "neon" };
    this.state = "cutin";
  }

  showBanner(text: string): void {
    this.banner = text;
    this.bannerT = 1.8;
  }

  showPlayChrome(on: boolean): void {
    $("hud").classList.toggle("hidden", !on);
    $("pauseBtn").classList.toggle("hidden", !on);
    $("soundBtn").classList.toggle("hidden", !on);
    const coarse = window.matchMedia("(pointer:coarse)").matches || window.innerWidth < 900;
    $("touch").classList.toggle("hidden", !on || !coarse);
  }

  showMenu(): void {
    this.state = "menu";
    this.run = null;
    this.showPlayChrome(false);
    $("nextBtn").classList.add("hidden");
    $("overlay").classList.remove("hidden", "play");
    const st = this.save.data.stats;
    const cards = SNAKE_IDS.map((id) => {
      const c = SNAKES[id];
      const own = !!this.save.data.chars[id];
      const sel = this.save.data.char === id;
      return `<div class="card ${own ? "" : "lock"} ${sel ? "sel" : ""}" data-act="char" data-arg="${id}" style="color:${c.color}">
        <div class="nm">${c.name}</div><div class="ds">${c.passive}</div>
        <div class="ev">大招 ${c.ultName}<br>${c.ultDesc}</div>
        <div>${own ? (sel ? "已选择" : "点击选择") : svgIcon("lock") + " " + c.cost + " 蛇魂"}</div>
      </div>`;
    }).join("");
    $("overlay").innerHTML = `<div class="panel">
      <h1>霓虹蛇 · 武装远征</h1>
      <div class="sub">开放竞技场自由移动。每节独立装甲血量，普通节副炮齐射，盘绕即可绞杀。</div>
      <h3>选择机甲蛇</h3><div class="cards">${cards}</div>
      <button data-act="start" data-hot="1">开始远征</button>
      <button class="alt" data-act="meta">进化树 ${svgIcon("soul")} ${this.save.data.souls}</button>
      <button class="alt" data-act="codex">进化图鉴</button>
      <div class="stats"><span>远征 ${st.runs}</span><span>通关 ${st.wins}</span><span>最远 ${st.bestWave}</span><span>首领 ${st.bosses}</span><span>击杀 ${st.kills}</span></div>
      <div class="sub">WASD 或方向键八向移动，鼠标指向可瞄准转向，空格冲刺，E 释放大招。手机使用虚拟摇杆。</div>
    </div>`;
  }

  showMeta(): void {
    this.state = "menu";
    const items = META.map((m) => {
      const lv = this.save.meta(m.id);
      const mx = lv >= m.max;
      const c = mx ? 0 : m.cost(lv);
      return `<div class="mi"><b>${m.name}</b> ${lv}/${m.max}<div>${m.desc}</div>
        <button data-act="buyMeta" data-arg="${m.id}" ${mx || this.save.data.souls < c ? "disabled" : ""}>${mx ? "已满级" : "蛇魂 " + c}</button></div>`;
    }).join("");
    $("overlay").innerHTML = `<div class="panel"><h2>进化树</h2><div class="sub">蛇魂 ${this.save.data.souls}</div><div class="grid">${items}</div><button data-act="menu">返回</button></div>`;
  }

  showCodex(): void {
    const html = EVOS.map((ev) => `<div class="mi"><b>${WEAPONS[ev.to].name}</b><div>${WEAPONS[ev.a].name} Lv5 + ${WEAPONS[ev.b].name}</div><div>${WEAPONS[ev.to].desc}</div></div>`).join("");
    $("overlay").innerHTML = `<div class="panel"><h2>究极进化图鉴</h2><div class="grid">${html}</div><button data-act="${this.run ? "pauseBack" : "menu"}">返回</button></div>`;
  }

  openLevelUp(): void {
    if (!this.run) return;
    this.state = "ui";
    const opts = this.rollLevelOpts(3 + this.save.meta("choice"));
    (this as Game & { lvOpts?: typeof opts }).lvOpts = opts;
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel"><h2>升级</h2><div class="cards">${opts
      .map((o, i) => `<div class="card" data-act="lv" data-arg="${i}" data-hot="${i + 1}"><div class="nm">${o.name}</div><div class="ds">${o.desc}</div></div>`)
      .join("")}</div></div>`;
  }

  rollLevelOpts(n: number): { k: string; id?: string; name: string; desc: string }[] {
    const out: { k: string; id?: string; name: string; desc: string }[] = [];
    const weapons = this.run!.segs.filter((s) => s.weaponId && !WEAPONS[s.weaponId].evo && s.weaponLv < 5);
    if (weapons[0]) out.push({ k: "wup", id: String(weapons[0].id), name: WEAPONS[weapons[0].weaponId!].name, desc: "武器升级，伤害 +28%，冷却 -6%" });
    while (out.length < n) {
      if (Math.random() < 0.45) {
        const id = pick(BASE_WEAPON_IDS);
        out.push({ k: "wnew", id, name: WEAPONS[id].name, desc: WEAPONS[id].desc });
      } else {
        const id = pick(Object.keys(PERKS));
        out.push({ k: "perk", id, name: PERKS[id].name, desc: PERKS[id].desc });
      }
    }
    return out.slice(0, n);
  }

  addPerk(id: string): void {
    if (!this.run) return;
    this.run.perks[id] = (this.run.perks[id] || 0) + 1;
    if (id === "tough") {
      this.run.segs[0].maxHp += 20;
      this.run.segs[0].hp += 20;
    }
    if (id === "nine") {
      this.run.segs[0].maxHp += 60;
      this.run.segs[0].hp = this.run.segs[0].maxHp;
    }
    if (id === "slot") this.addNormal();
  }

  showShop(): void {
    if (!this.run || this.state === "ui") return;
    this.state = "ui";
    this.renderShop();
  }

  renderShop(): void {
    const R = this.run!;
    const segs = R.segs
      .map((s, i) => {
        if (i === 0) return `<div class="shop-seg">蛇头<br>${Math.ceil(s.hp)}/${s.maxHp}</div>`;
        const band = i <= 3 ? "front" : i <= 7 ? "mid" : "rear";
        const name = s.kind === "weapon" || s.kind === "ultimate" ? WEAPONS[s.weaponId!].name : s.kind === "heavy" ? "重甲护卫" : "普通节";
        return `<div class="shop-seg ${band} ${this.shopSel === i ? "sel" : ""}" draggable="true" data-act="selSeg" data-arg="${i}" data-idx="${i}">
          ${name}<br>${s.paralyzed ? "瘫痪" : Math.ceil(s.hp) + "/" + s.maxHp}<br>${band === "front" ? "前段" : band === "mid" ? "中段" : "尾段"}
        </div>`;
      })
      .join("");
    const syn: string[] = [];
    for (let i = 1; i < R.segs.length; i++) {
      const s = R.segs[i];
      if (!s.weaponId) continue;
      const mods = computeSynergy(i, s.weaponId, R.segs[i - 1]?.weaponId || null, R.segs[i + 1]?.weaponId || null);
      if (mods.superconduct) syn.push(WEAPONS[s.weaponId].name + " 超导");
      if (mods.detonate) syn.push(WEAPONS[s.weaponId].name + " 爆燃");
      if (mods.overload) syn.push(WEAPONS[s.weaponId].name + " 同频过载");
    }
    const miss = missingHp(R.segs);
    const repairCost = miss <= 0 ? 0 : Math.max(8, Math.round(miss * 0.35));
    const offers = BASE_WEAPON_IDS.slice(0, 5)
      .map((id, i) => `<div class="card" data-act="buyW" data-arg="${id}" data-hot="${i + 1}" style="color:${WEAPONS[id].color}"><div class="nm">${WEAPONS[id].name}</div><div class="ds">${WEAPONS[id].desc}</div><div class="goldt">金币 ${28 + R.wave * 3}</div></div>`)
      .join("");
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel">
      <h2>中央补给站</h2>
      <div class="sub">金币 ${R.gold} · 拖拽或点选两节交换顺序 · 前中尾站位会高亮</div>
      <div class="shop-segs" id="shopSegs">${segs}</div>
      <div class="syn-line">${syn.join(" ｜ ") || "当前没有邻接共鸣"}</div>
      <button data-act="repair" ${R.gold < repairCost || miss <= 0 ? "disabled" : ""}>一键修复 ${repairCost} 金币</button>
      <button class="alt" data-act="fuse">手动三合一融合</button>
      <button class="alt" data-act="sell" ${this.shopSel < 1 ? "disabled" : ""}>卖出武器并退回普通节</button>
      <div class="cards">${offers}</div>
      <button data-act="nextWave">开始下一波</button>
      <button class="alt" data-act="leaveShop">返回地图</button>
    </div>`;
    this.bindShopDrag();
  }

  bindShopDrag(): void {
    const root = document.getElementById("shopSegs");
    if (!root) return;
    root.querySelectorAll<HTMLElement>(".shop-seg[data-idx]").forEach((el) => {
      el.addEventListener("dragstart", () => {
        this.dragFrom = Number(el.dataset.idx);
      });
      el.addEventListener("dragover", (e) => e.preventDefault());
      el.addEventListener("drop", () => {
        const to = Number(el.dataset.idx);
        this.swapSegs(this.dragFrom, to);
      });
    });
  }

  swapSegs(a: number, b: number): void {
    if (!this.run || a < 1 || b < 1 || a === b) return;
    const segs = this.run.segs;
    const tmp = segs[a];
    segs[a] = segs[b];
    segs[b] = tmp;
    this.syncBody();
    this.shopSel = -1;
    this.renderShop();
  }

  openRelic(): void {
    this.state = "ui";
    const ids = Object.keys(PERKS).filter((id) => PERKS[id].r >= 2).slice(0, 3);
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel"><h2>首领遗物</h2><div class="cards">${ids
      .map((id, i) => `<div class="card" data-act="relic" data-arg="${id}" data-hot="${i + 1}" style="color:${RARITY[PERKS[id].r].color}"><div class="nm">${PERKS[id].name}</div><div class="ds">${PERKS[id].desc}</div></div>`)
      .join("")}</div></div>`;
  }

  showVictory(): void {
    this.state = "ui";
    this.save.data.stats.wins++;
    this.save.persist();
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel"><h1>远征胜利</h1><div class="sub">四位首领已被击败。</div>
      <button data-act="settle">结算远征</button><button class="gold" data-act="endless">进入无尽模式</button></div>`;
  }

  runEnd(win: boolean): void {
    if (!this.run) return;
    let souls = this.run.wavesCleared * 4 + this.run.bosses * 30 + Math.floor(this.run.kills / 40) + (win ? 120 : 0) + this.run.endlessCleared * 10;
    souls = Math.round(souls * (1 + 0.2 * this.save.meta("soul")) * (1 + 0.25 * this.run.heat.filter(Boolean).length));
    this.save.data.souls += souls;
    this.save.data.stats.kills += this.run.kills;
    this.save.data.stats.endless = Math.max(this.save.data.stats.endless, this.run.endlessCleared);
    this.save.persist();
    this.state = "ui";
    this.showPlayChrome(false);
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel"><h2>${win ? "远征胜利" : "远征结束"}</h2>
      <div class="souls" style="font-size:36px">+${souls} 蛇魂</div>
      <div class="stats"><span>波次 ${this.run.wavesCleared}</span><span>击杀 ${this.run.kills}</span><span>金币 ${this.run.goldEarned}</span></div>
      <button data-act="meta">进化树</button><button class="alt" data-act="start">再来一局</button><button class="alt" data-act="menu">主菜单</button></div>`;
  }

  togglePause(): void {
    if (this.state === "play") {
      this.state = "pause";
      $("overlay").classList.remove("hidden");
      $("overlay").innerHTML = `<div class="panel"><h2>暂停</h2><button data-act="resume">继续</button><button class="alt" data-act="codex">图鉴</button><button class="alt" data-act="abandon">放弃远征</button></div>`;
    } else if (this.state === "pause") {
      this.state = "play";
      $("overlay").classList.add("hidden");
    }
  }

  onAct(act: string, arg: string): void {
    if (act === "char") {
      const id = arg as SnakeId;
      const c = SNAKES[id];
      if (!this.save.data.chars[id]) {
        if (this.save.data.souls < c.cost) return;
        this.save.data.souls -= c.cost;
        this.save.data.chars[id] = true;
      }
      this.save.data.char = id;
      this.save.persist();
      this.showMenu();
    } else if (act === "start") this.startRun();
    else if (act === "meta") this.showMeta();
    else if (act === "codex") this.showCodex();
    else if (act === "menu") this.showMenu();
    else if (act === "buyMeta") {
      const m = META.find((x) => x.id === arg);
      if (!m) return;
      const lv = this.save.meta(arg);
      if (lv >= m.max) return;
      const c = m.cost(lv);
      if (this.save.data.souls < c) return;
      this.save.data.souls -= c;
      this.save.data.meta[arg] = lv + 1;
      this.save.persist();
      this.showMeta();
    } else if (act === "go") this.startWave();
    else if (act === "lv") {
      const opts = (this as Game & { lvOpts?: { k: string; id?: string }[] }).lvOpts || [];
      const o = opts[Number(arg)];
      if (o && this.run) {
        if (o.k === "perk" && o.id) this.addPerk(o.id);
        else if (o.k === "wup") {
          const s = this.run.segs.find((x) => String(x.id) === o.id);
          if (s && s.weaponLv < 5) {
            s.weaponLv++;
            s.maxHp = weaponMaxHp(s.weaponLv);
          }
          this.checkEvolve();
        } else if (o.k === "wnew" && o.id) this.giveWeapon(o.id as WeaponId, 1);
        this.run.pendingLv = Math.max(0, this.run.pendingLv - 1);
      }
      if (this.run && this.run.pendingLv > 0) this.openLevelUp();
      else {
        this.state = "play";
        $("overlay").classList.add("hidden");
      }
    } else if (act === "selSeg") {
      const i = Number(arg);
      if (this.shopSel >= 1 && this.shopSel !== i) this.swapSegs(this.shopSel, i);
      else {
        this.shopSel = i;
        this.renderShop();
      }
    } else if (act === "repair" && this.run) {
      const miss = missingHp(this.run.segs);
      const cost = Math.max(8, Math.round(miss * 0.35));
      if (this.run.gold >= cost) {
        this.run.gold -= cost;
        repairAll(this.run.segs);
        this.renderShop();
      }
    } else if (act === "fuse") {
      this.applyFusion(true);
      this.renderShop();
    } else if (act === "sell" && this.run && this.shopSel > 0) {
      const s = this.run.segs[this.shopSel];
      if (s && (s.kind === "weapon" || s.kind === "ultimate")) {
        const refund = Math.round((28 + 10 * (s.weaponLv - 1)) * 0.6);
        this.run.gold += refund;
        s.kind = "normal";
        s.weaponId = null;
        s.paralyzed = false;
        s.maxHp = normalMaxHp(this.run.wave);
        s.hp = s.maxHp;
        s.radius = SEG.normal.radius;
        this.shopSel = -1;
        this.renderShop();
      }
    } else if (act === "buyW" && this.run) {
      const price = 28 + this.run.wave * 3;
      if (this.run.gold >= price) {
        this.run.gold -= price;
        this.giveWeapon(arg as WeaponId, 1);
        this.renderShop();
      }
    } else if (act === "nextWave") this.beginWaveIntro();
    else if (act === "leaveShop") {
      this.state = "play";
      $("overlay").classList.add("hidden");
    } else if (act === "resume") this.togglePause();
    else if (act === "pauseBack") this.togglePause();
    else if (act === "abandon") this.runEnd(false);
    else if (act === "relic") {
      this.addPerk(arg);
      this.buildArena(chapterOf(this.run!.wave));
      this.phase = "rest";
      this.state = "play";
      $("overlay").classList.add("hidden");
      this.showBanner("新章节补给站已开放");
    } else if (act === "settle") this.runEnd(true);
    else if (act === "endless" && this.run) {
      this.run.endless = true;
      this.state = "ui";
      $("overlay").innerHTML = `<div class="panel"><h2>远征热度</h2>
        ${HEAT_AFFIXES.map((h, i) => `<button class="alt" data-act="heat" data-arg="${i}">${h.name}：${h.desc}</button>`).join("")}
        <button data-act="heatGo">进入无尽</button></div>`;
    } else if (act === "heat" && this.run) {
      this.run.heat[Number(arg)] = !this.run.heat[Number(arg)];
    } else if (act === "heatGo") {
      this.buildArena(chapterOf(this.run!.wave));
      this.phase = "rest";
      this.state = "play";
      $("overlay").classList.add("hidden");
    }
  }

  renderWorld(): void {
    this.world.scale.set(this.zoom);
    this.world.x = this.viewW / 2 - this.cam.x * this.zoom;
    this.world.y = this.viewH / 2 - this.cam.y * this.zoom;
    this.fx.clear();
    const ch = CHAPTERS[chapterOf(this.run?.wave || 0)];
    this.fx.rect(0, 0, ARENA.width, ARENA.height).fill({ color: ch.bg });
    for (let x = 0; x <= ARENA.width; x += 80) this.fx.moveTo(x, 0).lineTo(x, ARENA.height).stroke({ width: 1, color: 0x1a2438, alpha: 0.35 });
    for (let y = 0; y <= ARENA.height; y += 80) this.fx.moveTo(0, y).lineTo(ARENA.width, y).stroke({ width: 1, color: 0x1a2438, alpha: 0.35 });
    this.fx.rect(0, 0, ARENA.width, ARENA.height).stroke({ width: 10, color: 0x1a2233 });
    for (const h of this.hazards) {
      if (h.kind === "boost") this.fx.rect(h.x, h.y, h.w, h.h).fill({ color: 0x1d4d62, alpha: 0.55 });
      if (h.kind === "cover" && (h.hp || 0) > 0) this.fx.rect(h.x, h.y, h.w, h.h).fill({ color: 0x2a3348 });
      if (h.kind === "vent") this.fx.circle(h.x + 35, h.y + 35, h.warn ? 54 : 28).stroke({ width: 3, color: h.warn ? 0xff3355 : 0x662211 });
      if (h.kind === "gate") this.fx.circle(h.x + 20, h.y + 20, 22).stroke({ width: 3, color: 0x9b6bff });
      if (h.kind === "tower" && (h.hp || 0) > 0) this.fx.rect(h.x, h.y, h.w, h.h).fill({ color: 0x1d6a62 });
    }
    if (this.phase === "rest") this.fx.circle(this.station.x, this.station.y, 54).stroke({ width: 3, color: 0x7dff9a });
    for (const z of this.zones) this.fx.circle(z.x, z.y, z.r).fill({ color: 0x88ff66, alpha: 0.18 });
    for (const p of this.pickups) {
      const col = p.kind === "apple" ? 0xff5d6d : p.kind === "coin" ? 0xffd24a : p.kind === "crate" ? 0xffd24a : 0x7dffcf;
      this.fx.circle(p.x, p.y, p.kind === "crate" ? 12 : 7).fill({ color: col });
    }
    for (const p of this.portals) this.fx.circle(p.x, p.y, 22).stroke({ width: 3, color: 0xc9a0ff });
    for (const a of this.altars) this.fx.rect(a.x - 12, a.y - 16, 24, 32).fill({ color: 0xff9f1c });
    for (const e of this.enemies) {
      this.fx.circle(e.x, e.y, e.r).fill({ color: e.flash > 0 ? 0xffffff : parseInt(e.color.slice(1), 16) });
      if (e.segs) for (const s of e.segs) this.fx.circle(s.x, s.y, e.r * 0.7).fill({ color: 0x14554c });
    }
    for (const b of this.bullets) {
      if (b.enemy) {
        this.fx.circle(b.x, b.y, b.r + 2).fill({ color: 0xff4d9a });
        this.fx.circle(b.x, b.y, b.r * 0.45).fill({ color: 0xffffff });
      } else this.fx.circle(b.x, b.y, b.r).fill({ color: parseInt(b.color.slice(1), 16), alpha: b.alpha });
    }
    this.syncSprites();
    if (this.cutin) {
      this.fx.rect(this.cam.x - this.viewW / 2, this.cam.y - 80, this.viewW, 160).fill({ color: 0x000000, alpha: 0.55 });
    }
  }

  syncSprites(): void {
    const keep = new Set<string>();
    const put = (key: string, tex: string, x: number, y: number, rot: number, scale = 0.55, alpha = 1) => {
      keep.add(key);
      let sp = this.sprites.get(key);
      if (!sp) {
        sp = new Sprite(this.registry.get(tex));
        sp.anchor.set(0.5);
        this.world.addChild(sp);
        this.sprites.set(key, sp);
      }
      sp.texture = this.registry.get(tex);
      sp.x = x;
      sp.y = y;
      sp.rotation = rot;
      sp.scale.set(scale);
      sp.alpha = alpha;
    };
    if (this.run) {
      for (let i = this.run.segs.length - 1; i >= 0; i--) {
        const s = this.run.segs[i];
        if (s.kind === "head") put("head", `heads/${this.run.char}`, s.x, s.y, s.ang, 0.62, s.invuln > 0 && Math.floor(this.time * 12) % 2 ? 0.45 : 1);
        else {
          const hull = s.kind === "heavy" ? "heavy" : s.kind === "ultimate" ? "ultimate" : s.kind === "weapon" ? "weapon" : "normal";
          put("h" + s.id, `hulls/${hull}`, s.x, s.y, s.ang, s.kind === "ultimate" ? 0.7 : 0.55, s.paralyzed ? 0.45 : 1);
          if (s.weaponId) put("t" + s.id, `turrets/${s.weaponId}`, s.x, s.y, s.aim, 0.5, s.paralyzed ? 0.4 : 1);
          if (s.hp < s.maxHp * 0.55) put("d" + s.id, "overlays/damage", s.x, s.y, s.ang, 0.55, 0.8);
          if (s.paralyzed) put("p" + s.id, "overlays/paralyzed", s.x, s.y, s.ang, 0.55, 0.9);
        }
      }
      const boss = this.enemies.find((e) => e.boss);
      if (boss) {
        const names = ["beetle", "furnace", "void", "python", "abyss"];
        put("boss", `bosses/${names[boss.kind]}`, boss.x, boss.y, boss.ang, 0.9);
      }
    }
    for (const [k, sp] of this.sprites) {
      if (!keep.has(k)) {
        sp.destroy();
        this.sprites.delete(k);
      }
    }
  }

  renderHud(): void {
    if (!this.run || this.state === "menu") return;
    const R = this.run;
    const head = R.segs[0];
    const chips = R.segs
      .map((s, i) => {
        const name = i === 0 ? "头" : s.kind === "heavy" ? "甲" : s.kind === "ultimate" ? "极" : s.kind === "weapon" ? "武" : "普";
        return `<div class="segchip ${s.paralyzed ? "para" : ""}">${name}<div class="hp"><i style="width:${Math.max(0, (s.hp / s.maxHp) * 100)}%"></i></div></div>`;
      })
      .join("");
    const boss = this.enemies.find((e) => e.boss);
    $("hud").innerHTML = `
      <div class="hud-tl">
        <div class="bar"><i style="width:${(head.hp / head.maxHp) * 100}%"></i></div>
        <div class="hud-label">蛇头 ${Math.ceil(head.hp)} / ${head.maxHp}</div>
        <div class="bar energy"><i style="width:${R.energy}%"></i></div>
        <div class="hud-label">冲刺能量 ${Math.floor(R.energy)}</div>
        <div class="bar ult"><i style="width:${R.ult}%"></i></div>
        <div class="hud-label">大招 ${Math.floor(R.ult)}% · ${SNAKES[R.char].ultName}</div>
        <div class="hud-label">金币 ${R.gold} · 得分 ${Math.floor(R.score)} · 蛇魂 ${this.save.data.souls}</div>
      </div>
      <div class="hud-tc">
        <div>${this.pocket ? POCKETS[this.pocket.type].name : waveLabel(R.wave)} · ${CHAPTERS[chapterOf(R.wave)].name}</div>
        <div>${this.phase === "rest" ? "休整中" : boss ? bossName(boss) : Math.max(0, Math.ceil(this.waveDur - this.waveT)) + "s"}</div>
        ${this.bannerT > 0 ? `<div>${this.banner}</div>` : ""}
        ${this.cutin ? `<div>${this.cutin.title} ${this.cutin.sub}</div>` : ""}
      </div>
      <div class="hud-tr"><canvas class="minimap" id="minimap" width="132" height="88"></canvas></div>
      <div class="hud-bc"><div class="segstrip">${chips}</div></div>`;
    this.drawMinimap();
  }

  drawMinimap(): void {
    const c = document.getElementById("minimap") as HTMLCanvasElement | null;
    if (!c || !this.run) return;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#070b12";
    ctx.fillRect(0, 0, c.width, c.height);
    const kx = c.width / ARENA.width;
    const ky = c.height / ARENA.height;
    ctx.fillStyle = "#ff4d6d";
    for (const e of this.enemies) ctx.fillRect(e.x * kx, e.y * ky, 2, 2);
    ctx.fillStyle = "#3dffd0";
    for (const s of this.run.segs) ctx.fillRect(s.x * kx, s.y * ky, 2, 2);
    ctx.strokeStyle = "#ffffff";
    ctx.strokeRect((this.cam.x - this.viewW / (2 * this.zoom)) * kx, (this.cam.y - this.viewH / (2 * this.zoom)) * ky, (this.viewW / this.zoom) * kx, (this.viewH / this.zoom) * ky);
  }

  exposeDebug(): void {
    const api = {
      game: this,
      get: () => ({
        state: this.state,
        phase: this.phase,
        run: this.run,
        enemies: this.enemies.length,
        bullets: this.bullets.length,
        save: this.save.data,
      }),
      startRun: () => this.startRun(),
      startWave: () => this.startWave(),
      skipToShop: () => {
        if (!this.run) this.startRun();
        this.phase = "rest";
        this.state = "play";
        $("overlay").classList.add("hidden");
        this.showShop();
      },
      forceCoil: () => {
        if (!this.run) return;
        const R = this.run;
        const cx = R.segs[0].x;
        const cy = R.segs[0].y;
        while (R.segs.length < 10) this.addNormal();
        for (let i = 0; i < R.segs.length; i++) {
          const a = (i / R.segs.length) * Math.PI * 2;
          R.segs[i].x = cx + Math.cos(a) * 110;
          R.segs[i].y = cy + Math.sin(a) * 110;
        }
        R.segs[0].x = R.segs[R.segs.length - 1].x;
        R.segs[0].y = R.segs[R.segs.length - 1].y;
        R.coilCd = 0;
        this.spawnEnemy("grunt", false, { x: cx, y: cy });
        this.updateCoil(0);
      },
      giveWeapon: (id: WeaponId) => this.giveWeapon(id, 1),
      hurtHead: (n: number) => this.run && this.hurtSeg(this.run.segs[0], n),
    };
    (window as unknown as { __NS: typeof api }).__NS = api;
  }
}

function overlayHidden(): boolean {
  return $("overlay").classList.contains("hidden");
}

function bossName(e: Enemy): string {
  return BOSSES[e.kind]?.name || "首领";
}
