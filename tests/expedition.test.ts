import { describe, expect, it } from "vitest";
import type { Seg } from "../src/engine/Game";
import { MAX_WEAPON_LEVEL } from "../src/config/weapons";
import { weaponMaxHp } from "../src/config/segments";
import { ENDLESS_SHOP } from "../src/config/r5";
import { newTail } from "../src/gameplay/tail";
import { readCheckpoint, ENDLESS_KEY, RESUME_KEY, writeCheckpoint } from "../src/save/expedition";
import { SAVE_KEY_V3, defaultSave } from "../src/save/migrate";
import { SaveManager } from "../src/save/SaveManager";

function checkpoint(parts:Partial<Seg>[], version=7, nanoArmor=0, perks:Record<string,number>={allRate:12}) {
  const save=defaultSave();
  save.stats.runs=1;
  const cell={hp:80,maxHp:95,radius:18,cd:0,shield:6,shieldMax:12,weaponLv:1};
  const run={
    char:"neon",protocol:"standard",wave:2,uid:50,gold:35,kills:8,wavesCleared:1,heat:0,runT:24,energy:50,
    level:10,xp:1,nanoArmor,overclockMods:3,chips:[],pacts:[],pendingBranches:[],bountyDone:[],perks,
    dmgByWeapon:{},chipPulse:{},tail:newTail([],{power:3}),reward:{seed:321,luck:1,boss:false,hyper:false},
    segs:[{...cell,id:1,kind:"head",coreCapacity:60,weaponId:null},
      ...parts.map((s,i)=>({...cell,id:i+2,kind:"weapon",weaponId:"blaster",...s}))],
  };
  const data=new Map([[RESUME_KEY,JSON.stringify({version,stage:"waveReward",run})]]);
  const storage={
    getItem:(k:string)=>data.get(k)??null,
    setItem:(k:string,v:string)=>{data.set(k,v);},
    removeItem:(k:string)=>{data.delete(k);},
  } as Storage;
  return {storage,read:()=>readCheckpoint(storage,save)};
}

describe("旧版远征的主武器等级迁移",()=>{
  it.each([1,2,3,4])("版本 %i 只折算一次，保留同款独立装备、变种、专属与清场进度",version=>{
    const {read,storage}=checkpoint([
      {weaponLv:19,grade:3,mods:{damage:180,rate:90,range:0,special:3,variant:4}},
      {weaponLv:10,grade:2,copies:2,mods:{damage:45,rate:0,range:0,special:2}},
      {weaponLv:0,weaponId:"shotgun"},
    ],version);
    const point=read()!;
    expect(point).toMatchObject({stage:"waveReward",run:{reward:{seed:321},perks:{allRate:4.8}}});
    const [,high,other,low]=point.run.segs;
    expect(high).toMatchObject({weaponLv:10,grade:3,mods:{damage:90,rate:18,special:3,variant:4}});
    expect(other).toMatchObject({weaponLv:10,grade:2,copies:2,mods:{damage:45,special:2}});
    expect(low.weaponLv).toBe(1);
    expect(writeCheckpoint(storage,point)).toBe(true);
    expect(JSON.parse(storage.getItem(RESUME_KEY)!).version).toBe(8);
    expect(read()!.run.perks).toEqual({allRate:4.8});
    expect(read()!.run.segs).toEqual(point.run.segs);
  });

  it("保留纳米装甲的合法耐久，超额耐久按血量比例收敛，离线武器不复活",()=>{
    const cap=weaponMaxHp(MAX_WEAPON_LEVEL);
    const upgraded=Math.round(cap*(1+ENDLESS_SHOP.nano.hp));
    const {read}=checkpoint([
      {weaponLv:12,hp:81,maxHp:upgraded},
      {weaponLv:20,hp:200,hpLag:300,maxHp:400},
      {weaponLv:30,hp:0,maxHp:500,paralyzed:true},
    ],4,1);
    const [,normal,worn,broken]=read()!.run.segs;
    expect(normal).toMatchObject({hp:81,maxHp:upgraded});
    expect(worn).toMatchObject({maxHp:upgraded,hp:upgraded/2,hpLag:upgraded*.75,shield:6});
    expect(broken).toMatchObject({hp:0,maxHp:upgraded,paralyzed:true});
  });

  it("旧射程拆分先于归一化，终极、辅助和尾武仍按各自规则恢复",()=>{
    const {read}=checkpoint([
      {weaponId:"mine",weaponLv:19,mods:{damage:0,rate:0,range:80}},
      {weaponId:"stormgun",kind:"ultimate",superTrait:"storm_triple"},
      {weaponId:null,kind:"support",support:"medic",supportLevel:4},
    ],2);
    const {segs,tail}=read()!.run;
    expect(segs[1].mods!.range).toBe(0);
    expect(segs[1].mods!.area).toBe(40);
    expect(segs[2]).toMatchObject({weaponLv:1,superTrait:"storm_triple"});
    expect(segs[3]).toMatchObject({kind:"support",supportLevel:4});
    expect(tail).toEqual(newTail([],{power:3}));
  });

  it("临时试装回归普通节，不把品质和双挂残留带到新武器",()=>{
    const {read}=checkpoint([
      {weaponLv:15,trial:true,grade:2,copies:2,twin:true,mods:{damage:90,rate:60,range:10}},
      {weaponLv:5.7},
    ]);
    const [,slot,gun]=read()!.run.segs;
    expect(slot).toMatchObject({kind:"normal",trial:false,weaponLv:1,weaponId:null,twin:false});
    expect([slot.grade,slot.copies,slot.mods]).toEqual([undefined,undefined,undefined]);
    expect(gun.weaponLv).toBe(5);
  });

  it("损坏的等级字段仍会在折算前被拒绝",()=>{
    expect(checkpoint([{weaponLv:NaN}]).read()).toBeNull();
  });
});

