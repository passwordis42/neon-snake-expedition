import { expect, it } from "vitest";
import { lobVials, type Lob } from "../src/engine/groundPatterns";
import type { Game, Seg } from "../src/engine/Game";
import { mulberry32 } from "../src/gameplay/r8";

it("剧毒瓶在各自预定落点附近独立散布，主瓶保留覆盖，弹道与预告一致且不超出射程",()=>{
  const s={x:900,y:900,weaponId:"poison",id:1} as Seg;
  const aim={x:s.x+305,y:s.y}, points:Lob[]=[];
  const g={
    runRng:mulberry32(937),
    spawnBullet(x,y,a,{lob,spd,life}) {
      points.push(lob!);
      expect(x+Math.cos(a)*spd*life).toBeCloseTo(lob!.x);
      expect(y+Math.sin(a)*spd*life).toBeCloseTo(lob!.y);
    },
  } as Game;
  for(let i=0;i<20;i++) lobVials(g,s,aim,2,1,18,"#9dff4a",310);
  expect(points).toHaveLength(60);
  const primary=points.filter((_,i)=>i%3===0);
  expect(new Set(primary.map(p=>Math.round(p.y))).size).toBeGreaterThan(10);
  expect(primary.some(p=>p.y>aim.y+25)).toBe(true);
  expect(primary.some(p=>p.y<aim.y-25)).toBe(true);
  points.forEach((p,i)=>{
    const center=s.x+(aim.x-s.x)*(1-(i%3)/3);
    expect(Math.hypot(p.x-center,p.y-aim.y)).toBeLessThanOrEqual(70*.65+1e-6);
    expect(Math.hypot(p.x-s.x,p.y-s.y)).toBeLessThanOrEqual(310+1e-6);
  });
});
