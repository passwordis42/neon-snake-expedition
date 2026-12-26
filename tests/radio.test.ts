import { describe, expect, it } from "vitest";
import index from "../src/config/radioIndex.json";
import lines from "../src/config/radioLines.json";
import { DEFAULT_SETTINGS } from "../src/config/r5";
import { CombatStats, opening, pressure, RadioQueue, squadCall, type Report } from "../src/gameplay/radio";
import { loadSettings, parseSettings, persistSettings } from "../src/gameplay/settings";
import { mixAction } from "../src/ui/mixPanel";

const foe = (x: number, y: number, type = "grunt") => ({ x, y, dead:false, boss:false, elite:false, type });
const head = { x:0, y:0 };

describe("battle radio", () => {
  it("uses every pilot, chapter, route, and the actual endless boss rotation", () => {
    for (const id of ["neon","ember","volt","frost","midas"] as const) {
      expect(opening(0, null, id)).toBe(id);
      expect(lines[`ult_${id}`]).toHaveLength(3);
    }
    expect([4,9,14,19,24,29,34,39,44,49].map(w => opening(w, "elite_zone", "volt")))
      .toEqual(["boss0","boss1","boss2","boss3","boss4","boss0","boss1","boss2","boss3","boss4"]);
    expect([5,10,15,20,40].map(w => opening(w, null, "neon"))).toEqual(["map1","map2","map3","endless","map0"]);
    expect(opening(6, "repair_zone", "neon")).toBe("repair_zone");
    expect(opening(7, "rift_zone", "neon")).toBe("go2");
  });

  it("requires an actual living specialist for its warning", () => {
    const sniper = foe(0,0,"sniperE");
    expect(squadCall("snipers", [sniper])).toBe("snipers");
    sniper.dead = true;
    expect(squadCall("snipers", [sniper])).toBeUndefined();
    expect(squadCall("snipers", [sniper, foe(1,2)])).toBe("reinforce");
    expect(squadCall("bombers", [foe(0,1,"bomber")])).toBe("bombers");
  });

  it("checks both sides relative to movement and ignores nonthreats", () => {
    const pack = [foe(0,80),foe(1,120),foe(2,-110),foe(3,-130)];
    expect(pressure(pack, head, 0)).toBe("flank");
    expect(pressure(pack, head, Math.PI / 2)).toBeUndefined();
    expect(pressure([...pack,foe(0,0)],head,Math.PI/2)).toBe("crowd");
    pack[0].dead = true;
    expect(pressure([...pack,foe(0,80,"goldbug"),foe(0,90,"medicDrone")], head, 0)).toBeUndefined();
    expect(pressure(Array.from({length:10},()=>foe(310,2)),head,0)).toBe("horde");
  });

  it("rearms after a quiet field and prioritizes a verified flank over generic contact", () => {
    const s = new CombatStats();
    s.begin(1);
    const near = [foe(20,-80),foe(30,-80),foe(25,80),foe(40,100)];
    expect(s.scan(0,1,[foe(0,0,"goldbug")],head,0)).toBeUndefined();
    expect(s.scan(1,1,near,head,0)).toBe("flank");
    expect(s.scan(2,1,[near[0]],head,0)).toBeUndefined();
    expect(s.scan(3,1,[],head,0)).toBeUndefined();
    expect(s.scan(5,1,[near[0]],head,0)).toBe("contact");
  });

  it("counts real kills inside three seconds and clears data between rooms", () => {
    const r = new CombatStats();
    r.begin(1);
    expect(Array.from({length:10},(_,i)=>r.kill(i/4)).filter(Boolean)).toEqual(["triple","burst","surgeKill"]);
    expect(r.kill(6)).toBeUndefined();
    r.kill(6.2);
    r.begin(.8);
    expect(r.kill(6.4)).toBeUndefined();
  });

  it("announces danger once, waits for recovery and never congratulates a dead player", () => {
    const r = new CombatStats();
    const scan = (t:number,hp:number) => r.scan(t,hp,[],head,0);
    r.begin(1);
    expect(scan(1,.28)).toBe("low");
    expect(scan(2,.4)).toBeUndefined();
    expect(scan(3,.27)).toBeUndefined();
    expect(scan(4,.5)).toBe("safe");
    expect(scan(5,0)).toBeUndefined();
    r.begin(.2);
    expect(scan(6,.6)).toBeUndefined();
  });

  it("drops stale facts and expires pending calls; only emergencies interrupt", () => {
    const q = new RadioQueue();
    const a:Report = { key:"elite",group:"unit",gap:16000,expires:1000,priority:2 };
    expect(q.offer(a,0,"alerts")).toBe(false);
    expect(q.offer(a,0,"standard")).toBe(true);
    expect(q.next(100,"standard",1)).toBeUndefined();
    expect(q.next(1000,"standard",0)).toBeUndefined();
    expect(q.waiting).toBe(false);
    q.offer({...a,expires:1800,live:()=>false},1001,"standard");
    expect(q.next(1100,"standard",0)).toBeUndefined();
    const b:Report = {...a,key:"low",group:"health",priority:4,expires:2000};
    q.offer({...a,expires:1800},1101,"standard");
    q.offer(b,1102,"standard");
    expect(q.next(1150,"standard",2)).toBe(b);
    q.started(b,1150);
    expect(q.offer({...b,key:"low2"},1250,"standard")).toBe(false);
    const c:Report = {...a,key:"down2",priority:5,expires:2100};
    q.offer(c,1300,"standard");
    expect(q.next(1301,"standard",4)).toBe(c);
    q.clear(true);
    expect(q.waiting).toBe(false);
    expect(q.offer(b,1450,"alerts")).toBe(true);
  });

  it("respects speech spacing and the higher live cadence", () => {
    const q = new RadioQueue();
    q.started({key:"triple",priority:1,group:"k",gap:18000,expires:700},0);
    q.offer({key:"elite",priority:2,group:"e",gap:18000,expires:3950},3000,"standard");
    expect(q.next(3250,"standard",0)).toBeUndefined();
    expect(q.next(3250,"live",0)?.key).toBe("elite");
  });

  it("keeps legacy sound preferences, validates new fields and persists language", () => {
    const old = parseSettings({volume:.4,bgm:false});
    expect(old).toMatchObject({volume:.4,bgm:false,musicVolume:.3,effectsVolume:.85,voiceVolume:.9,radioLanguage:"zh"});
    expect(parseSettings({musicVolume:NaN,radioDensity:"none",radioLanguage:"fr",effectsVolume:4,voiceVolume:-1}))
      .toMatchObject({musicVolume:.3,effectsVolume:1,voiceVolume:0,radioDensity:"standard",radioLanguage:"zh"});
    let v = "";
    const store = {getItem:()=>v,setItem:(_k:string,s:string)=>{v=s;}};
    const s = {...DEFAULT_SETTINGS,musicVolume:0};
    expect(mixAction(s,"radioLang","ja")).toBe(true);
    expect(mixAction(s,"radioRate","alerts")).toBe(true);
    expect(mixAction(s,"radioLang","de")).toBe(false);
    mixAction(s,"mixReset","");
    persistSettings(s,store);
    expect(loadSettings(store)).toMatchObject({radioLanguage:"ja",radioDensity:"alerts",musicVolume:.3});
  });

  it.each(["zh","en","ja"] as const)("has one nonoverlapping, bounded %s slice per call", lang => {
    const bank = index[lang];
    expect(Object.keys(bank).sort()).toEqual(Object.keys(lines).sort());
    expect(Object.keys(lines)).toHaveLength(112);
    const end = new Map<string,number>();
    for (const key of Object.keys(bank).sort((a,b)=>Number(bank[a as keyof typeof bank][1])-Number(bank[b as keyof typeof bank][1]))) {
      const [name,at,len] = bank[key as keyof typeof bank];
      expect(["field","boss","zone"]).toContain(name);
      expect(Number(at)).toBeGreaterThanOrEqual(end.get(String(name)) ?? 0);
      expect(Number(len)).toBeGreaterThan(250);
      expect(Number(len)).toBeLessThan(6000);
      end.set(String(name), Number(at)+Number(len));
      expect(lines[key as keyof typeof lines].every(t=>!!t.trim())).toBe(true);
    }
    expect(end.size).toBe(3);
  });
});
