import { it,expect } from "vitest";
import { makeCard } from "../src/gameplay/weaponMods";
import { upgradeEffect, crateReport, noteCrate, type CrateLog } from "../src/gameplay/runFeedback";
import { DamageSignals, restartLevel } from "../src/engine/damageSignals";
import type { Game, Seg } from "../src/engine/Game";

it("一张卡只改自己的维度，激光长度与宽度分开，地雷标爆区",()=>{
  const gun={id:1,weaponId:"laser" as const,weaponLv:1};
  const area=makeCard(gun,"area",0), range=makeCard(gun,"range",0);
  expect(upgradeEffect(area)).toBe("光束更粗");
  expect(area.desc).toContain("光束宽度");
  expect(upgradeEffect(range)).toBe("射程延伸");
  expect(range.desc).toContain("射程");
  expect(upgradeEffect(makeCard({...gun,weaponId:"mine"},"area",0))).toBe("爆区扩大");
  expect(upgradeEffect(makeCard({...gun,weaponId:"shotgun"},"area",0))).toBe("弹丸变大");
});
it("箱子按来源分开计算生成和拾取，空战报不占行",()=>{
  const run:{crateLog?:CrateLog}={};
  expect(crateReport(run)).toBe("");
  noteCrate(run,"vault","spawned");noteCrate(run,"timed","spawned");noteCrate(run,"vault","picked");
  expect(crateReport(run)).toContain("定时 0/1 · 宝库 1/1");
});
it("同一件停火装备只提示一次重启，替换和出售无重启提示",()=>{
  let sounds=0;
  const seg={id:5,paralyzed:true,hp:0,kind:"weapon",weaponId:"laser"} as Seg;
  const g={run:{segs:[seg]},audio:{reconnect(){sounds++;}},fxs:{ring(){}}} as unknown as Game;
  const warnings=new DamageSignals();
  warnings.sync(g);warnings.sync(g);
  expect(restartLevel(seg)).toBe(30);
  expect(restartLevel({...seg,kind:"ultimate"})).toBe(35);
  seg.hp=40;seg.paralyzed=false;
  warnings.sync(g);warnings.sync(g);
  expect(sounds).toBe(1);
  warnings.offline(seg);seg.weaponId="mine";
  warnings.sync(g);warnings.offline(seg);g.run!.segs.length=0;
  warnings.sync(g);expect(sounds).toBe(1);
});
