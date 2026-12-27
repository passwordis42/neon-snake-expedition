import { describe, expect, it } from "vitest";
import { dealSupply, restoreShopSkips, skipsAfterRefresh, weaponWeight, type SupplyCard } from "../src/gameplay/supply";

const gun = (id:"blaster"|"laser"|"shotgun", grade:0|1|2|3=0, sold=false):SupplyCard =>
  ({kind:"weapon",id,grade,sold});
const deck = [gun("blaster"),gun("laser"),gun("shotgun")];

describe("每次进站独立的武器跳过记录",()=>{
  it("同排同型号只算一次，任一品质已买则不算，未出现和已购均不清掉旧次数",()=>{
    const prev={blaster:1,laser:2,shotgun:1};
    const cards:SupplyCard[]=[gun("blaster"),gun("blaster",3),gun("laser",1),gun("laser",2,true),
      {kind:"support",id:"medic"},{kind:"mod",id:"power"}];
    const next=skipsAfterRefresh(cards,prev);
    expect(next).toEqual({blaster:2,laser:2,shotgun:1});
    expect(prev).toEqual({blaster:1,laser:2,shotgun:1});
    expect(skipsAfterRefresh(cards.reverse(),prev)).toEqual(next);
    expect(skipsAfterRefresh([gun("laser")],next).laser).toBe(3);
  });

  it("权重为 1、1/2、1/4、0，其他候选分到释放的权重",()=>{
    expect([0,1,2,3].map(blaster=>weaponWeight("blaster",{blaster}))).toEqual([1,.5,.25,0]);
    // 在 3 种武器抽 1 张的场景中，用等距抽样精确验证 1/3、1/5、1/9、0。
    for (const [blaster,expected] of [30,18,10,0].entries()){
      const draws=Array.from({length:90},(_,i)=>dealSupply(deck,1,[deck[0]],()=>(i+.5)/90,{skips:{blaster}})[0].id);
      expect(draws.filter(id=>id==="blaster")).toHaveLength(expected);
      expect(draws.filter(id=>id==="laser")).toHaveLength((90-expected)/2);
    }
  });

  it("追踪加权相乘且只作用于首个缺件，第三次跳过后追踪和异品质补位均不能绕过",()=>{
    const count=(n:number)=>Array.from({length:110},(_,i)=>dealSupply(deck,1,[],()=>(i+.5)/110,{boost:["blaster"],trackingWeight:3,skips:{blaster:n}})[0].id)
      .filter(id=>id==="blaster").length;
    expect(count(2)).toBe(30); // 0.75 / 2.75
    expect(count(3)).toBe(0);
    const hand=dealSupply(deck,5,[],()=>0,{boost:["blaster","shotgun"],trackingWeight:5,allowExtraGrades:true,skips:{blaster:3,laser:3}});
    expect(hand.map(c=>c.id)).toEqual(["shotgun","shotgun"]);
    expect(dealSupply(deck,5,[],()=>0,{boost:["blaster"],trackingWeight:5,allowExtraGrades:true,skips:{blaster:3,laser:3,shotgun:3}})).toEqual([]);
    const rolls=[0,.55];
    expect(dealSupply(deck,2,[],()=>rolls.shift()!,{boost:["blaster","laser"],trackingWeight:5}).map(c=>c.id)).toEqual(["blaster","shotgun"]);
  });

  it("旧档没有记录时正常进站，读档只保留已解锁的合法计数",()=>{
    expect(restoreShopSkips(undefined,["blaster"])).toEqual({});
    expect(restoreShopSkips({laser:1,blaster:3,shotgun:2.5,tesla:-1,mine:4},["blaster","shotgun","tesla","mine"])).toEqual({blaster:3});
  });
});
