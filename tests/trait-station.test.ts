import { expect, it } from "vitest";
import { EVOS } from "../src/config/weapons";
import { mulberry32 } from "../src/gameplay/r8";
import { emptyTerrain, layoutTerrain, poolAt, wallAt } from "../src/gameplay/terrain";
import { awardTraitPoint, placeTraitStation, restoreTraitBank, TRAIT_RADIUS, traitChoices } from "../src/gameplay/traitStation";
import { caveAt } from "../src/gameplay/caves";

it("只在主线前三章存入特性点，首次奖励确定本局抽卡种子", () => {
  const r = { wave:0, traitPoints:0, traitSeed:undefined };
  const earned = [];
  for (r.wave=1; r.wave<=35; r.wave++) if (awardTraitPoint(r,r.wave)) earned.push(r.wave);
  expect(earned).toEqual([5,10,15]);
  expect(r).toMatchObject({traitPoints:3,traitSeed:5});
});

it("旧断点按已通关章节扣除已强化的型号，存档不能超发或在第一章发点", () => {
  for (const [wave,traitPoints,due] of [
    [4,3,0], [5,undefined,0], [15,undefined,2], [20,undefined,2], [30,0,0], [10,-1,0],
  ] as const) {
    const bank = {wave,traitPoints,traits:{stormgun:"storm_bounce"}};
    restoreTraitBank(bank);
    expect(bank.traitPoints).toBe(due);
  }
});

it("切换型号和跨章重进不刷新特性，十二件终极武器均有三张不同候选", () => {
  for (const {to} of EVOS) {
    const cards = traitChoices({wave:6,traitSeed:1234},to);
    expect(new Set(cards.map(c=>c.id)).size).toBe(3);
    expect(traitChoices({wave:18,traitSeed:1234},to)).toEqual(cards);
    const legacy = {wave:6};
    restoreTraitBank(legacy);
    const restored = traitChoices(legacy,to);
    legacy.wave = 10;
    awardTraitPoint(legacy,4321);
    expect(traitChoices(legacy,to)).toEqual(restored);
  }
});

it("特性站避开阻挡物和战区机关，落在足以让蛇头通过的空地", () => {
  const simple = emptyTerrain();
  const hazard = {x:200,y:200,w:40,h:40};
  expect(placeTraitStation(simple,8,[hazard],[])).not.toEqual({x:220,y:220});
  for (let i=0; i<45; i++) {
    const w = 5+i%15;
    const t = layoutTerrain(Math.floor(w/5), mulberry32(i*497), []);
    const pad = placeTraitStation(t,w,[hazard],[]);
    expect(pad).not.toBeNull();
    const {x,y}=pad!;
    expect(wallAt(t,x,y,TRAIT_RADIUS+40)).toBeFalsy();
    expect(caveAt(t,x,y)).toBeFalsy();
    expect(poolAt(t,x,y)).toBeFalsy();
    expect(Math.hypot(x-220,y-220)).toBeGreaterThan(TRAIT_RADIUS+65);
  }
});

it("额外特性点只计入新局一次，首领奖励可叠加，恢复按已选项数扣除",()=>{
  const r = {wave:0, traitBonus:3, traitPoints:3};
  restoreTraitBank(r);
  expect(r.traitPoints).toBe(3);
  for(const wave of [5,10,15]) {
    r.wave = wave;
    expect(awardTraitPoint(r,wave)).toBe(true);
  }
  expect(r.traitPoints).toBe(6);
  const saved = {...r, traits:{stormgun:["storm_chain","storm_burst","storm_bounce"], dragon:"dragon_fan"}};
  restoreTraitBank(saved);
  restoreTraitBank(saved);
  expect(saved.traitPoints).toBe(2);
  saved.traitPoints=0;
  restoreTraitBank(saved);
  expect(saved.traitPoints).toBe(0);
});

it("十二种终极武器每次都抽出三个尚未购买的特性，重进保留候选", () => {
  for(const {to} of EVOS) {
    const choices:string[]=[];
    for(let count=0;count<3;count++) {
      const r={wave:5,traitSeed:12345,traits:{[to]:choices}};
      const offered=traitChoices(r,to).map(t=>t.id);
      expect(new Set([...choices,...offered]).size).toBe(count+3);
      expect(traitChoices(r,to).map(t=>t.id)).toEqual(offered);
      choices.push(offered[1]);
    }
  }
});
