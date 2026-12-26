import { describe, expect, it } from "vitest";
import type { Run, Seg } from "../src/engine/Game";
import { gunCredit, pauseBreakdown, readLedger } from "../src/gameplay/damageLedger";
import { recordDamage } from "../src/gameplay/damageReport";

function starter() {
  const segs = [{id:1}, ...[2,3].map(id=>({id, weaponId:"blaster", mountVersion:1, weaponLv:2}))] as Seg[];
  return {segs, dmgAcc:0, dmgByWeapon:{}, damageLedger:{}} as Run;
}

describe("暂停伤害统计",()=>{
  it("零伤害仍有全部已装武器与近战，读数不写回战斗",()=>{
    const r=starter(), raw=JSON.stringify(r);
    const {total,rows}=pauseBreakdown(r);
    expect(total).toBe(0);
    expect(rows.map(x=>[x.kind,x.damage,x.percent])).toEqual([["weapon",0,0],["weapon",0,0],["tail",0,0]]);
    expect(JSON.stringify(r)).toBe(raw);
  });
  it("同型号两把、部件、近战和技能独立计入，并且舍入后占比合计 100%",()=>{
    const r=starter();
    recordDamage(r,8,50,"blaster",true,gunCredit(r.segs[1]));
    recordDamage(r,11,8,"blaster",false,gunCredit(r.segs[2]));
    recordDamage(r,15,8,"tail_blade");
    expect(r.partDamage).toBe(8);
    expect(r.overkill).toBe(42);
    expect(pauseBreakdown(r).rows.map(x=>x.percent)).toEqual([33.4,33.3,33.3]);
    recordDamage(r,24,57,"blaster");
    const {total,rows}=pauseBreakdown(r);
    expect(total).toBe(48);
    expect(rows[0]).toMatchObject({kind:"other",damage:24,percent:50});
    expect(rows.slice(1).map(x=>[x.slot,x.damage])).toEqual([[1,8],[2,8],[undefined,8]]);
  });
  it("升级不换计数，合体与重装另开统计，旧弹与旧材料合计留在历史行",()=>{
    const r=starter(), gun=r.segs[1], peer=r.segs[2];
    const old=gunCredit(gun);
    recordDamage(r,100,10,"blaster",false,old);
    Object.assign(gun,{grade:3,weaponLv:10});
    expect(gunCredit(gun)).toBe(old);
    recordDamage(r,100,12,"blaster",false,gunCredit(peer));
    Object.assign(gun,{weaponId:"stormgun",mountVersion:2});
    Object.assign(peer,{mountVersion:2});
    recordDamage(r,100,5,"blaster",false,old);
    recordDamage(r,100,42,"stormgun",false,gunCredit(gun));
    expect(pauseBreakdown(r).rows.map(row=>[row.kind,row.damage])).toEqual([
      ["weapon",42],["history",27],["weapon",0],["tail",0],
    ]);
  });
  it("旧版断点不平摊同名枪。接续后的新伤害可以单独累计",()=>{
    const r=starter();
    delete r.damageLedger;
    Object.assign(r,{dmgAcc:100,dmgByWeapon:{blaster:70,tail_blade:30}});
    r.damageLedger=readLedger(r);
    recordDamage(r,100,50,"blaster",false,gunCredit(r.segs[2]));
    const report=pauseBreakdown(JSON.parse(JSON.stringify(r)));
    expect(report.rows.map(x=>[x.kind,x.damage])).toEqual([["history",70],["weapon",50],["tail",30],["weapon",0]]);
    expect(report.total).toBe(150);
  });
  it("破损分类记录不会更改总数，也不会从存档向面板插入任意名称",()=>{
    const r=starter();
    r.dmgAcc=5;
    r.damageLedger={["<br>"]:-1,x:6};
    expect(readLedger(r)).toMatchObject({legacy:5});
    r.damageLedger={["<br>"]:5};
    expect(JSON.stringify(pauseBreakdown(r))).not.toContain("<br>");
  });
});
