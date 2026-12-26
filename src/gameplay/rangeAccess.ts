import { BASE_WEAPON_IDS, EVOS } from "../config/weapons";
import type { SaveData } from "../save/migrate";
import { arsenalFor } from "./arsenal";
import { TAIL_IDS } from "./tail";
import { researchedTails } from "./tailResearch";

/** 进入靶场时只从永久进度建立清单。断点里的试装、完成配方条件或达到研发波次都不等于已解锁。 */
export function rangeAccess(save: SaveData, developer: boolean) {
  const known = arsenalFor(save);
  const researched = researchedTails(save);
  const base = BASE_WEAPON_IDS.filter(id => developer || known.includes(id));
  const supers = EVOS.map(ev => ev.to).filter(id => developer || save.evos[id] === true);
  const tails = TAIL_IDS.filter(id => developer || researched.includes(id));
  return { developer, base, supers, tails, weapons:[...base, ...supers] };
}

export type RangeAccess = ReturnType<typeof rangeAccess>;
