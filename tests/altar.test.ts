import { expect, it, describe } from "vitest";
import { ALTAR, altarPerk, blessingText } from "../src/gameplay/altar";
import { PERKS } from "../src/config/perks";
import { resolveAltar } from "../src/engine/altar";
import type { Game } from "../src/engine/Game";

describe("神秘祭坛", () => {
  it("保留原时长、靠近判定和三种概率，显示实际增援人数", () => {
    expect(ALTAR).toMatchObject({radius:34, life:30});
    const counts = { blessing:0, restore:0, curse:0 };
    for (let n=0; n<100; n++) {
      const r = {segs:[{hp:1,maxHp:10,shield:2,paralyzed:false}],runT:2,ult:80,perks:{},wave:6};
      const rolls=[n/100,0,0];
      const enemies=[{elite:false},{elite:true}];
      const g={ run:r, runRng:()=>rolls.shift()!, bodySlots:()=>6, save:{meta:()=>0}, addPerk:()=>{},
        rollEnemy:()=>"grunt", spawnEnemy:()=>enemies.pop() } as unknown as Game;
      const result=resolveAltar(g);
      counts[result.kind]++;
      if (result.kind==="restore") {
        expect(r.segs[0]).toMatchObject({hp:10,shield:2});
        expect(r.ult).toBe(100);
        expect(result.detail).toContain("大招 +20%");
      }
      if (result.kind==="curse") expect(result.detail).toBe("增援 2 名敌人 · 精英 1 名");
    }
    expect(counts).toEqual({blessing:50,restore:25,curse:25});
  });

  it("属性上限、一次性祝福、未实现的旧词条不会吃掉有效奖励", () => {
    const perks = {armor:5,agile:1,cruise:12,regen:1,thorns:1,ultpower:2};
    const found=new Set<string|undefined>();
    for (let i=0;i<400;i++) {
      const rolls=[Math.floor(i/20)/20,(i%20)/20];
      found.add(altarPerk(perks,false,0,15,()=>rolls.shift()!));
    }
    expect(found.has("power")).toBe(true);
    for(const id of ["blast","fasthand","toxic","slot","agile","regen","thorns","armor","ultpower",undefined]) expect(found.has(id)).toBe(false);
    const all = Object.fromEntries(Object.keys(PERKS).map(id=>[id,Infinity]));
    expect(altarPerk(all,false,0,15,()=>0)).toBeUndefined();
  });

  it("临时提示按实际属性、即时收益和单次复活区分", () => {
    expect(blessingText("agile",{cruise:14}).detail).toContain("+1%");
    expect(blessingText("phoenix",{}).detail).toContain("本局一次");
    expect(blessingText("slot",{}).detail).toContain("即时");
    expect(blessingText("drone",{}).detail).toContain("从蛇头");
  });
});
