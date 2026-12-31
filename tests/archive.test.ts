import { describe, it, expect } from "vitest";
import { pages } from "../src/config/lineNine";
import { BOSSES } from "../src/config/campaign";
import { ENEMY } from "../src/config/enemies";
import { SNAKE_IDS } from "../src/config/snakes";
import { archiveOf, launch, register, clearMilestone, parseArchive } from "../src/gameplay/archive";
import { defaultSave, parseV3 } from "../src/save/migrate";
import { bossAfter, waveAfter, waveOpen } from "../src/gameplay/lineRadio";
import { Dispatch } from "../src/gameplay/dispatch";

describe("九号线协议",()=>{
  it("每一台实装敌机、首领与机体均有独立档案",()=>{
    expect(new Set(pages.map(p=>p.id)).size).toBe(45);
    expect(pages).toHaveLength(45);
    const byId = new Map(pages.map(p=>[p.id,p]));
    Object.entries(ENEMY).forEach(([id,e])=>expect(byId.get("enemy:"+id)?.title).toBe(e.name));
    BOSSES.forEach((b,i)=>expect(byId.get("boss:"+i)?.title).toBe(b.name));
    SNAKE_IDS.forEach(id=>expect(byId.has("person:"+id)).toBe(true));
    expect(pages.every(p=>p.body.length && p.hint && p.intro)).toBe(true);
  });
  it("初遇、击破、重复触发与刷新不影响其他存档",()=>{
    const d=defaultSave(), a=archiveOf(d);
    expect(a.unlocked).toEqual(["story1"]);
    launch(a,"neon",false);
    expect(a.unlocked).toContain("person:neon");
    expect(register(a,"enemy:mini",false)).toBe(true);
    expect(a.unlocked).not.toContain("enemy:mini");
    expect(register(a,"enemy:mini",true)).toBe(true);
    expect(register(a,"enemy:mini",true)).toBe(false);
    a.read.push("enemy:mini");
    d.stats.bestWave=20; // 后续每日挑战的记录不能补发主线
    const loaded=archiveOf(parseV3(d));
    expect(loaded).toEqual(a);
    expect(loaded.unlocked).not.toContain("story11");
    expect(parseArchive({read:["fake"],seen:[4],wave:-7})?.read).toEqual([]);
  });
  it("先过关再发首领档案，附记只在首次达到门槛时变成未读",()=>{
    const a=archiveOf(defaultSave());
    launch(a,"neon",false);
    clearMilestone(a,4);
    register(a,"boss:0",false);
    expect(a.unlocked).not.toContain("boss:0");
    clearMilestone(a,5);
    expect(a.unlocked).toContain("story5");
    a.read.push("boss:0");
    clearMilestone(a,17);
    expect(a.read).toContain("boss:0");
    clearMilestone(a,18);
    expect(a.read).not.toContain("boss:0");
    a.read.push("boss:0");
    clearMilestone(a,18);
    expect(a.read).toContain("boss:0");
    clearMilestone(a,20);
    expect(a.unlocked).not.toContain("story11");
    register(a,"story11",true);
    clearMilestone(a,24);
    expect(a.unlocked).not.toContain("story12");
    clearMilestone(a,25);
    expect(a.unlocked).toContain("boss:4");
    expect(a.unlocked.filter(k=>k.startsWith("story"))).toHaveLength(12);
  });
  it("旧存档按历史清场补发，不推断具体小怪击破",()=>{
    const d=defaultSave();
    Object.assign(d.stats,{bestWave:15,runs:9});
    d.chars.frost=true;
    const a=archiveOf(parseV3(d));
    expect(a.unlocked).toEqual(expect.arrayContaining(["story7","person:frost","boss:2","person:dispatcher"]));
    expect(a.unlocked).not.toContain("story8");
    expect(a.seen.some(id=>id.startsWith("enemy:"))).toBe(false);
  });
  it("每个普通波都有战后对白，首领与复战不串台，救援不限合体",()=>{
    const d=new Dispatch();
    for(let w=1;w<=145;w++){
      if(w%5===0) {
        expect(d.bossClear(w,"neon").length).toBeGreaterThan(0);
        if(w!==20)expect(bossAfter(w,"neon")).toHaveLength(1);
      } else {
        expect(waveAfter(w,"volt").length).toBeGreaterThan(0);
        if(w!==1 && w!==21)expect(waveOpen(w,"neon",false)).toHaveLength(1);
      }
    }
    expect(waveOpen(18,"neon",false)[0].text).toContain("测试架");
    expect(waveOpen(18,"neon",true)[0].text).toContain("合体");
    expect(d.dialogue("after",18,waveAfter(18,"neon"))).toHaveLength(2);
    expect(d.dialogue("after",18,waveAfter(18,"neon"))).toHaveLength(0);
  });
});
