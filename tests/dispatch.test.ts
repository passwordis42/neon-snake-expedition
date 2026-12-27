import { describe, expect, it, vi } from "vitest";
import script from "../src/config/dispatch.json";
import { DEFAULT_SETTINGS } from "../src/config/r5";
import { Dispatch, opening, pressure, squadCall, craftCall } from "../src/gameplay/dispatch";
import { loadSettings, persistSettings, parseSettings } from "../src/gameplay/settings";
import { defaultSave, parseV3 } from "../src/save/migrate";
import { adjustMix, mixPanel, resetMix } from "../src/ui/mixPanel";
import { dispatchHtml, showDispatch } from "../src/ui/dispatch";

const foe = (x: number, y: number, type = "grunt") => ({ x, y, dead:false, boss:false, elite:false, type });
const head = { x:0, y:0 };

describe("九号线 · 界面通讯", () => {
  it("只保留有文本的剧情与战术组，普通击杀和连击不占频道", () => {
    const pools = Object.values(script);
    expect(pools.flatMap(p => p.lines)).toHaveLength(350);
    for (const p of pools) {
      expect(p.lines.every(l => l.text.trim() && l.speaker !== "静默")).toBe(true);
      expect(["P0", "P1", "P2"]).toContain(p.priority);
    }
    for (const k of ["combo10", "eliteDown", "strike", "ram", "clean", "go", "test"]) expect(script).not.toHaveProperty(k);
  });

  it("按真实章节、战区、无尽首领轮换与机体选择台词", () => {
    for (const id of ["neon","ember","volt","frost","midas"] as const) {
      expect(opening(0, null, id)).toBe(`deploy_${id}`);
      expect(script[`ult_${id}`].lines).toHaveLength(3);
    }
    expect([4,9,14,19,24,29,34,39,44,49].map(w => opening(w, "elite_zone", "volt")))
      .toEqual(["boss0","boss1","boss2","boss3","boss4","boss0","boss1","boss2","boss3_endless","boss4"]);
    expect(opening(6, "repair_zone", "neon")).toBe("repair_zone");
    expect(opening(7, "rift_zone", "neon")).toBeUndefined();
    expect(opening(25, null, "neon")).toBe("endless_loop");
    expect(craftCall("ember","dragon")).toBe("craft_ember");
    expect(craftCall("ember","zero")).toBe("hub_craft_ult");
  });

  it("首次简报按顺序交代空车和熔炉，重复出击与读档不重播", () => {
    const d = new Dispatch(() => 0);
    expect(d.intro(0,false,false)).toEqual(script.story_intro.lines);
    const save = parseV3({ ...defaultSave(), dispatchRead:d.history });
    const next = new Dispatch(() => 0);
    next.start(save.dispatchRead);
    expect(next.intro(0,false,false)).toEqual([script.restart_brief.lines[0]]);
    expect(next.intro(12,true,false)).toEqual([script.resume_act.lines[2]]);
    expect(next.intro(29,true,false)).toEqual([script.resume_act.lines[4]]);
    expect(next.intro(0,false,true)).toEqual(script.daily_challenge.lines);
    expect(next.station(12,1,0,false).map(l=>l.speaker)).toEqual(["敌台","调度台"]);
    expect(next.station(12,.2,300,true)[0]).toEqual(script.hub_low_hp.lines[0]);
  });

  it("剧情在正确的补给站推进，漏读时补齐，不把无尽击破当成主线", () => {
    const d = new Dispatch(() => 0);
    expect(d.station(2,1,0,false)).toEqual(script.story_act1_w02.lines);
    const recap = [...script.missed_act2.lines, ...script.story_act2_w09.lines];
    expect(d.station(9,1,0,false)).toEqual(recap);
    expect(script.missed_act2.lines).toHaveLength(1);
    expect(new Dispatch().station(9,1,0,false)).toEqual(recap);
    expect(d.bossClear(10,"volt")).toEqual(script.down1.lines);
    expect(d.station(10,1,0,false)[0]).toEqual(script.story_act2_clear_2.lines[0]);
    expect(d.station(19,1,0,false).at(-1)).toEqual(script.story_act4_w19.lines[0]);
    expect(d.victory("volt")[0]).toEqual(script.victory.lines[0]);
    expect(d.victory("volt")[0]).toEqual(script.victory_repeat.lines[0]);
    expect(d.station(24,1,0,false)).toEqual(script.story_endless_w24.lines);
    expect(d.bossClear(25,"neon")).toEqual(script.down4.lines);
    expect(d.bossClear(30,"neon")[0]).toEqual(script.down0_repeat.lines[0]);
    expect(d.bossClear(17,"neon")).toEqual([]);
  });

  it("静默常规接敌，狙击预警等锁线，干扰预警等压制生效", () => {
    expect(squadCall("snipers", [foe(0,0,"sniperE")])).toBeUndefined();
    expect(squadCall("jamnet", [foe(0,0,"jammer")])).toBeUndefined();
    expect(squadCall("swarm", [foe(0,0)])).toBeUndefined();
    expect(squadCall("bombers", [foe(0,0,"bomber")])).toBe("bombers");
    expect(squadCall("bombers", [{...foe(0,0,"bomber"),dead:true}])).toBeUndefined();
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

  it("紧急信息可抢占，过期后不补播旧消息，清场和换房清屏", () => {
    const d = new Dispatch(() => 0);
    const first = d.offer("hunters",0);
    expect(first?.urgent).toBe(false);
    expect(d.offer("laser",.1)?.urgent).toBe(true);
    expect(d.offer("swarm",.2)).toBeUndefined();
    expect(d.offer("laser",2)).toBeUndefined();
    expect(d.expire(5)).toBe(true);
    expect(d.expire(6)).toBe(false);
    expect(d.offer("hunters",6)).toBeUndefined();
    expect(d.offer("hunters",13)?.line).not.toEqual(first?.line);
    d.begin(.8);
    expect(d.expire(17)).toBe(false);
    expect(d.offer("treasure",17)?.line).toEqual(script.treasure.lines[0]);
  });

  it("操作提示只让普通对白延时两秒，战斗预警按原时限结束", () => {
    const d = new Dispatch(() => 0);
    d.offer("hunters", 0);
    d.defer(1);
    d.defer(8);
    expect(d.expire(3.6)).toBe(false);
    expect(d.expire(6.7)).toBe(true);
    d.offer("laser", 7);
    d.defer(8);
    expect(d.expire(11.7)).toBe(true);
  });

  it("濒危阈值有回差，复活或过载不会被同帧低血提示覆盖", () => {
    const d = new Dispatch();
    const scan = (t:number,hp:number) => d.scan(t,hp,[],head,0,"ember");
    d.begin(1);
    expect(scan(1,.28)).toBe("low");
    expect(scan(2,.4)).toBeUndefined();
    expect(scan(3,.27)).toBeUndefined();
    expect(scan(4,.5)).toBeUndefined();
    expect(scan(5,.24)).toBe("low_ember");
    d.begin(1);
    expect(d.offer("saved",6)?.urgent).toBe(true);
    expect(scan(6,.01)).toBeUndefined();
    expect(scan(7,0)).toBeUndefined();
  });

  it("初始混音为音乐 50%、音效 20%，旧设置只补缺失的声道", () => {
    expect(loadSettings({getItem: () => null, setItem: vi.fn()})).toMatchObject({musicVolume:.50,effectsVolume:.20});
    expect(parseSettings(null)).toMatchObject({musicVolume:.50,effectsVolume:.20});
    expect(parseSettings({musicVolume:0})).toMatchObject({musicVolume:0,effectsVolume:.20});
    expect(parseSettings({effectsVolume:.85})).toMatchObject({musicVolume:.50,effectsVolume:.85});
    expect(parseSettings({effectsVolume:.30})).toMatchObject({musicVolume:.50,effectsVolume:.30});
  });

  it("文字与静音、旧版语音偏好互不影响，保留画质和独立混音", () => {
    const cfg = { ...DEFAULT_SETTINGS, bgm:false, volume:0, musicVolume:.13, effectsVolume:.72, reduceMotion:true };
    let raw = JSON.stringify({ ...cfg, radioOn:false, radioCaptions:false, voiceVolume:1, radioLanguage:"en", radioDensity:"live" });
    const storage = { getItem: () => raw, setItem: (_:string, value:string) => { raw=value; } };
    const saved = loadSettings(storage);
    expect(saved).toEqual(cfg);
    saved.battleText = false;
    persistSettings(saved,storage);
    expect(JSON.parse(raw)).toEqual({...cfg, battleText:false, visibilityVersion:1});
    expect(loadSettings(storage).battleText).toBe(false);
    resetMix(saved);
    expect(saved).toEqual({...cfg,battleText:false,musicVolume:.50,effectsVolume:.20});
    expect(parseSettings({musicVolume:3,effectsVolume:-1})).toMatchObject({musicVolume:1,effectsVolume:0});
  });

  it("同一块界面替换预警与普通通讯，清屏后无残留", () => {
    const hud = { hidden:true, innerHTML:"", classList:{toggle:vi.fn()} };
    vi.stubGlobal("document", { getElementById: () => hud });
    try {
      showDispatch(script.snipers.lines[0], true);
      expect(hud.hidden).toBe(false);
      expect(hud.innerHTML).toContain("横移");
      expect(hud.classList.toggle).toHaveBeenCalledWith("urgent",true);
      showDispatch(script.deploy_neon.lines[0]);
      expect(hud.innerHTML).not.toContain("横移");
      expect(hud.innerHTML).toContain("霓虹零号机");
      showDispatch();
      expect(hud.hidden).toBe(true);
      expect(hud.innerHTML).toBe("");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("混音只显示音乐、音效及试听，通讯文字不会被当成标签", () => {
    const s = {...DEFAULT_SETTINGS};
    const html = mixPanel(s);
    expect(html.match(/type="range"/g)).toHaveLength(2);
    expect(html).toContain("sampleSfx");
    expect(html).not.toMatch(/radio|voiceVolume|试听战报/);
    expect(adjustMix({dataset:{mix:"effectsVolume"},valueAsNumber:42,parentElement:null},s)).toBe(true);
    expect(s.effectsVolume).toBe(.42);
    expect(adjustMix({dataset:{mix:"voiceVolume"},valueAsNumber:55,parentElement:null},s)).toBe(false);
    expect(dispatchHtml([{speaker:"机务",text:"<br>"}])).toContain("&lt;br&gt;");
  });
});
