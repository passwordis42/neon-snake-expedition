import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test("半透明只淡化离架维修机，单机双机实修量不变，停机后收回全部飞行体", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const results = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.addNormal();
    g.addNormal();
    g.startWave();
    const r = g.run!, [head,gun,fixed,dock] = r.segs;
    Object.assign(fixed,{kind:"support",support:"relay",supportLevel:1,weaponId:null});
    Object.assign(dock,{kind:"support",support:"medic",supportLevel:1,weaponId:null});
    r.runT=1;
    // 读最终精灵属性，包括实际渲染时乘上的不透明度，并检查旧帧精灵已回收。
    const visible = (id:string) => g.actorLayer.children.filter(s=>
      s.visible && "texture" in s && s.texture===g.registry.get("support/"+id)
    ).map(s=>s.alpha);
    function frame(twin:boolean, faded:boolean, offline=false) {
      g.settings.translucentWeapons=faded;
      Object.assign(dock,{medicTwin:twin,paralyzed:offline,hp:offline?0:dock.maxHp,cd:2,recoil:0});
      head.hp=head.maxHp-10;
      gun.hp=gun.maxHp-10;
      const hp=head.hp, body=gun.hp;
      g.updateSupport(2);
      g.renderWorld();
      g.app.render();
      return {twin,faded,offline,medic:visible("medic"),dock:visible("dock"),relay:visible("relay"),
        repaired:[head.hp-hp,gun.hp-body],pass:g.fxs.weaponPass,opacity:g.sprites.opacity};
    }
    return [frame(false,false),frame(false,true),frame(true,true),frame(true,false),
      frame(true,true,true),frame(true,false,true),frame(false,true),frame(false,false)];
  });
  for (const f of results) {
    expect(f.dock).toEqual([f.offline ? .38 : 1]);
    expect(f.relay).toEqual([1]);
    expect(f.medic).toEqual(f.offline ? [] : Array(f.twin ? 2 : 1).fill(f.faded ? .5 : 1));
    expect(f.repaired).toEqual(f.offline ? [0,0] : [3,f.twin ? 3 : 0]);
    expect(f.pass).toBe(false);
    expect(f.opacity).toBe(1);
  }
});
