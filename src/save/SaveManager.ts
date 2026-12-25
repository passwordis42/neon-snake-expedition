import { importLegacyChips } from "../gameplay/hangar";
import { RESUME_KEY, readCheckpoint, writeCheckpoint, type Checkpoint } from "./expedition";
import { defaultSave, SAVE_KEY_V2, SAVE_KEY_V3, loadAndMigrate, persistSave, type SaveData } from "./migrate";

export class SaveManager {
  data: SaveData;

  // null 用于独立测试场。只创建新的内存角色，连迁移和断点读取都不访问正式存档。
  constructor(storage: Storage | null = localStorage) {
    this.storage = storage;
    this.data = storage ? loadAndMigrate(storage) : defaultSave();
    const legacy = this.resume()?.run;
    if (legacy && importLegacyChips(this.data, legacy)) this.persist();
  }

  private readonly storage: Storage | null;

  get hasProgress(): boolean {
    const d = this.data;
    return !!(d.souls || d.tailResearch.length || Object.keys(d.supportLevels).length || d.evoPoints || d.guideDone || d.migratedFrom || d.heatMax ||
      Object.values(d.stats).some(Boolean) || Object.values(d.meta).some(Boolean) ||
      Object.keys(d.chars).length > 1 || Object.keys(d.chipsOwned).length || Object.keys(d.evos).length ||
      Object.values(d.achievements).some(a => a.unlocked || a.progress));
  }

  resume() { return this.storage ? readCheckpoint(this.storage, this.data) : null; }

  checkpoint(point: Checkpoint) { return this.storage ? writeCheckpoint(this.storage, point) : false; }

  finishRun() {
    try { this.storage?.removeItem(RESUME_KEY); } catch { /* 禁用本地存储仍可结算 */ }
  }

  resetProgress(): boolean {
    if (!this.storage) return false;
    const fresh = defaultSave();
    fresh.sound = this.data.sound;
    try {
      this.storage.setItem(SAVE_KEY_V3, JSON.stringify(fresh));
      this.storage.removeItem(SAVE_KEY_V2);
      this.storage.removeItem(RESUME_KEY);
      this.data = fresh;
      return true;
    } catch { return false; }
  }

  meta(id: string): number {
    return this.data.meta[id] || 0;
  }

  persist(): void {
    if (this.storage) persistSave(this.storage, this.data);
  }
}
