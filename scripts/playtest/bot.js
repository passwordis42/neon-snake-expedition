/* 注入页面的试玩机器人：关掉渲染，用固定步长快进整局，并记录受伤来源。新旧版本共用同一套策略。 */
window.__bot = (() => {
  const TAU = Math.PI * 2;
  const DT = 1 / 60;

  function seed(a) {
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const wallGap = (w, x, y) => {
    const q = Math.min(w.round || 0, w.w / 2, w.h / 2);
    const px = Math.max(w.x + q, Math.min(w.x + w.w - q, x));
    const py = Math.max(w.y + q, Math.min(w.y + w.h - q, y));
    return Math.hypot(x - px, y - py) - q;
  };

  function blocked(walls, x, y, r) {
    if (x < 70 || y < 70 || x > 3530 || y > 2330) return true;
    for (const w of walls) if (wallGap(w, x, y) < r) return true;
    return false;
  }

  function sightBlocked(walls, x1, y1, x2, y2) {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 22);
    for (let i = 1; i < n; i++) {
      const x = x1 + ((x2 - x1) * i) / n;
      const y = y1 + ((y2 - y1) * i) / n;
      for (const w of walls) if (wallGap(w, x, y) < 2) return true;
    }
    return false;
  }

  const RANGED = new Set(["shooter", "sniperE", "boss"]);

  /** 从洞里走到最近的开放洞口：沿洞道骨架找路，返回下一个路点。 */
  function wayOut(c, h, avoid) {
    const near = c.nodes.map((n, i) => [Math.hypot(n.x - h.x, n.y - h.y) - n.r * 0.5, i]).sort((a, b) => a[0] - b[0])[0][1];
    const len = c.nodes.map(() => 1e9);
    const prev = c.nodes.map(() => -1);
    len[near] = 0;
    for (let k = 0; k < c.nodes.length; k++)
      for (const [i, j] of c.edges)
        for (const [a, b] of [[i, j], [j, i]]) {
          const d = len[a] + Math.hypot(c.nodes[a].x - c.nodes[b].x, c.nodes[a].y - c.nodes[b].y);
          if (d < len[b]) {
            len[b] = d;
            prev[b] = a;
          }
        }
    let best = null;
    c.mouths.forEach((m, i) => {
      if (m.plugged || i === avoid) return;
      const n = c.nodes.findIndex((q) => q.x === m.x && q.y === m.y);
      if (!best || len[n] < best.d) best = { d: len[n], n, m };
    });
    if (!best) return null;
    const path = [best.n];
    while (path[0] !== near) path.unshift(prev[path[0]]);
    const out = { x: best.m.x + Math.cos(best.m.ang) * 170, y: best.m.y + Math.sin(best.m.ang) * 170 };
    const at = c.nodes[near];
    if (path.length === 1) return Math.hypot(at.x - h.x, at.y - h.y) > 60 ? at : out;
    const next = c.nodes[path[1]];
    // 已经越过最近节点就直接去下一个
    const passed = (h.x - at.x) * (next.x - at.x) + (h.y - at.y) * (next.y - at.y) > 0 || Math.hypot(at.x - h.x, at.y - h.y) < 60;
    return passed ? next : at;
  }

  /** 在窄道里朝路点走，只躲墙。 */
  function thread(g, st, tx, ty) {
    const h = g.run.segs[0];
    const want = Math.atan2(ty - h.y, tx - h.x);
    const near = g.terrain.walls.filter((w) => w.hp > 0 && Math.abs(w.x + w.w / 2 - h.x) < 260 && Math.abs(w.y + w.h / 2 - h.y) < 260);
    let low = 1e9;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU;
      let cost = 1 - Math.cos(a - want) + (1 - Math.cos(a - g.run.heading)) * 0.15;
      for (const t of [26, 60, 100]) if (blocked(near, h.x + Math.cos(a) * t, h.y + Math.sin(a) * t, 23)) cost += (130 - t) / 40;
      if (cost < low) {
        low = cost;
        st.heading = a;
      }
    }
    g.input.dashing = false;
  }

  /** 报警后离开山洞，和看得见倒计时圈的玩家一样。返回 true 表示已接管操作。 */
  function leave(g, st) {
    const c = g.tactics?.cave;
    if (!c || (c.heat < 2.6 && c.gasT <= 0)) return false;
    const p = wayOut(c, g.run.segs[0], c.target);
    if (!p) return false;
    thread(g, st, p.x, p.y);
    return true;
  }

  /** 从目标往外铺一张步数图，让机器人像人一样绕过弧形岩体，而不是顶在上面。 */
  const CW = 60;
  const GX = 60;
  const GY = 40;
  function route(g, st, goal) {
    const h = g.run.segs[0];
    const T = g.terrain;
    const live = T.walls.reduce((n, w) => n + (w.hp > 0 ? 1 : 0), 0);
    if (st.walls !== T.walls || st.live !== live) {
      st.walls = T.walls;
      st.live = live;
      st.grid = new Uint8Array(GX * GY);
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) if (blocked(T.walls.filter((w) => w.hp > 0), (i + 0.5) * CW, (j + 0.5) * CW, 26)) st.grid[j * GX + i] = 1;
    }
    const cell = (x, y) => Math.max(0, Math.min(GY - 1, Math.floor(y / CW))) * GX + Math.max(0, Math.min(GX - 1, Math.floor(x / CW)));
    const far = new Int16Array(GX * GY).fill(-1);
    const from = cell(goal.x, goal.y);
    const to = cell(h.x, h.y);
    const q = [from];
    far[from] = 0;
    for (let k = 0; k < q.length && far[to] < 0; k++) {
      const c = q[k];
      const cx = c % GX;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const y = Math.floor(c / GX) + dy;
        if (cx + dx < 0 || cx + dx >= GX || y < 0 || y >= GY) continue;
        const n = y * GX + cx + dx;
        if (far[n] >= 0 || (st.grid[n] && n !== to)) continue;
        far[n] = far[c] + 1;
        q.push(n);
      }
    }
    if (far[to] < 0) return goal;
    let c = to;
    let out = goal;
    for (let k = 0; k < 4 && far[c] > 0; k++) {
      let next = -1;
      for (const d of [1, -1, GX, -GX]) if (far[c + d] === far[c] - 1) next = c + d;
      if (next < 0) break;
      c = next;
      const p = { x: ((c % GX) + 0.5) * CW, y: (Math.floor(c / GX) + 0.5) * CW };
      if (k && sightBlocked(T.walls.filter((w) => w.hp > 0), h.x, h.y, p.x, p.y)) break;
      out = p;
    }
    return out;
  }

  /** 朝 24 个方向各推演一小段，挑代价最低的方向。policy: roam 不找掩体，cover 主动用掩体和山洞。 */
  function steer(g, st, policy) {
    if (leave(g, st)) return;
    const R = g.run;
    const h = R.segs[0];
    const T = g.terrain;
    const near = T.walls.filter((w) => w.hp > 0 && Math.abs(w.x + w.w / 2 - h.x) < 420 && Math.abs(w.y + w.h / 2 - h.y) < 420);
    const foes = g.enemies.filter((e) => !e.dead && Math.abs(e.x - h.x) < 620 && Math.abs(e.y - h.y) < 620);
    const shots = g.bullets.filter((b) => b.enemy && Math.abs(b.x - h.x) < 320 && Math.abs(b.y - h.y) < 320);
    const danger = g.strikes.filter((s) => s.delay < 0.5);
    const vents = [...g.zones.filter((z) => z.kind === "vent"), ...g.hazards.filter((z) => z.kind === "vent" && z.warn).map((z) => ({ x: z.x + z.w / 2, y: z.y + z.h / 2, r: 54 }))];
    const guns = foes.filter((e) => RANGED.has(e.type));
    const hurt = h.hp / h.maxHp;
    let goal = null;
    let best = -1e9;
    for (const p of g.pickups) {
      const d = Math.hypot(p.x - h.x, p.y - h.y);
      const v = (p.kind === "apple" ? 260 + (1 - hurt) * 900 : p.kind === "crate" ? 700 : p.kind === "relic" ? 600 : 130) - d;
      if (v > best && !blocked(near, p.x, p.y, 20)) {
        best = v;
        goal = p;
      }
    }
    if (policy === "cover" && T.caves && guns.length) {
      for (const c of T.caves) {
        if (c.ruined || c.heat > (st.inCave ? 3.4 : 0.8)) continue;
        for (const m of c.mouths) {
          if (m.plugged) continue;
          const d = Math.hypot(m.x - h.x, m.y - h.y);
          if (d < 420 && 520 - d + guns.length * 90 > best) {
            best = 520 - d + guns.length * 90;
            goal = c.nodes[Math.floor(c.nodes.length / 2)];
          }
        }
      }
    }
    if (!goal || best < -600) goal = { x: 1800 + Math.cos(g.time * 0.18) * 900, y: 1200 + Math.sin(g.time * 0.18) * 620 };
    if (sightBlocked(near, h.x, h.y, goal.x, goal.y)) goal = route(g, st, goal);
    const ga = Math.atan2(goal.y - h.y, goal.x - h.x);
    let pick = R.heading;
    let low = 1e9;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      let cost = (1 - Math.cos(a - ga)) * 34 + (1 - Math.cos(a - R.heading)) * 9;
      for (const t of [0.14, 0.32, 0.55, 0.85]) {
        const x = h.x + Math.cos(a) * 240 * t;
        const y = h.y + Math.sin(a) * 240 * t;
        if (blocked(near, x, y, 24)) {
          cost += 260 * (1.1 - t);
          break;
        }
        for (const e of foes) {
          const d = Math.hypot(e.x - x, e.y - y) - e.r - 22;
          if (d < 120) cost += ((120 - Math.max(0, d)) ** 2) * 0.006 * (e.boss ? 2.4 : 1);
        }
        for (const b of shots) {
          const d = Math.hypot(b.x + b.vx * t - x, b.y + b.vy * t - y);
          if (d < 52) cost += (52 - d) * 2.4;
        }
        for (const z of vents) if (Math.hypot(z.x - x, z.y - y) < z.r + 26) cost += 60;
        for (const s of danger) {
          const d = Math.hypot(s.x - x, s.y - y) - s.r - 24;
          if (d < 0 && s.t < t + 0.6) cost += 120;
        }
        if (policy === "cover" && t > 0.5) for (const e of guns) if (!sightBlocked(near, e.x, e.y, x, y)) cost += 16;
      }
      if (cost < low) {
        low = cost;
        pick = a;
      }
    }
    st.heading = pick;
    const boxed = low > 230 && R.energy > 40;
    g.input.dashing = boxed || (g.input.dashing && R.energy > 25 && low > 130);
  }

  /** 躲洞策略：钻进最近的洞就在里面打转，camp 永不出来，hop 报警就换一个洞。 */
  function hide(g, st, policy) {
    const h = g.run.segs[0];
    const caves = g.terrain.caves || [];
    if (!caves.length) return steer(g, st, "roam");
    let c = caves.find((x) => x.id === st.cave);
    if (!c || c.ruined || (policy === "hop" && c.heat > 3)) {
      const open = caves.filter((x) => !x.ruined && x !== c && (policy !== "hop" || x.heat < 1.5));
      c = open.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
      if (!c) return steer(g, st, "roam");
      st.cave = c.id;
      st.leg = 0;
    }
    const here = g.tactics?.cave;
    if (here && here !== c) {
      const p = wayOut(here, h, here.target);
      if (p) return thread(g, st, p.x, p.y);
    }
    const mid = c.nodes.reduce((a, b) => (b.r > a.r ? b : a));
    const inside = c.nodes.some((n) => Math.hypot(n.x - h.x, n.y - h.y) < n.r);
    let tx = mid.x;
    let ty = mid.y;
    if (!inside) {
      const m = c.mouths.filter((x) => !x.plugged).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] || c.mouths[0];
      const out = { x: m.x + Math.cos(m.ang) * 110, y: m.y + Math.sin(m.ang) * 110 };
      const lined = Math.hypot(h.x - out.x, h.y - out.y) < 80;
      if (lined) st.leg = 1;
      if (Math.hypot(h.x - m.x, h.y - m.y) > 260) st.leg = 0;
      tx = st.leg ? mid.x : out.x;
      ty = st.leg ? mid.y : out.y;
      if (st.leg) {
        tx = m.x - Math.cos(m.ang) * 60;
        ty = m.y - Math.sin(m.ang) * 60;
      }
    } else {
      const d = Math.hypot(mid.x - h.x, mid.y - h.y);
      if (d < mid.r - 34) {
        const a = Math.atan2(h.y - mid.y, h.x - mid.x) + 0.9;
        tx = mid.x + Math.cos(a) * (mid.r - 60);
        ty = mid.y + Math.sin(a) * (mid.r - 60);
      } else {
        let k = c.nodes[0];
        for (const n of c.nodes) if (Math.hypot(n.x - h.x, n.y - h.y) < Math.hypot(k.x - h.x, k.y - h.y)) k = n;
        const i = c.nodes.indexOf(k);
        const j = i + Math.sign(c.nodes.indexOf(mid) - i);
        tx = c.nodes[j].x;
        ty = c.nodes[j].y;
      }
    }
    thread(g, st, tx, ty);
  }

  function ui(g) {
    if (g.bossCutin) g.skipBossCutin();
    if (g.state === "cutin") g.state = "play";
    const shop = g.state === "ui" && document.querySelector("#overlay .shop-panel");
    if (g.phase === "rest" && (g.state === "play" || shop)) {
      g.dispatchAct("repair", "");
      if (g.run.triads.some((p) => p.ready)) g.confirmEvolve();
      for (const el of [...document.querySelectorAll('#overlay .shop-offer[data-act="buyW"]')].slice(0, 3)) {
        g.dispatchAct("buyW", el.dataset.arg || "");
        if (g.run.pendingBranches.length) return;
      }
      if (g.run.triads.some((p) => p.ready)) g.confirmEvolve();
      g.beginWaveIntro();
      return;
    }
    if (g.state !== "ui") return;
    const el = document.querySelector('#overlay [data-act="go"]') || document.querySelector('#overlay [data-hot]') || document.querySelector("#overlay [data-act]");
    if (el) g.dispatchAct(el.dataset.act, el.dataset.arg || "");
    else g.state = "play";
  }

  /** 盘踞操作。wise: 弹幕或落点临近才盘，护盾低或蓄满就放；gas: 只在毒烟里盘；always: 能盘就盘；cave: 只在洞里能盘就盘 */
  function coilKey(g, st, mode) {
    const c = g.coil?.s;
    if (!c || !mode) return;
    const h = g.run.segs[0];
    const up = c.phase === "gather" || c.phase === "hold";
    const cave = g.tactics?.cave;
    let want = false;
    if (mode === "always") want = up || c.hp >= 0.3;
    else if (mode === "cave") want = !!cave && (up || c.hp >= 0.3);
    else if (mode === "gas") want = !!cave && cave.gasT > 0 && (up ? c.hp > 0.06 : c.hp >= 0.3);
    else {
      let n = 0;
      for (const b of g.bullets) if (b.enemy && !g.run.segs[0].cover && Math.hypot(b.x - h.x, b.y - h.y) < 230 && (h.x - b.x) * b.vx + (h.y - b.y) * b.vy > 0) n++;
      for (const e of g.enemies) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < 150 + e.r) n += e.boss ? 3 : 0.8;
      for (const q of g.strikes) if (q.delay < 0.3 && q.t < 0.5 && Math.hypot(q.x - h.x, q.y - h.y) < q.r + 60) n += 1.5;
      want = up ? c.hp > 0.3 && c.charge < 1 && (n >= 1 || c.heldT < 0.5) && c.heldT < 3 : c.hp > 0.6 && n >= 4;
    }
    if (want) g.input.coilBy = "key";
    g.input.coiling = want && c.phase !== "broken";
  }

  async function play(opt) {
    const g = window.__NS.game;
    seed(opt.seed);
    g.app.ticker.stop();
    for (const k of ["renderWorld", "renderHud", "syncTouchChrome"]) g[k] = () => {};
    g.audio.setEnabled(false);
    g.save.data.char = opt.char || "neon";
    g.save.data.meta = {};
    g.save.data.heat = 0;
    const st = { heading: 0, inCave: false };
    g.input.desiredHeading = () => st.heading;
    const out = { seed: opt.seed, policy: opt.policy, head: 0, body: 0, hits: { head: 0, body: 0 }, src: {}, srcHead: {}, lost: 0, down: 0, stuckSnake: 0, stuckFoe: 0, foeSec: 0, caveSec: 0, braceSec: 0, maxSegs: 0, waves: [] };
    const hurt = g.hurtSeg.bind(g);
    g.hurtSeg = (s, dmg, from) => {
      const before = s.hp;
      const was = s.paralyzed;
      hurt(s, dmg, from);
      const d = Math.min(before, Math.max(0, before - s.hp));
      if (d <= 0) return;
      const k = s.kind === "head" ? "head" : "body";
      out[k] += d;
      out.hits[k]++;
      if (k === "head") {
        const near = g.terrain.walls.some((w) => w.hp > 0 && w.indestructible && wallGap(w, s.x, s.y) < 70);
        const at = `${from || "接触"}${g.tactics?.cave ? "·洞内" : near ? "·岩边" : ""}`;
        out.srcHead[at] = (out.srcHead[at] || 0) + d;
      }
      const key = from || "接触";
      out.src[key] = (out.src[key] || 0) + d;
      if (opt.immortal) {
        // 受控对比：记下伤害后补满，蛇身长度全程不变
        s.hp = s.maxHp;
        s.paralyzed = false;
        s.worn = (s.worn || 0) + d;
        if (s.kind !== "head" && s.worn >= s.maxHp) {
          s.worn = 0;
          if (s.kind === "normal" || s.kind === "heavy") out.lost++;
          else out.down++;
        }
        return;
      }
      if (s.kind !== "head" && s.hp <= 0) {
        if (s.kind === "normal" || s.kind === "heavy") out.lost++;
        else if (!was) out.down++;
      }
    };
    g.startRun();
    if (opt.wave) {
      g.run.wave = opt.wave;
      g.buildArena(Math.floor((opt.wave % 20) / 5));
    }
    if (opt.immortal) g.breakSeg = () => {};
    for (let i = 0; i < (opt.normals || 0); i++) g.addNormal();
    for (const [id, lv] of opt.weapons || []) g.giveWeapon(id, lv);
    if (opt.head) g.run.segs[0].hp = g.run.segs[0].maxHp = opt.head;
    const limit = (opt.seconds || 1200) / DT;
    const foePos = new Map();
    let snake = null;
    let sim = 0;
    let wave = -1;
    for (let i = 0; i < limit; i++) {
      ui(g);
      if ((opt.immortal && sim >= (opt.fight || 45)) || g.state === "dying" || !g.run || g.run.wavesCleared >= (opt.waves || 99)) break;
      if (g.state === "play") {
        sim += DT;
        if (opt.immortal) for (const s of g.run.segs) if (s.hp < s.maxHp) s.hp = s.maxHp;
        if (g.run.wave !== wave) {
          wave = g.run.wave;
          out.waves.push([wave, Math.round(sim), g.run.segs.length]);
        }
        if (i % 4 === 0) (opt.policy === "camp" || opt.policy === "hop" ? hide : steer)(g, st, opt.policy);
        if (i % 4 === 0) coilKey(g, st, opt.coil);
        if (i % 30 === 0) {
          const h = g.run.segs[0];
          out.maxSegs = Math.max(out.maxSegs, g.run.segs.length);
          st.inCave = !!g.tactics?.cave;
          if (st.inCave) out.caveSec += 0.5;
          out.braceSec += (0.5 * g.run.segs.filter((s) => s.brace).length) / g.run.segs.length;
          if (snake && Math.hypot(h.x - snake.x, h.y - snake.y) < 14) out.stuckSnake += 0.5;
          snake = { x: h.x, y: h.y };
          for (const e of g.enemies) {
            if (e.dead || e.boss || (e.stunT || 0) > 0 || e.freezeT > 0 || (e.armT || 0) > 0) continue;
            out.foeSec += 0.5;
            const p = foePos.get(e.id);
            const far = Math.hypot(e.x - h.x, e.y - h.y) > 260;
            if (p && far && !e.mind?.n && !["aim", "lock", "fuse"].includes(e.mind?.phase) && Math.hypot(p.x - e.x, p.y - e.y) < 3 && g.terrain.walls.some((w) => w.hp > 0 && wallGap(w, e.x, e.y) < e.r + 6)) out.stuckFoe += 0.5;
            foePos.set(e.id, { x: e.x, y: e.y });
          }
        }
      }
      g.last = performance.now() - DT * 1000;
      g.frame();
      if (i % 600 === 599) await new Promise((r) => setTimeout(r, 0));
    }
    const h = g.run?.segs[0];
    return { ...out, sec: Math.round(sim), wave: g.run?.wave ?? -1, cleared: g.run?.wavesCleared ?? 0, dead: g.state === "dying" || !!(h && h.hp <= 0), segs: g.run?.segs.length, kills: g.run?.kills, killer: g.run?.lastHitFrom };
  }

  return { play, steer };
})();
