import { ACHIEVEMENTS } from "../config/achievements";
import { CAMPAIGN } from "../config/campaign";
import { CHIP_IDS } from "../config/chips";
import { META } from "../config/meta";
import { SNAKE_IDS } from "../config/snakes";
import { EVOS } from "../config/weapons";
import { MILESTONES } from "../gameplay/arsenal";
import { MAX_SUPPORT_LEVEL, SUPPORT_IDS } from "../gameplay/support";
import { TAIL_IDS } from "../gameplay/tail";
import { defaultSave, loadAndMigrate, type SaveData, type StorageLike } from "./migrate";
import { SaveManager } from "./SaveManager";

// 开发远征还要支持正常的波次、商店、撤销和结算。存档接口不变，但所有写入止于本页。
class SessionProgress implements Storage {
  private items = new Map<string,string>();
  get length() { return this.items.size; }
  getItem(key:string) { return this.items.get(key) ?? null; }
  setItem(key:string, value:string) { this.items.set(key,value); }
  removeItem(key:string) { this.items.delete(key); }
  clear() { this.items.clear(); }
  key(index:number) { return [...this.items.keys()][index] ?? null; }
}

export function unlockedProfile(): SaveData {
  const d=defaultSave();
  d.unlockedWeapons=MILESTONES.map(row=>row.id);
  for (const node of META) d.meta[node.id]=node.max;
  for (const id of SNAKE_IDS) d.chars[id]=true;
  for (const {to} of EVOS) d.evos[to]=true;
  for (const {id,goal} of ACHIEVEMENTS) d.achievements[id]={progress:goal,unlocked:true,claimed:true};
  Object.assign(d.stats,{bestWave:CAMPAIGN,bosses:4,kills:900,wins:1});
  d.heatMax=10;
  d.guideDone=true;
  d.tailResearch=TAIL_IDS.filter(id=>id!=="blade");
  for (const id of SUPPORT_IDS) d.supportLevels[id]=MAX_SUPPORT_LEVEL;
  for (const id of CHIP_IDS) {
    d.chipsOwned[id]=true;
    d.chipVault[id]=3;
  }
  return d;
}

export function createTrialSave(): SaveManager {
  const save=new SaveManager(new SessionProgress());
  save.data=unlockedProfile();
  save.persist();
  return save;
}

// 普通靶场只投影永久进度。禁止触发旧档迁移回写、读取局内断点或继承已装配的芯片。
export function createRangeSave(developer:boolean, source?:Pick<StorageLike,"getItem">): SaveManager {
  const save=new SaveManager(null);
  const profile=developer ? unlockedProfile() : loadAndMigrate({
    getItem:key=>(source ?? localStorage).getItem(key),
    setItem:()=>{},
  });
  const {stats,achievements,evos,tailResearch,meta,sound,unlockedWeapons}=profile;
  Object.assign(save.data,{stats,achievements,evos,tailResearch,meta,sound,unlockedWeapons});
  return save;
}
