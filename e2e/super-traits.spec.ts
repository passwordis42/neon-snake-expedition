import { expect, test } from "@playwright/test";
import { EVOS, type WeaponId } from "../src/config/weapons";
import { superTraits } from "../src/gameplay/superTraits";

test("十二种终极武器的 60 项特性分别改变弹道、命中、场地或资源", async ({ page }) => {
  const pool = EVOS.flatMap(({ to }) => superTraits(to).map(t => ({ gun: to, trait: t.id })));
  expect(new Set(pool.map(p => p.trait)).size).toBe(60);

  await page.goto("/");
  await page.waitForFunction(() => !!window.__NS?.game.engineReady);
  const failed = await page.evaluate((pool) => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.hazards = [];
    g.terrain.walls = [];
    g.terrain.pools = [];
    g.terrain.barrels = [];
    g.lootRng = () => 0.99;
    const r = g.run!;
    const mount = r.segs.findIndex(v => v.weaponId);
    const original = r.segs[mount];
    const head = r.segs[0];
    const grunt = g.spawnEnemy("grunt")!;
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const beam = g.beam.bind(g), explode = g.explode.bind(g);
    let beams = 0, blasts = 0;
    g.beam = (...args) => { beams++; beam(...args); };
    g.explode = (...args) => { blasts++; explode(...args); };

    function fires(gun: WeaponId, trait: string, roll = 0, extra: string[] = []) {
      // 每次换武器使用新挂架，避免上一轮母舰飞行状态继续锁定已替换的测试靶。
      const s = r.segs[mount] = { ...original };
      g.runRng = () => roll;
      beams = blasts = 0;
      g.bullets = [];
      g.zones = [];
      r.ult = 0;
      Object.assign(head, { shield: 10, shieldMax: 100 });
      Object.assign(s, { x: head.x, y: head.y, kind: "ultimate", weaponId: gun, superTrait: extra.length ? [trait,...extra] : trait });
      g.enemies = Array.from({ length: 9 }, (_, i) => ({
        ...grunt, id: 1000 + i, x: s.x + 100, y: s.y + i * 80, r: 22,
        hp: 1e6, maxHp: 1e6, armT: 0, elite: false, affix: undefined,
      }));
      const [target, second] = g.enemies;
      // 让实体双刃接触目标。各特性使用同一命中点，而非让机体隔空出刀。
      if (gun === "valkyrie") {
        for (const e of g.enemies) {e.x -= 69; e.y -= 34;}
      }
      // 先积累部分寒霜，验证对应攻击的满层冻结时长。
      if (trait==="zero_deep" || trait==="carrier_cage" || trait==="val_freeze") target.chill=2;
      if (trait==="zero_cross") second.chill=2;
      if (trait==="blade_frost") target.chill=3;
      if (trait === "zero_guard" || trait === "carrier_guard") {
        for (const offset of (trait === "zero_guard" ? [60, 40, 200, -30, -300] : [60, 40, 200, 30, 300])) {
          g.spawnBullet(head.x + offset, head.y, 0, { enemy: true, spd: 0, life: 3, dmg: 1, r: 1, color: "#ffffff", alpha: 1 });
        }
      }
      const shoot = () => g.fireWeapon(s, r.segs.indexOf(s), syn);
      if (!shoot()) return false;
      const shots = g.bullets.filter(b => !b.enemy);
      const first = shots[0];
      const fly = (frames: number) => {
        for (let n = 0; n < frames; n++) g.updateBullets(1 / 60);
      };

      // 三项需在同一轮攻击中同时生效，且不能重复发射整轮基础攻击。
      if (extra.length) switch (gun) {
        case "sunwheel": return shots.length === 3 && shots.every(b => b.r===36 && b.boomer);
        case "arcrail": return beams===2 && blasts===1 && g.zones.some(z=>z.kind==="arcrail" && z.dps>0);
        case "acidrain": return g.zones.length===7 && Math.abs(g.zones[0].blast! / g.zones[1].blast! - 1.8/.65) < 1e-5;
        case "stormgun": return shots.length===3 && shots.every(b=>b.arc===4 && b.split===2);
        case "dragon": return shots.length===12 && shots.every(b=>b.homing) && shots.filter(b=>b.vx<0).length===3;
        case "zero": return beams===4 && shots.length===8 && g.bullets.filter(b=>b.enemy).length===3;
        case "cluster":
          fly(13);
          return g.zones.length===11 && g.zones.some(z=>z.clusterFx?.echo) && g.zones.some(z=>z.clusterFx?.target);
        case "thousand":
          if (first.freeze!==.7 || first.arc!==2) return false;
          fly(40);
          return g.zones.filter(z=>z.kind==="thousand").length===6;
        case "starbreaker": return target.starMarkT===1.5 && g.zones.some(z=>z.dps>0) && g.zones.some(z=>z.t===.4);
        case "plague": return r.ult===9 && head.shield===18 && g.zones.some(z=>z.kind==="plague" && z.dps>0);
        case "carrier": return shots.length===4 && g.zones.length===3 && g.enemies[8].hp<target.maxHp;
        case "valkyrie": return head.shield===13 && target.freezeT===1 && g.enemies[3].hp<target.maxHp;
      }
      switch (trait) {
        case "sun_center": return shots.length === 3 && shots[2].dmg === first.dmg*.65;
        case "sun_wide": return shots.length === 2 && shots.every(b=>b.r===36);
        case "sun_return": return shots.every(b=>b.boomer && b.out!>0);
        case "sun_back": return shots.length === 3 && shots[2].vx < 0;
        case "sun_split":
          fly(12);
          return g.bullets.filter(b=>b.r===3).length===6;
        case "rail_parallel": return beams === 3;
        case "rail_chain": return g.enemies[6].hp < target.maxHp && g.enemies[7].hp === target.maxHp;
        case "rail_cross": return beams === 2 && second.hp < target.maxHp;
        case "rail_core": return blasts === 1;
        case "rail_residue": return g.zones.some(z=>z.kind==="arcrail" && z.dps>0 && z.t===1.5);
        case "acid_carpet": return g.zones.length===5 && new Set(g.zones.map(z=>z.y)).size===5;
        case "acid_cross": return g.zones.length===5 && new Set(g.zones.map(z=>z.x)).size===3;
        case "acid_persist":
          fly(30);
          return g.zones.length===3 && g.zones.every(z=>!z.airDrop && z.t>3 && z.dps>0);
        case "acid_focus": return Math.abs(g.zones[0].blast! / g.zones[1].blast! - 1.8/.65) < 1e-5;
        case "acid_slow":
          fly(30);
          return target.slowT===1;
        case "storm_triple": return shots.length === 3;
        case "storm_burst":
          fly(12);
          return blasts === (roll < 0.15 ? 2 : 0) && second.hp < second.maxHp;
        case "storm_bounce":
          fly(8);
          return first.bounce === 0 && first.vy > 0 && first.pierce === 1;
        case "storm_chain":
          fly(12);
          return g.enemies[4].hp < target.maxHp && g.enemies[5].hp === target.maxHp;
        case "storm_split":
          fly(8);
          return g.bullets.filter(b => b.dmg === first.dmg * 0.45).length === 4;
        case "dragon_fan": return shots.length === 9 && shots.every(b => b.vx > 0);
        case "dragon_wake":
          fly(18);
          return g.zones.some(z => z.kind === "dragon" && z.t > 2.5);
        case "dragon_seek":
          fly(4);
          return shots.every(b => b.homing) && Math.abs(first.vy) < 70;
        case "dragon_burn":
        case "cluster_fire":
          fly(21);
          return target.burnSrc === gun && target.poisonT === 3;
        case "dragon_back": return shots.filter(b => b.vx < 0).length === 3;
        case "zero_prism": return beams === 5;
        case "zero_deep": return target.freezeT === 1.5 && !!target.iceBurst;
        case "zero_shards": return shots.length === 8 && shots.every(b => b.freeze === 0.6);
        case "zero_cross": return beams === 4 && second.freezeT === 1.5;
        case "zero_guard": return g.bullets.filter(b => b.enemy).map(b => b.x - head.x).join() === "200,-30,-300";
        case "cluster_swarm":
          fly(13);
          return g.zones.length === 5 && g.zones.some(z => !!z.clusterFx?.target);
        case "cluster_echo":
          fly(13);
          return g.zones.some(z => z.blast === first.dmg * 0.8 && z.x === first.x && z.y === first.y);
        case "cluster_outer":
          fly(13);
          return g.zones.length === 10 && g.zones.filter(z => z.t >= 0.4).length === 5;
        case "cluster_twin": return shots.length === 2 && shots.every(b => b.homing) && first.vy < 0 && shots[1].vy > 0;
        case "blade_extra": return shots.length === 6 && shots.every(b => b.boomer);
        case "blade_return": {
          const initial = first.dmg;
          fly(40);
          return first.ret && first.dmg === initial * 1.6;
        }
        case "blade_frost":
          fly(20);
          return target.freezeT === 0.7;
        case "blade_arc":
          fly(12);
          return first.arc === 0 && second.hp < second.maxHp;
        case "blade_vortex":
          fly(40);
          return g.zones.filter(z => z.kind === "thousand").length === 6;
        case "star_parallel": return beams === 3;
        case "star_remnant": return g.zones.some(z => z.kind === "starbreaker" && z.t === 2 && z.dps > 0);
        case "star_pull": return (second.ky ?? 0) < 0 && g.zones.some(z => z.kind === "starbreaker" && z.t === 0.4 && z.blast! > 0);
        case "star_mark": return target.starMarkT === 1.5 && !target.vulnT;
        case "star_satellite": return blasts === 3;
        case "plague_stack": {
          const firstDps = target.infection?.dps || 0;
          shoot();
          return firstDps > 0 && target.infection?.dps === firstDps * 2;
        }
        case "plague_charge": return r.ult === 9;
        case "plague_cloud": return g.zones.some(z => z.kind === "plague" && z.dps > 0);
        case "plague_slow": return second.slowT === 2 && second.plagueSlowT === 2;
        case "plague_shield": return head.shield === 18;
        case "carrier_escort": return shots.length === 4 && first.dmg === shots[1].dmg * 0.65;
        case "carrier_chain": return g.enemies[8].hp < target.maxHp;
        case "carrier_carpet": return g.zones.length === 3 && g.zones[1].t > g.zones[0].t;
        case "carrier_cage": return target.freezeT === 1.2;
        case "carrier_guard":
          if (g.bullets.filter(b => b.enemy).length !== 5) return false;
          g.tickWeaponTraits(0.5);
          return g.bullets.filter(b => b.enemy).map(b => b.x - head.x).join() === "200,300";
        case "val_cross": return second.hp < second.maxHp && g.enemies[2].hp === target.maxHp;
        case "val_nova": return second.hp < second.maxHp && g.enemies[2].hp === target.maxHp;
        case "val_leech": return head.shield === 13;
        case "val_arc": return g.enemies[3].hp < target.maxHp && g.enemies[4].hp === target.maxHp;
        case "val_freeze": return target.freezeT === 1;
        default: return false;
      }
    }
    const failed = pool.filter(({ gun, trait }) => !fires(gun, trait)).map(p => p.trait);
    if (!fires("stormgun", "storm_burst", 0.14999) || !fires("stormgun", "storm_burst", 0.15)) failed.push("storm_burst_threshold");
    const combos: [WeaponId,string,string,string][] = [
      ["sunwheel","sun_center","sun_wide","sun_return"], ["arcrail","rail_cross","rail_core","rail_residue"],
      ["acidrain","acid_carpet","acid_cross","acid_focus"], ["stormgun","storm_triple","storm_chain","storm_split"],
      ["dragon","dragon_fan","dragon_seek","dragon_back"], ["zero","zero_guard","zero_cross","zero_shards"],
      ["cluster","cluster_swarm","cluster_outer","cluster_echo"], ["thousand","blade_frost","blade_arc","blade_vortex"],
      ["starbreaker","star_remnant","star_pull","star_mark"], ["plague","plague_shield","plague_charge","plague_cloud"],
      ["carrier","carrier_escort","carrier_chain","carrier_carpet"], ["valkyrie","val_freeze","val_leech","val_arc"],
    ];
    for (const [gun,first,b,c] of combos) if (!fires(gun,first,0,[b,c])) failed.push(gun + "_combo");
    return failed;
  }, pool);
  expect(failed).toEqual([]);
});
