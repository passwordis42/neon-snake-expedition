import { expect, it } from "vitest";
import { ARENA } from "../src/config/movement";
import { clampCamera, NO_PAD } from "../src/gameplay/camera";
import { caveAt } from "../src/gameplay/caves";
import { perimeterSpawn } from "../src/gameplay/perimeterSpawn";
import { mulberry32 } from "../src/gameplay/r8";
import { emptyTerrain, layoutTerrain, openGround, wallAt } from "../src/gameplay/terrain";

function scene(viewW = 1280, viewH = 720, zoom = 1, x = 1800, y = 1200) {
  return {
    viewW, viewH, zoom, cam: clampCamera(x, y, viewW, viewH, zoom, NO_PAD),
    run: { segs: [{ x, y, radius: 26 }] }, terrain: emptyTerrain(),
    enemies: [] as { x: number; y: number; r: number; dead: boolean }[],
    spawnRng: mulberry32(42),
  };
}

it("镜头前移、贴墙、横竖屏与超宽屏仍从屏幕外进入，精英半径也完全不可见", () => {
  for (const [w,h,z] of [[1280,720,1.12],[390,844,.75],[667,375,.92],[5120,1080,1.2]]) {
    for (const [x,y] of [[1800,1200],[50,50],[3550,2350],[50,1200]]) {
      const g = scene(w,h,z,x,y);
      g.cam = clampCamera(x + 95,y - 35,w,h,z,NO_PAD);
      for (let i=0; i<24; i++) {
        const p = perimeterSpawn(g,30)!;
        expect(p.telegraph).toBe(false);
        expect(Math.max(Math.abs(p.x-g.cam.x)-w/(2*z), Math.abs(p.y-g.cam.y)-h/(2*z))).toBeGreaterThan(30);
        expect(Math.hypot(p.x-x,p.y-y)).toBeGreaterThan(375);
        expect(openGround(g.terrain,p.x,p.y,36)).toEqual({x:p.x,y:p.y});
      }
    }
  }
});

it("编队按方向投射，既有怪物、蛇尾和遮蔽物迫使新落点避开", () => {
  const g = scene(), target = {x:2020,y:1200};
  const p = perimeterSpawn(g,18,target)!;
  expect(p.x).toBeGreaterThan(2440);
  expect(p.y).toBe(1200);
  g.enemies.push({...p,dead:false,r:18});
  expect(perimeterSpawn(g,18,target)).not.toEqual(p);
  g.enemies[0].dead = true;
  g.run.segs.push({...p,radius:20});
  const q = perimeterSpawn(g,18,target)!;
  expect(Math.hypot(q.x-p.x,q.y-p.y)).toBeGreaterThan(147);
  g.run.segs.pop();
  g.terrain.walls.push({id:1,x:p.x-5,y:p.y-5,w:10,h:10,hp:1,maxHp:1,shakeT:0});
  expect(perimeterSpawn(g,18,target)).toEqual(q);
  g.terrain.walls = [{id:2,x:0,y:0,w:ARENA.width,h:ARENA.height,hp:1,maxHp:1,shakeT:0}];
  expect(perimeterSpawn(g,18,target)).toBeNull();
});

it("四章的岩壁和山洞不能把刷怪点推回视野，批量补位不重叠", () => {
  for (let ch=0;ch<4;ch++) {
    const g=scene();
    g.terrain=layoutTerrain(ch,mulberry32(9+ch),[{x:1800,y:1200,r:160}]);
    for (let i=0;i<26;i++) {
      const p=perimeterSpawn(g,22)!;
      expect(p.telegraph).toBe(false);
      expect(wallAt(g.terrain,p.x,p.y,28)).toBeNull();
      expect(caveAt(g.terrain,p.x,p.y)).toBeNull();
      expect(g.enemies.every(e=>Math.hypot(p.x-e.x,p.y-e.y)>=49)).toBe(true);
      g.enemies.push({...p,r:22,dead:false});
    }
  }
});

it("全图可见时只使用远处地图边缘，并要求预警", () => {
  for (const [x,y] of [[1800,1200],[50,50],[3500,2200]]) {
    const g = scene(5000,3200,1,x,y);
    for (let i=0;i<24;i++) {
      const p = perimeterSpawn(g,20)!;
      expect(p.telegraph).toBe(true);
      expect(Math.hypot(p.x-x,p.y-y)).toBeGreaterThan(685);
      expect(Math.min(p.x,p.y,ARENA.width-p.x,ARENA.height-p.y)).toBeCloseTo(74);
    }
  }
});
