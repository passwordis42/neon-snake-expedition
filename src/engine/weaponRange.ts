import script from "../config/dispatch.json";
import { BOMBER, bombRadiusScale } from "../config/bomber";
import { sortieLabel } from "./bomber";
import type { Game } from "./Game";
import { SNAKES } from "../config/snakes";
import { SEG } from "../config/segments";
import { isAirborne, WEAPONS, type WeaponId } from "../config/weapons";
import { patrolRadius, recallWing } from "./airWing";
import { clearSporeIntake } from "./starPlague";
import { createToastQueue } from "../gameplay/r14";
import { inspectWeaponCard } from "../gameplay/r10";
import { GAIN, specialCap, variantRank, type Tier } from "../gameplay/weaponMods";
import { clamp } from "../gameplay/math";
import { MAX_FUSION_POINTS, validFusionPoints } from "../gameplay/fusionPower";
import { rangeAccess, type RangeAccess } from "../gameplay/rangeAccess";
import { headHpWithProtocol } from "../gameplay/r12";
import { openingHeadHp } from "../config/meta";
import { openingCore, bodyCell } from "../gameplay/segmentShields";
import { syncLoadout } from "../gameplay/bodyCapacity";
import { developerModeEnabled, rangeUrl } from "../gameplay/developerMode";
import { tailIcon } from "../ui/tailIcon";
import { RangeMeter } from "../gameplay/rangeMeter";
import { areaLabel, areaSize, bladeOuterRadius, hasAreaUpgrade, hasRange, ORBIT_CAP } from "../gameplay/weaponArea";
import { signature } from "../gameplay/signature";
import { newTail, TAILS, type TailId } from "../gameplay/tail";
import { activeTailStats, castTail, resetTail, tailSkillState } from "./tailBlade";
import { TailPreview } from "./tailPreview";
import { rangeChoices, rangeHtml, rangeTails, rangeWeapons } from "../ui/weaponRange";
import { svgIcon, weaponIcon } from "../ui/icons";
import { separateFoes, updateStrikes } from "./foes";
import { RANGE_TARGET_CAP, RANGE_TARGETS, spawnRangeTargets } from "./rangeTargets";

const el = (id: string) => document.getElementById("range" + id)!;
const select = (id: string) => el(id) as HTMLSelectElement;
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
type Point = { x: number; y: number };
interface Batch { kind: string; count: number; distance: number; at?: Point }

/** 测试场有独立的页面和战斗时钟。只跑武器、敌人和特效，永远不推进波次或结算。 */
export class WeaponRange {
  useTalents = false;
  private access!: RangeAccess;
  private currentWeapon: WeaponId = "blaster";
  private currentTail: TailId = "blade";
  get weapon() { return this.currentWeapon; }
  meter = new RangeMeter();
  kills = 0;
  paused = false;
  stationary = false;
  auto = false;
  private speed = 1;
  private grade: Tier = 0;
  private halfWidth = 321;
  private halfHeight = 208;
  private mounted = false;
  private demo = true;
  private layout: Batch[] = [];
  private refill = 0;
  private noticeLeft = 0;
  private hudClock = 0;
  private readonly anchor: Point = { x: 0, y: 0 };
  private tails!: TailPreview;

  loading() {
    const splash = document.querySelector("#splash span");
    if (splash) splash.textContent = "正在准备武器测试场";
  }