describe("远征断点的攻速调整",()=>{
  it("早期断点依次应用两次平衡调整，层数与其他词条不变",()=>{
    const {read,storage}=checkpoint([
      {weaponLv:3,mods:{damage:14,rate:15,range:8,area:25}},
      {weaponId:"harrier",weaponLv:6,mods:{damage:22,rate:36,range:0,bombLoad:1,flightSpeed:15}},
      {weaponId:null,kind:"support",support:"relay",supportLevel:4},
    ],4,0,{allRate:11,rapid:2,ammo:1,allDamage:10});
    const point=read()!;
    expect(point.run.perks).toEqual({allRate:4.4,rapid:2,ammo:1,allDamage:10});
    expect(point.run.overclockMods).toBe(3);
    expect(point.run.segs[1].mods).toEqual({damage:14,rate:6,range:8,area:25});
    expect(point.run.segs[2].mods).toEqual({damage:22,rate:14.4,range:0,bombLoad:1,flightSpeed:15});
    expect(point.run.segs[3].supportLevel).toBe(4);
    expect(read()).toEqual(point);
    expect(writeCheckpoint(storage,point)).toBe(true);
    expect(read()!.run.perks).toEqual(point.run.perks);
    expect(read()!.run.segs).toEqual(point.run.segs);
  });

  it.each([5,6])("v%i 断点攻速只降低一次，旧档无攻速时不额外添加词条",version=>{
    const mods={damage:22,rate:7.5,range:0};
    const {read,storage}=checkpoint([{mods}],version,0,{allRate:3.5});
    expect(writeCheckpoint(storage,read()!)).toBe(true);
    const point=read()!;
    expect(point.run.perks.allRate).toBe(2.8);
    expect(point.run.segs[1].mods).toEqual({...mods,rate:6});
    expect(writeCheckpoint(storage,point)).toBe(true);
    expect(read()).toEqual(point);
    const legacy=checkpoint([{}],3,0,{}).read()!;
    expect(legacy.run.perks).toEqual({});
    expect(legacy.run.segs[1].mods).toBeUndefined();
  });

  it("旧档和新档拒绝损坏的速率和未知版本",()=>{
    for (const version of [4,5,6,7]) {
      for (const rate of [-1,NaN]) {
        expect(checkpoint([{}],version,0,{allRate:rate}).read()).toBeNull();
        expect(checkpoint([{mods:{damage:0,range:0,rate}}],version).read()).toBeNull();
      }
    }
    for (const version of [0,4.5,9]) expect(checkpoint([{}],version).read()).toBeNull();
  });
});

describe("重新开始主线",()=>{
  function saved() {
    const {storage}=checkpoint([{}]);
    const data=defaultSave();
    data.stats.runs=9;
    data.souls=234;
    data.meta.luck=2;
    storage.setItem(SAVE_KEY_V3,JSON.stringify(data));
    return {storage,mgr:new SaveManager(storage)};
  }

  it("只移除确认的主线断点，长期进度和无尽存档逐字节不变",()=>{
    const {storage,mgr}=saved();
    const other=mgr.resume(false)!;
    Object.assign(other.run,{wave:24,endless:true});
    expect(mgr.checkpoint(other)).toBe(true);
    const profile=storage.getItem(SAVE_KEY_V3),endless=storage.getItem(ENDLESS_KEY);
    const action=mgr.prepareCampaignRestart()!;
    expect(action.point.stage).toBe("waveReward");
    expect(action.discard()).toBe(true);
    expect(action.discard()).toBe(false);
    expect(mgr.prepareCampaignRestart()).toBeNull();
    expect(storage.getItem(SAVE_KEY_V3)).toBe(profile);
    expect(storage.getItem(ENDLESS_KEY)).toBe(endless);
    expect(mgr.resume(true)?.run.wave).toBe(24);
  });

  it.each([RESUME_KEY,SAVE_KEY_V3])("确认期间 %s 已更新时保留新版本",key=>{
    const {storage,mgr}=saved();
    const action=mgr.prepareCampaignRestart()!;
    const newer=storage.getItem(key)+" ";
    storage.setItem(key,newer);
    expect(action.discard()).toBe(false);
    expect(storage.getItem(key)).toBe(newer);
    expect(mgr.resume(false)).not.toBeNull();
  });

  it.each(["refuse","throw"])("删除受阻时不允许开新局 · %s",mode=>{
    const {storage,mgr}=saved();
    storage.removeItem=()=>{ if(mode==="throw") throw new Error("denied"); };
    expect(mgr.prepareCampaignRestart()?.discard()).toBe(false);
    expect(mgr.resume(false)).not.toBeNull();
  });

  it("胜利待结算时不能放弃",()=>{
    const {mgr}=saved();
    expect(mgr.checkpoint({...mgr.resume(false)!,stage:"victory"})).toBe(true);
    expect(mgr.prepareCampaignRestart()).toBeNull();
    expect(mgr.resume(false)?.stage).toBe("victory");
  });
});

