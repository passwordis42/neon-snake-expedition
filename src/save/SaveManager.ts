import type { ChipId } from "../config/chips";
import type { Grade } from "../gameplay/chipKit";
import { fuseChips } from "../gameplay/chipFusion";
import { importLegacyChips } from "../gameplay/hangar";
import { equipTail, researchTail } from "../gameplay/tailResearch";
import { researchWeapon } from "../gameplay/arsenal";
import type { WeaponId } from "../config/weapons";
import { ENDLESS_KEY, RESUME_KEY, readCheckpoint, writeCheckpoint, type Checkpoint } from "./expedition";
import { defaultSave, SAVE_KEY_V2, SAVE_KEY_V3, loadAndMigrate, persistSave, type SaveData } from "./migrate";

export class SaveManager {
  data: SaveData;

  // null 用于独立测试场。只创建新的内存角色，连迁移和断点读取都不访问正式存档。
  constructor(storage: Storage | null = localStorage) {
    this.storage = storage;
    this.data = storage ? loadAndMigrate(storage) : defaultSave();
    if (!storage) return;
    const legacy = readCheckpoint(storage, this.data);
    const endless = readCheckpoint(storage, this.data, ENDLESS_KEY);
    if (legacy?.run.endless) {
      // 早期仅有一个断点。新键写入、读回并通过结构校验前，绝不复用旧键。
      this.legacyEndless = true;
      if (endless?.run.endless || (writeCheckpoint(storage, legacy) && readCheckpoint(storage, this.data, ENDLESS_KEY)?.run.endless)) {
        this.removeLegacy();
      }
    } else if (legacy?.stage === "victory" && endless?.run.campaignCleared && endless.run.runId === legacy.run.runId) {
      // 切换完成后若在删除旧断点前中断，以已写入的续战为准。
      this.finishRun(false);
    }
    for (const point of [legacy, endless]) {
      if (point && importLegacyChips(this.data, point.run)) this.persist();
    }
  }

  private readonly storage: Storage | null;
  private legacyEndless = false;
  private activeEndless = false;

  private removeLegacy() {
    try {
      this.storage?.removeItem(RESUME_KEY);
      this.legacyEndless = false;
    } catch { /* 保留原键供下次迁移 */ }
  }

  get hasProgress(): boolean {
    const d = this.data;
    return !!(d.souls || d.weaponPoints || d.unlockedWeapons.length || d.tailResearch.length || Object.keys(d.supportLevels).length || d.evoPoints || d.guideDone || d.migratedFrom || d.heatMax ||
      Object.values(d.stats).some(Boolean) || Object.values(d.meta).some(Boolean) ||
      Object.keys(d.chars).length > 1 || Object.keys(d.chipsOwned).length || Object.keys(d.evos).length ||
      Object.values(d.achievements).some(a => a.unlocked || a.progress));
  }

  resume(endless?: boolean): Checkpoint | null {
    if (!this.storage) return null;
    if (endless === undefined && this.activeEndless) return this.resume(true) ?? this.resume(false);
    if (endless !== true && !this.legacyEndless) {
      const point = readCheckpoint(this.storage, this.data);
      if (point && !point.run.endless) return point;
    }
    if (endless === false) return null;
    const point = readCheckpoint(this.storage, this.data, ENDLESS_KEY);
    if (point?.run.endless) return point;
    return this.legacyEndless ? readCheckpoint(this.storage, this.data) : null;
  }

  checkpoint(point: Checkpoint) {
    if (!this.storage || (this.legacyEndless && !point.run.endless)) return false;
    if (!writeCheckpoint(this.storage, point)) return false;
    this.activeEndless = !!point.run.endless;
    if (point.run.endless && this.legacyEndless && readCheckpoint(this.storage, this.data, ENDLESS_KEY)?.run.endless) this.removeLegacy();
    return true;
  }

  finishRun(endless = false) {
    if (this.legacyEndless) {
      if (!endless) return;
      this.removeLegacy();
    }
    try { this.storage?.removeItem(endless ? ENDLESS_KEY : RESUME_KEY); } catch { /* 禁用本地存储仍可结算 */ }
  }

  /** 只允许放弃确认时看到的主线。其他标签页有新进度、存储受限时都不启动新局。 */
  prepareCampaignRestart() {
    const storage = this.storage;
    if (!storage || this.legacyEndless) return null;
    try {
      const snapshot = storage.getItem(RESUME_KEY);
      const profile = storage.getItem(SAVE_KEY_V3);
      const point = this.resume(false);
      if (!snapshot || !point || point.stage === "victory") return null;
      return { point, discard: () => {
        try {
          if (storage.getItem(RESUME_KEY) !== snapshot || storage.getItem(SAVE_KEY_V3) !== profile) return false;
          storage.removeItem(RESUME_KEY);
          return storage.getItem(RESUME_KEY) === null;
        } catch { return false; }
      }};
    } catch { return null; }
  }

  resetProgress(): boolean {
    if (!this.storage) return false;
    const fresh = defaultSave();
    fresh.sound = this.data.sound;
    try {
      this.storage.setItem(SAVE_KEY_V3, JSON.stringify(fresh));
      this.storage.removeItem(SAVE_KEY_V2);
      this.storage.removeItem(RESUME_KEY);
      this.storage.removeItem(ENDLESS_KEY);
      this.legacyEndless = false;
      this.data = fresh;
      return true;
    } catch { return false; }
  }

  meta(id: string): number {
    return this.data.meta[id] || 0;
  }

  /** 点数与型号一起写入。空间不足时保留原状态，允许重试。 */
  unlockWeapon(id: WeaponId): "unlocked" | "invalid" | "unsaved" {
    const next = { ...this.data, unlockedWeapons:[...this.data.unlockedWeapons] };
    if (!researchWeapon(next,id)) return "invalid";
    if (!this.storage || !persistSave(this.storage,next)) return "unsaved";
    this.data.weaponPoints = next.weaponPoints;
    this.data.unlockedWeapons = next.unlockedWeapons;
    return "unlocked";
  }

  changeTail(action: "researchTail" | "equipTail", key: string): "saved" | "invalid" | "unsaved" {
    const next = { ...this.data, tailResearch:[...this.data.tailResearch] };
    const change = action === "researchTail" ? researchTail : equipTail;
    if (!change(next,key)) return "invalid";
    if (!this.storage || !persistSave(this.storage,next)) return "unsaved";
    this.data.souls = next.souls;
    this.data.tailResearch = next.tailResearch;
    this.data.equippedTail = next.equippedTail;
    return "saved";
  }

  upgradeChip(id: ChipId, grade: Grade, materials: ChipId[]): "upgraded" | "invalid" | "unsaved" {
    const next = fuseChips(this.data,id,grade,materials);
    if (!next) return "invalid";
    if (!this.storage || !persistSave(this.storage,next)) return "unsaved";
    this.data.chipVault = next.chipVault;
    this.data.chipStacks = next.chipStacks;
    this.data.chipUnread = next.chipUnread;
    return "upgraded";
  }

  persist(): boolean {
    return !!this.storage && persistSave(this.storage, this.data);
  }
}
