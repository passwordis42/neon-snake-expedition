import { describe, expect, it } from "vitest";
import { type WeaponId } from "../src/config/weapons";
import { rollWeaponCrate } from "../src/engine/weaponCrate";
import { STARTERS } from "../src/gameplay/arsenal";

const gun = (weaponId: WeaponId, id: number) => ({ id, weaponId, weaponLv: 1 });
const starter = { arsenal: [...STARTERS], perks: {}, segs: [gun("blaster", 1)] };
const first = () => 0;

describe("武器箱按开局武器库和拾取时的空位结算", () => {
  it("已有型号、试用和超级武器不会出现在新武器池", () => {
    const segs = [...starter.segs, { ...gun("shotgun", 2), trial: true }];
    const arsenal: WeaponId[] = [...STARTERS, "stormgun", "tesla"];
    for (const [index,id] of ["tesla","mine","boomerang"].entries()) {
      expect(rollWeaponCrate({ segs, arsenal, perks: {} }, true, 0, () => (index + .5) / 3)).toEqual({ k: "new", id });
    }
  });
  it("满装或拿齐时强化已有武器，不消耗升级卡次数", () => {
    const upgrade = { k: "wup", weaponId: "blaster", lv: 1 };
    expect(rollWeaponCrate(starter, false, 0, first)).toMatchObject(upgrade);
    expect(rollWeaponCrate({ ...starter, segs: STARTERS.map(gun) }, true, 0, first)).toMatchObject(upgrade);
    expect(rollWeaponCrate({ ...starter, arsenal: [...STARTERS, "frost"], segs: STARTERS.map(gun) }, true, 0, first))
      .toEqual({ k: "new", id: "frost" });
  });
  it("优先强化未满级的枪，满级只补份数，传奇满级时折金币",()=>{
    const full={...gun("blaster",1),weaponLv:10};
    const draw=(segs:typeof full[])=>rollWeaponCrate({...starter,segs},false,0,first);
    expect(draw([full,gun("shotgun",2)])).toMatchObject({k:"wup",id:"2"});
    expect(draw([full])).toEqual({k:"copy",id:1});
    const legendary={...full,grade:3 as const};
    expect(draw([legendary])).toEqual({k:"gold",amount:8});
  });
  it("满装且没有可强化的基础型号时，只提供全体火力", () => {
    const segs = [gun("stormgun", 1), { ...gun("tesla", 2), trial: true }];
    expect(rollWeaponCrate({ ...starter, segs }, false, 0, first)).toEqual({ k: "global", damage: 6 });
  });
});