describe("旧无尽断点迁移", () => {
  it.each(["ok","quota","invalid"])("副本写入后才释放原键，失败后仍可续关 · %s", (failure) => {
    const { storage, read } = checkpoint([{}]);
    const old = read()!;
    Object.assign(old.run,{endless:true,wave:29});
    delete old.run.runId;
    const original = JSON.stringify(old);
    const d = defaultSave();
    d.stats.runs = 9;
    storage.setItem(SAVE_KEY_V3,JSON.stringify(d));
    storage.setItem(RESUME_KEY,original);
    const write=storage.setItem;
    storage.removeItem = key => write(key,"");
    storage.setItem = (key,val) => {
      if (key === ENDLESS_KEY) {
        if (failure === "quota") throw new Error("no space");
        if (failure === "invalid") val = "{}";
      }
      write(key,val);
    };
    const mgr = new SaveManager(storage);
    expect(mgr.prepareCampaignRestart()).toBeNull();
    expect(mgr.resume(false)).toBeNull();
    expect(mgr.resume(true)?.run).toMatchObject({wave:29,runId:9,endless:true});
    expect(storage.getItem(RESUME_KEY)).toBe(failure === "ok" ? "" : original);
    old.run.endless = false;
    old.run.wave = 13;
    expect(mgr.checkpoint(old)).toBe(failure === "ok");
    expect(mgr.resume(true)?.run.wave).toBe(29);
    expect(mgr.resetProgress()).toBe(true);
    expect(mgr.resume(true)).toBeNull();
    expect(mgr.resume(false)).toBeNull();
  });
});

it.each([5,6,7,8])("版本 %i 续玩保留已有生命与护甲，不再按实际节数增减生命",version=>{
  const {read,storage}=checkpoint([{}, {}, {}],version);
  const data=JSON.parse(storage.getItem(RESUME_KEY)!);
  Object.assign(data.run.segs[0], {armor:0, hpLag:88, bodyHp:version===8?30:undefined});
  storage.setItem(RESUME_KEY,JSON.stringify(data));
  const point=read()!;
  const head=point.run.segs[0];
  expect(head).toMatchObject({hp:80,maxHp:95,armor:0,hpLag:88});
  expect(head.bodyHp).toBeUndefined();
  point.run.segs.pop();
  expect(writeCheckpoint(storage,point)).toBe(true);
  expect(read()!.run.segs[0]).toMatchObject({hp:80,maxHp:95,armor:0,hpLag:88});
});

it("旧回旋刃保留射程增益，剩余货架上的射程卡转为外环扩径并可继续存读",()=>{
  const {storage}=checkpoint([{weaponId:"blade",weaponLv:4,mods:{damage:0,rate:0,range:32}}],6);
  const data=JSON.parse(storage.getItem(RESUME_KEY)!);
  data.run.shopOffers=[{kind:"weapon",id:"blade",stat:"range",grade:1}];
  data.run.arsenal=["blade"];
  storage.setItem(RESUME_KEY,JSON.stringify(data));
  const save=defaultSave();
  save.stats.runs=1;
  save.unlockedWeapons=["blade"];
  const read=()=>readCheckpoint(storage,save);
  const point=read()!;
  expect(point.run.segs[1].mods?.range).toBe(32);
  expect(point.run.shopOffers).toMatchObject([{id:"blade",stat:"orbit",grade:1}]);
  point.run.segs[1].mods!.orbit=50;
  expect(writeCheckpoint(storage,point)).toBe(true);
  expect(read()!.run.segs[1].mods).toMatchObject({range:32,orbit:50});
  point.run.segs[1].mods!.orbit=101;
  expect(writeCheckpoint(storage,point)).toBe(true);
  expect(read()).toBeNull();
});