  mount(g: Game) {
    document.title = "武器测试场 · 赛博蛇";
    document.getElementById("overlay")!.classList.add("hidden");
    const panel = document.createElement("div");
    panel.id = "weaponRange";
    this.access = rangeAccess(g.save.data, developerModeEnabled());
    const preview = new URLSearchParams(location.search).get("previewWeapon");
    this.currentWeapon = this.access.base.find(id=>id===preview) ?? (this.access.developer ? "stormgun" : this.access.base[0]);
    this.tails = new TailPreview(this.access.tails);
    panel.innerHTML = rangeHtml(RANGE_TARGETS, this.access);
    document.getElementById("app")!.append(panel);
    const r = g.run!;
    // 蛇头朝右，尾节在左。只挂一件，杜绝普通节副炮、尾刃与邻接加成混入读数。
    this.anchor.x = g.station.x - 100;
    this.anchor.y = g.station.y;
    r.segs.forEach((s,i) => {
      Object.assign(s, { x: this.anchor.x + (1-i)*44, y:this.anchor.y, ang:0, aim:0, invuln:0 });
      if (i > 1) Object.assign(s, { kind:"normal", weaponId:null, superTrait:undefined, mods:undefined });
    });
    r.triads = [];
    delete r.openingDraft;
    g.settings.hitstop = false;
    g.settings.shake = "off";
    g.settings.dmgNumbers = true;
    g.terrainView.finish();
    this.mounted = true;
    r.tail = newTail(this.access.tails);
    select("Tail").value = this.currentTail;
    el("Baseline").onclick = () => this.setTalents(g, false);
    el("Talents").onclick = () => this.setTalents(g, true);
    el("TailMode").onclick = () => {
      this.tails.toggle(r);
      panel.classList.toggle("tail-preview", this.tails.active);
      el("TailMode").setAttribute("aria-pressed", String(this.tails.active));
      el("TailMode").textContent = this.tails.active ? "返回主武器" : "尾武测试";
      this.equip(g, false);
    };
    const useTail = () => {
      if (this.paused || !this.tails.active) return;
      this.verifyLoadout(g);
      if (castTail(g)) this.refresh(g);
    };
    el("TailCast").onclick = useTail;
    el("Field").addEventListener("contextmenu", event => {
      if (this.tails.active) event.preventDefault();
    });
    el("Field").addEventListener("pointerdown", event => {
      if (event.target === event.currentTarget && event.pointerType === "mouse" && event.button === 2) useTail();
    });
    select("Weapon").value = this.weapon;
    select("Weapon").onchange = () => this.equip(g, true);
    select("Trait").onchange = () => this.equip(g, false);
    for (const id of ["Reach", "Area", "Special", "Fusion", "Flight", "Chill", "Load", "Tail", "Wave", "MeleeSpeed", "MeleeReach", "MeleeArc"]) select(id).onchange = () => this.equip(g, false);
    select("Target").onchange = () => {
      const boss = select("Target").value.startsWith("boss");
      select("Count").disabled = boss;
      if (boss) select("Count").value = "1";
      if (this.demo) this.clear(g);
      this.refresh(g);
    };
    el("Picks").onclick = event => {
      const item = (event.target as Element).closest<HTMLButtonElement>("button[data-index]");
      if (item) this.choose(g, Number(item.dataset.index));
    };
    el("Grades").onclick = event => {
      const item = (event.target as Element).closest<HTMLButtonElement>("button[data-grade]");
      if (!item || this.tails.active || WEAPONS[this.weapon].evo) return;
      const grade = Number(item.dataset.grade) as Tier;
      if (!Number.isInteger(grade) || grade < 0 || grade > 3 || grade === this.grade) return;
      this.grade = grade;
      this.equip(g, false);
    };
    el("Spawn").onclick = () => this.spawn(g);
    el("Clear").onclick = () => this.clear(g);
    el("Reset").onclick = () => this.replay(g);
    el("Motion").onclick = () => {
      this.stationary = !this.stationary;
      el("Motion").setAttribute("aria-pressed", String(!this.stationary));
    };
    el("Auto").onclick = () => {
      this.auto = !this.auto;
      this.refill = 0;
      el("Auto").setAttribute("aria-pressed", String(this.auto));
    };
    el("Volley").onclick = () => this.volley(g);
    el("Pause").onclick = () => this.pause(!this.paused);
    el("Speed").onclick = () => {
      this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 0.25 : 1;
      el("Speed").textContent = this.speed + "×";
    };
    el("Exit").onclick = () => location.replace(rangeUrl(false));
    let enabled = g.save.data.sound;
    const sound = () => {
      g.audio.setEnabled(enabled && g.settings.volume > 0);
      el("Sound").innerHTML = svgIcon(enabled ? "sound" : "mute",18);
      el("Sound").setAttribute("aria-pressed", String(enabled));
    };
    el("Sound").onclick = () => { enabled = !enabled; sound(); };
    sound();
    panel.addEventListener("click", ev => {
      if ((ev.target as Element).closest("button")) g.audio.interact("pickTrait");
    });
    panel.addEventListener("change", () => g.audio.interact("pickTrait"));
    el("Numbers").onclick = () => {
      g.settings.dmgNumbers = !g.settings.dmgNumbers;
      el("Numbers").setAttribute("aria-pressed",String(g.settings.dmgNumbers));
      if (!g.settings.dmgNumbers) g.floats = [];
    };
    el("Field").onclick = ev => {
      if (ev.target !== ev.currentTarget) return;
      const bounds = g.app.canvas.getBoundingClientRect();
      this.spawn(g, { x: (ev.clientX - bounds.left - g.world.x) / g.zoom,
        y: (ev.clientY - bounds.top - g.world.y) / g.zoom });
    };
    window.addEventListener("keydown", event => {
      if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.code === "KeyE" && this.tails.active && !event.isComposing) {
        event.preventDefault();
        useTail();
        return;
      }
      if (event.target instanceof HTMLSelectElement && !/^Digit[0-8]$|^Key[PNC]$/.test(event.code)) return;
      if (/^Digit[0-8]$/.test(event.code)) {
        event.preventDefault();
        this.choose(g, Number(event.code.slice(5)));
      } else if (event.code === "KeyP" || (event.code === "Space" && !(event.target instanceof HTMLButtonElement))) {
        event.preventDefault();
        this.pause(!this.paused);
      } else if (event.code === "KeyN") this.spawn(g);
      else if (event.code === "KeyC") this.clear(g);
    });
    this.fit(g);
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => this.fit(g)).observe(el("Field"));
    this.layout = [{ kind: "dummy", count: 1, distance: 0 }];
    this.equip(g, true);
    if (g.settings.battleText) {
      const line = script.test_range.lines[0];
      this.notify(line.speaker + "　" + line.text);
    }
    g.audio.playBgm("S03");
    if (document.hidden) this.pause(true);
  }

  fit(g: Game) {
    if (!this.mounted) return;
    const field = el("Field").getBoundingClientRect();
    const app = document.getElementById("app")!.getBoundingClientRect();
    // 把完整阵地对准可点击的战场，避开横竖屏控制面板。
    g.zoom = Math.min(1.72, field.width / 642, field.height / 416);
    if (!(g.zoom > 0)) { g.zoom = 1; return; }
    this.halfWidth = field.width / (2 * g.zoom);
    this.halfHeight = field.height / (2 * g.zoom);
    g.cam.x = this.anchor.x + 113 + (g.viewW/2 - field.left + app.left - field.width/2) / g.zoom;
    g.cam.y = this.anchor.y + (g.viewH/2 - field.top + app.top - field.height/2) / g.zoom;
  }

  /** 靶场镜头固定，绕到边缘的飞机也要留在可见战场内。 */
  flightBounds() {
    const x = this.anchor.x + 113, y = this.anchor.y;
    return { left:x-this.halfWidth+32, right:x+this.halfWidth-32,
      top:y-this.halfHeight+32, bottom:y+this.halfHeight-32 };
  }

  private setTalents(g: Game, enabled: boolean) {
    if (this.useTalents === enabled) return;
    this.useTalents = enabled;
    el("Baseline").setAttribute("aria-pressed", String(!enabled));
    el("Talents").setAttribute("aria-pressed", String(enabled));
    this.equip(g, false);
    const profile = this.access.developer ? "满级天赋" : "存档天赋";
    this.notify(enabled
      ? `${profile} · 伤害 +${6*g.save.meta("dmg")}% · 攻速 +${g.talent("rapidFeed")}% · 盾容 ${g.run!.segs[0].shieldMax}`
      : "标准基准 · 不计局外天赋");
  }

  private choose(g: Game, index: number) {
    if (this.tails.active) {
      if (!this.access.tails[index]) return;
      select("Tail").value = this.access.tails[index];
      this.equip(g, false);
      return;
    }
    if (!select("Trait").options[index]) return;
    select("Trait").selectedIndex = index;
    this.equip(g, false);
  }

  private equip(g: Game, changed: boolean) {
    // 切换标签、快捷键、御刃天枢复制和手工改写的选项都必须再次通过清单。
    const gun = select("Weapon"), blade = select("Tail");
    const requested = gun.value as WeaponId;
    const preview = this.tails.active;
    const allowed = this.access.weapons.includes(requested);
    if (!allowed || (preview && requested !== this.weapon)) {
      gun.innerHTML = rangeWeapons(this.access);
      gun.value = this.weapon;
    }
    const validTail = this.access.tails.includes(blade.value as TailId);
    if (!validTail) {
      blade.innerHTML = rangeTails(this.access);
      blade.value = this.currentTail;
    }
    changed = !preview && ((changed && allowed) || this.weapon !== gun.value);
    this.currentWeapon = gun.value as WeaponId;
    this.currentTail = blade.value as TailId;
    const basic = !preview && !WEAPONS[this.weapon].evo;
    el("Grades").hidden = !basic;
    select("Fusion").parentElement!.hidden = preview || basic;
    if (changed) this.grade = 0;
    for (const button of el("Grades").querySelectorAll<HTMLButtonElement>("button"))
      button.setAttribute("aria-pressed", String(basic && Number(button.dataset.grade) === this.grade));
    const copy = this.weapon === "valkyrie";
    const tail = this.currentTail;
    el("TailCast").hidden = !preview;
    select("Wave").parentElement!.hidden = !preview;
    el("Picks").setAttribute("aria-label",preview ? "快速切换尾武" : basic ? "快速切换变种" : "快速切换特性");
    select("MeleeSpeed").parentElement!.hidden = !preview;
    select("Tail").parentElement!.hidden = !preview && !copy;
    select("Tail").setAttribute("aria-label", preview ? "选择尾武" : "御刃天枢复制尾武");
    const canWiden = hasAreaUpgrade(this.weapon);
    select("Area").parentElement!.hidden = preview || !canWiden;
    const flying = isAirborne(this.weapon) && !WEAPONS[this.weapon].evo;
    select("Flight").parentElement!.hidden = preview || !flying;
    select("Load").parentElement!.hidden = preview || this.weapon !== "harrier";
    select("Chill").parentElement!.hidden = preview || this.weapon !== "frost";
    if (preview) this.tails.equip(g.run!, tail, select("Wave").value, Number(select("MeleeSpeed").value),
      Number(select("MeleeReach").value), Number(select("MeleeArc").value));
    else if (copy) this.tails.equip(g.run!, tail, "0", 0);
    else g.run!.tail = newTail(this.access.tails);
    if (preview) {
      for (const id of ["Reach", "Special"]) select(id).parentElement!.hidden = true;
      const stats = activeTailStats(g);
      el("Spec").textContent = `长度 ${stats.reach} · 接触 ${Math.round(stats.damage)}`;
      const short = { blade:"双月", saber:"长刀", axe:"战斧", saw:"链锯", hammer:"重锤", lance:"星枪", hook:"磁钩", disc:"飞轮", aegis:"棱盾" };
      el("Picks").innerHTML = this.access.tails.map((id, n) =>
        `<button data-index="${n}" aria-label="${TAILS[id].name}" aria-pressed="${tail === id}">${tailIcon(id)}<span>${short[id]}</span></button>`
      ).join("");
      el("Desc").textContent = `接触间隔 ${+stats.period.toFixed(3)} 秒 · 尾技冷却 ${+stats.cooldown.toFixed(2)} 秒。${stats.skill} · ${stats.skillDesc}${stats.wave ? "。出招时" + stats.effect : ""}`;
      this.replay(g);
      return;
    }
    const w = WEAPONS[this.weapon], s = g.run!.segs[1];
    const traits = rangeChoices(this.weapon), chooser = select("Trait");
    if (changed) {
      const reach = this.weapon === "harrier" ? "出击半径" : this.weapon === "blade" ? "外圈直径" : "射程";
      select("Reach").setAttribute("aria-label",reach+"加成");
      const steps = this.weapon === "blade" ? [0,...GAIN.orbit,ORBIT_CAP] : [0,25,50,100];
      select("Reach").replaceChildren(...steps.map(n => new Option(reach+"+"+n+"%",String(n))));
      chooser.replaceChildren(...traits.map(t => new Option(t.name,t.id)));
      for (const id of ["Reach", "Area", "Special", "Fusion", "Flight", "Chill", "Load"]) select(id).value = "0";
    }
    const ranged = hasRange(this.weapon);
    select("Reach").parentElement!.hidden = !ranged;
    const mod = select("Special");
    mod.parentElement!.hidden = !!w.evo;
    // 传奇的第三阶只随武器品质开放，变种阶数不会影响上限。
    const cap = specialCap(this.grade);
    if (mod.options.length !== cap + 1) {
      const keep = Math.min(cap, Number(mod.value));
      mod.replaceChildren(...["无专属","专属 I","专属 II","专属 III"].slice(0,cap+1).map((label,i) => new Option(label,String(i))));
      mod.value = String(keep);
    }
    const orbit = this.weapon === "blade" ? Number(select("Reach").value) : 0;
    const range = ranged && this.weapon !== "blade" ? Number(select("Reach").value) : 0;
    const area = canWiden ? Number(select("Area").value) : 0;
    const flightSpeed = flying ? Number(select("Flight").value) : 0;
    const bombLoad = this.weapon === "harrier" ? Number(select("Load").value) : 0;
    const chillRate = this.weapon === "frost" ? Number(select("Chill").value) : 0;
    const special = w.evo ? 0 : Number(mod.value);
    // 超级武器按全体强化模拟，不写入单件改装。
    g.run!.perks.allRange = w.evo ? range : 0;
    g.run!.perks.allArea = w.evo ? area : 0;
    const i = Math.max(0, traits.findIndex(t => t.id === chooser.value));
    const choice = traits[i];
    if (chooser.value !== choice.id) chooser.value = choice.id;
    const kind = w.evo ? "ultimate" : "weapon";
    Object.assign(s, {
      kind, weaponId: this.weapon, weaponLv: 1, grade: basic ? this.grade : undefined,
      fusionPoints: w.evo ? validFusionPoints(Number(select("Fusion").value)) : undefined,
      hp: SEG[kind].hp, maxHp: SEG[kind].hp,
      radius: SEG[kind].radius, armor: SEG[kind].armor, twin: false,
      superTrait: w.evo && i ? choice.id : undefined,
      mods: !w.evo && (i || range || orbit || area || special || flightSpeed || bombLoad || chillRate)
        ? { damage:0, rate:0, range, orbit, area, special, flightSpeed, bombLoad, chillRate, variant:i ? Number(choice.id) : undefined } : undefined,
    });
    el("Icon").innerHTML = weaponIcon(this.weapon,34);
    const radius = this.weapon === "harrier" ? "每架 "+(BOMBER.load+bombLoad)+" 枚"
      : isAirborne(this.weapon) ? "追击半径 " + Math.round(patrolRadius(g, s))
      : this.weapon === "blade" ? "外圈直径 " + Math.round(2 * bladeOuterRadius(g.globalRange(), orbit, s.mods?.variant))
      : ranged ? "射程 " + Math.round(w.range * (1 + range / 100)) : this.weapon === "mine" ? "尾部布雷" : "原地释放";
    el("Spec").textContent = `${radius} · ${areaLabel(this.weapon)} ${areaSize(this.weapon, (1 + area / 100) * (this.weapon === "harrier" ? bombRadiusScale(s.mods?.variant) : 1))}`;
    el("Picks").innerHTML = traits.map((t,n) =>
      `<button data-index="${n}" aria-label="${t.name}" title="${t.name}" aria-pressed="${n === i}">${w.evo && n ? `<span class="rg-digit">${n}</span><span class="rg-name">${t.name}</span>` : n ? variantRank(Number(t.id)) : t.name}</button>`
    ).join("");
    const spec = signature(this.weapon, special);
    el("Desc").textContent = special ? `${spec.name} · ${spec.desc}${i ? "。 " + choice.desc : ""}` : choice.desc;
    if (copy) el("Desc").textContent = `复制${TAILS[tail].name} · ${choice.desc}`;
    const stats = inspectWeaponCard({ id:this.weapon, grade:s.grade, mods:s.mods, fusionPoints:s.fusionPoints, perks:{allRate:g.talent("rapidFeed")} });
    const summary = document.createElement("span");
    if (basic) {
      const rate = this.weapon === "harrier" ? `装填 ${stats.interval.toFixed(2)} 秒`
        : stats.interval ? `攻速 ${(1/stats.interval).toFixed(2)} 次/秒` : `转速 ${stats.rotation} 圈/秒`;
      summary.id = "rangeGradeStats";
      summary.textContent = `基础伤害 ${stats.damage} · ${rate}`;
    } else {
      summary.id = "rangeFusionStats";
      summary.textContent = `合体品质 ${s.fusionPoints}/${MAX_FUSION_POINTS} · 基础伤害 ${stats.damage}`;
    }
    el("Desc").prepend(summary);
    this.replay(g);
  }

  private wipe(g: Game) {
    const r = g.run!, s = r.segs[1];
    g.enemies = []; g.bossParts = []; g.bullets = []; g.zones = [];
    g.strikes = []; g.spirals = []; g.hazards = []; g.pickups = [];
    g.vfx = []; g.floats = []; g.healLinks = []; g.fxs.clear();
    g.particles.forEachAlive(p => { p.alive = false; });
    g.bladeClock.clear(); g.contactClock.clear(); g.tactics.reset();
    recallWing(s);
    clearSporeIntake(s);
    g.combatToasts = createToastQueue();
    g.syncCombatToastDom();
    g.overexpose = g.p2Banner = g.shake = 0;
    g.p2Shock = null;
    g.p2CueShown = false;
    g.time = r.runT = r.dmgAcc = r.ult = 0;
    g.pulseBurst.clear();
    resetTail(r);
    if (this.tails.active) this.tails.pose(r, this.anchor);
    for (const seg of r.segs) seg.slowFireT = 0;
    r.dmgByWeapon = {};
    r.overkill = r.partDamage = 0;
    // 切回主武器时按当前天赋重建核心，试装蛇身长度不影响生命。
    const h = r.segs[0];
    const hp = openingHeadHp(SNAKES[r.char].hp, this.useTalents ? g.save.data.meta : undefined);
    const core = openingCore(headHpWithProtocol(hp, g.protocolMods()), this.useTalents ? g.talent("headShield") : 0);
    Object.assign(h, core, { shield:0 });
    syncLoadout(r.segs);
    for (let i=1; i<r.segs.length; i++) Object.assign(r.segs[i], bodyCell());
    Object.assign(s,{ aim:0, cd:0, slowFireT:0, recoil:0, bladePose:undefined, bladeClockT:0, barrelHeat:0, barrelGrace:0, guardT:0 });
    this.meter = new RangeMeter();
    this.kills = this.refill = this.noticeLeft = 0;
    el("Notice").textContent = "";
  }

  private clear(g: Game) {
    this.demo = false;
    this.layout = [];
    this.auto = false;
    el("Auto").setAttribute("aria-pressed","false");
    this.wipe(g);
    this.refresh(g);
  }

  private replay(g: Game) {
    this.wipe(g);
    for (const batch of this.layout) this.deploy(g, batch);
    this.refresh(g);
  }

  private deploy(g: Game, batch: Batch) {
    const s = g.run!.segs[1];
    let at = batch.at;
    let distance = batch.distance;
    if (!at && this.tails.active) at = this.tails.target(this.anchor, distance, g.run!.tail!);
    if (!at && !distance) {
      if (this.weapon === "mine") {
        const tail = g.run!.segs.at(-1)!;
        at = { x:tail.x - 18, y:tail.y };
      } else if (this.weapon === "thousand") distance = (s.superTrait === "blade_extra" ? 168 : 132) * g.globalRange();
      else if (this.weapon === "blade") distance = bladeOuterRadius(g.globalRange(), s.mods?.orbit, s.mods?.variant);
      else distance = Math.min(184, WEAPONS[this.weapon].range * 0.78);
    }
    return spawnRangeTargets(g,batch.kind,batch.count,distance,at);
  }

  private spawn(g: Game, at?: Point) {
    if (this.demo) {
      this.demo = false;
      this.layout = [];
      this.wipe(g);
    }
    const batch: Batch = { kind: select("Target").value, count: Number(select("Count").value),
      distance: Number(select("Distance").value), at };
    if (!g.enemies.length) this.layout = [];
    const added = this.deploy(g, batch);
    if (added) {
      this.layout.push({ ...batch, count:added });
      // 仅保留一场上限的布阵记录，持续补怪时不会无限增长。
      let excess = this.layout.reduce((sum, b) => sum + b.count, 0) - RANGE_TARGET_CAP;
      while (excess > 0) {
        const first = this.layout[0], removed = Math.min(first.count, excess);
        first.count -= removed;
        excess -= removed;
        if (!first.count) this.layout.shift();
      }
    }
    if (added < batch.count) this.notify(batch.kind.startsWith("boss") ? "场内只能有一位首领" : "阵地已满，可先清场");
    this.refresh(g);
  }

  private volley(g: Game) {
    const h = this.tails.active ? g.run!.segs.at(-1)! : g.run!.segs[0];
    const offset=this.tails.active ? 204 : 300;
    const before = g.bullets.length;
    for (const a of [-0.48,-0.24,0,0.24,0.48]) {
      g.spawnBullet(h.x + Math.cos(a)*offset,h.y + Math.sin(a)*offset,a+Math.PI,
        {enemy:true, spd:175, dmg:1, r:7, color:"#ff3568", life:2.8, alpha:1});
    }
    if (before === g.bullets.length) this.notify("场上敌弹已满");
  }

  hit(dmg: number, source?: string) {
    if (source === (this.tails.active ? "tail_blade" : this.weapon)) this.meter.hit(dmg);
  }

  pause(value: boolean) {
    if (!this.mounted) return;
    this.paused = value;
    el("Pause").textContent = value ? "继续" : "暂停";
    el("Pause").setAttribute("aria-pressed", String(value));
    el("Stopped").hidden = !value;
  }

  private notify(msg: string) {
    el("Notice").textContent = msg;
    this.noticeLeft = 2;
  }

  private refresh(g: Game) {
    for (const [id,value] of [["Total",this.meter.total],["Peak",this.meter.peak],["Dps",this.meter.dps]] as const) {
      const out = el(id);
      const full = number.format(value);
      out.title = full;
      out.textContent = value >= 1e8 ? number.format(value / 1e8) + "亿"
        : value >= 1e5 ? number.format(value / 1e4) + "万" : value >= 1e4 ? number.format(Math.round(value)) : full;
    }
    el("Kills").textContent = String(this.kills);
    el("Population").textContent = `场上 ${g.enemies.length} / ${RANGE_TARGET_CAP}`;
    const h = g.run!.segs[0], s = g.run!.segs[1], enemies = g.enemies;
    const boss = enemies.find(e=>e.boss);
    if (this.tails.active) {
      const rig = g.run!.tail!;
      const { active, left, ready } = tailSkillState(g);
      const button = el("TailCast") as HTMLButtonElement;
      button.disabled = !ready || this.paused;
      button.textContent = this.paused ? "暂停" : active ? "出招中" : !ready && left > 0 ? "冷却 " + (Math.ceil(left*10)/10).toFixed(1) + "s" : "释放尾技";
      el("Live").textContent = `${TAILS[rig.id].name} · ${TAILS[rig.id].skill}`;
      el("Hint").textContent = rig.id === "aegis" ? "发射敌弹后点尾技反射" : rig.id === "hook" ? "刷普通移动敌人测试钩锁" :
        g.isTouchUi() ? "点尾技出招一次" : "右键或 E 释放尾技";
      return;
    }
    el("Live").textContent = boss ? `首领生命 ${Math.ceil(boss.hp)} / ${Math.ceil(boss.maxHp)}`
      : this.weapon === "harrier" ? sortieLabel(s)
      : s.superTrait === "plague_charge" ? `大招能量 ${Math.round(g.run!.ult)} / 100`
      : s.superTrait === "plague_shield" ? `蛇头护盾 ${number.format(h.shield ?? 0)} / ${h.shieldMax}`
      : s.superTrait === "storm_triple" ? `枪管热量 ${Math.round((s.barrelHeat ?? 0)*100)}%`
      : `目标 ${enemies.length} · ${this.paused ? "暂停" : "自动开火"}`;
    const near = this.weapon === "harrier" ? null : g.nearest(s.x,s.y,Infinity);
    const airborne = isAirborne(this.weapon);
    const multiplier = hasRange(this.weapon) ? (1 + (s.mods?.range || 0) / 100) * g.globalRange()
      : (1 + (s.mods?.area || 0) / 100) * g.globalArea();
    const far = near && Math.hypot(near.x-s.x,near.y-s.y) > (airborne ? patrolRadius(g, s) : WEAPONS[this.weapon].range * multiplier);
    el("Hint").textContent = s.superTrait === "zero_deep" && enemies.every(e=>e.rangeDummy) ? "刷普通怪测试击杀冰爆"
      : s.superTrait === "star_pull" && (this.stationary || enemies.every(e=>e.rangeDummy)) ? "开启敌人行动，刷普通怪看牵引"
      : s.superTrait === "plague_charge" && enemies.length < 3 ? "一次刷 3 个以上的目标看回能"
      : ["storm_chain","storm_bounce","blade_arc","cluster_swarm","star_satellite","carrier_chain"].includes(typeof s.superTrait === "string" ? s.superTrait : "") && enemies.length < 2 ? "多刷几个目标看连锁攻击"
      : this.weapon === "blade" ? "选择适配距离，目标会出现在外圈刃轨上"
      : this.weapon === "mine" ? "地雷在尾节附近触发"
      : s.superTrait === "carrier_guard" || s.superTrait === "zero_guard" ? "点「发射敌弹」测试拦截"
      : this.weapon === "harrier" ? "靠近敌群后在目标上空投弹，返航后装填"
      : far ? "超出射程，试试近处放怪" : airborne ? "飞行武器自动追敌，失去目标后返航" : "点按战场指定刷怪位置";
  }

  private verifyLoadout(g: Game) {
    // 普通试用只挂一件。开发者的组合伤害试验允许在阵地上额外挂载武器。
    if (this.access.developer) return;
    const r = g.run!;
    if ((!this.tails.active && r.segs[1].weaponId !== this.weapon) || !r.tail || !this.access.tails.includes(r.tail.id)) {
      this.equip(g, false);
    }
    for (let i = this.tails.active ? 1 : 2; i < r.segs.length; i++) {
      const s = r.segs[i];
      if (s.weaponId) Object.assign(s,{kind:"normal",weaponId:null,mods:undefined,superTrait:undefined,fusionPoints:undefined});
    }
  }

  frame(g: Game, real: number) {
    this.verifyLoadout(g);
    const r = g.run!;
    const dt = real * this.speed;
    if (!this.paused && dt > 0) {
      this.meter.tick(dt);
      g.time += dt;
      r.runT += dt;
      if (this.auto && !g.enemies.length) {
        this.refill += dt;
        if (this.refill >= 0.75) { this.refill = 0; this.spawn(g); }
      } else this.refill = 0;
      for (const s of r.segs) s.slowFireT = Math.max(0, (s.slowFireT || 0) - dt);
      g.fxs.weaponPass = true;
      if (this.tails.active) this.tails.update(g, this.anchor, dt);
      else {
        g.tickWeaponTraits(dt);
        g.updateWeapons(dt);
      }
      g.fxs.weaponPass = false;
      g.updateBullets(dt);
      g.tactics.update(g,dt);
      g.updateEnemies(dt);
      if (!this.stationary && !g.enemies.some(e=>e.rangeDummy)) separateFoes(g);
      // 蛇头和镜头固定，防止逃跑、传送的目标离开可见区域后再也无法命中。
      const cx = this.anchor.x + 113, cy = this.anchor.y;
      for (const e of g.enemies) {
        e.x = clamp(e.x, cx - this.halfWidth + e.r, cx + this.halfWidth - e.r);
        e.y = clamp(e.y, cy - this.halfHeight + e.r, cy + this.halfHeight - e.r);
      }
      if (!g.enemies.length) { g.bladeClock.clear(); g.contactClock.clear(); }
      updateStrikes(g,dt);
      g.updateR3(dt);
      g.tickR14(dt);
      g.updateFx(dt);
      for (const seg of r.segs) seg.recoil = Math.max(0, (seg.recoil ?? 0) - dt);
      // 重力牵引等首领招式不得把固定靶场中的蛇头拖出画面。
      r.segs[0].x = this.anchor.x + (this.tails.active ? this.tails.headX : 44);
      r.segs[0].y = this.anchor.y;
    }
    if (this.noticeLeft > 0 && (this.noticeLeft -= real) <= 0) el("Notice").textContent = "";
    if ((this.hudClock += real) >= 0.1) { this.hudClock = 0; this.refresh(g); }
    g.renderWorld();
  }
}
