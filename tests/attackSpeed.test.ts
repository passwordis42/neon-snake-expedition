import { expect, it } from "vitest";
import { SUBGUN } from "../src/config/movement";
import { LEGACY_INTERVAL, LEGACY_RATE } from "../src/config/perks";
import { ENDLESS_SHOP } from "../src/config/r5";
import { HOTBARREL_RATE } from "../src/config/threat";
import { WEAPONS, weaponCooldown, type WeaponId } from "../src/config/weapons";
import { overclockRateMul } from "../src/gameplay/chips";
import { inspectWeaponCard } from "../src/gameplay/r10";
import { bladeArray } from "../src/gameplay/r15";
import { applyUpgrade, makeCard, modSummary } from "../src/gameplay/weaponMods";

it("20 件常规和 12 件终极武器都降低基础频率。单件等级不重复缩短间隔",()=>{
  const previous:Record<WeaponId,number> = {
    blaster:.52, shotgun:.95, laser:1.35, missile:1.45, tesla:1, flamer:.15, frost:.88,
    blade:0, mine:2.2, sniper:1.95, boomerang:1.18, poison:1.55, plasma:1.75, shockwave:1.9,
    swift:.67, sawwing:.24, maul:1.42, kestrel:.58, harrier:1.4, kite:1,
    valkyrie:.72, carrier:1, stormgun:.12, dragon:1.36, zero:.94, cluster:1.2,
    sunwheel:.78, arcrail:1.04, acidrain:1.26,
    thousand:.86, starbreaker:1.95, plague:.86,
  };
  for (const {id} of Object.values(WEAPONS)) {
    const interval = previous[id]/(id === "flamer" ? .8 : .85);
    expect(weaponCooldown(id,1),id).toBeCloseTo(interval,8);
    expect(weaponCooldown(id,10),id).toBeCloseTo(interval,8);
    expect(inspectWeaponCard({id}).interval,id).toBeCloseTo(interval,8);
  }
  const turn=bladeArray({x:0,y:0,time:.85,count:1,radius:78})[0].ang/(Math.PI*2);
  expect(turn).toBeCloseTo(inspectWeaponCard({id:"blade"}).rotation,2);
  expect(SUBGUN.cooldown).toBeCloseTo(1.3/.85,8);
  expect(LEGACY_INTERVAL.drone).toBeCloseTo(.35/.85,8);
  expect(LEGACY_INTERVAL.thunder).toBeCloseTo(2/.85,8);
});

it("旧档小数攻速保留，连选与复合增幅按本局卡片累加，常驻倍率不变",()=>{
  const s={id:8,weaponLv:2,weaponId:"blaster" as const,hp:90,maxHp:90,mods:{damage:0,range:0,rate:6.4}};
  for (let n=0;n<6;n++) expect(applyUpgrade(s,makeCard(s,"rate",1))).toBe(true);
  expect(modSummary(s)).toBe("攻速 +42.4%");
  expect(applyUpgrade(s,makeCard(s,"focus",3))).toBe(true);
  expect(modSummary(s)).toContain("攻速 +57.4%");
  expect(LEGACY_RATE).toEqual({rapid:4,ammo:12});
  expect(overclockRateMul(3,["overclock_amp"])).toBeCloseTo(1.12,8);
  expect(ENDLESS_SHOP.overclock.rate).toBe(.012);
  expect(HOTBARREL_RATE).toBe(18);
});
