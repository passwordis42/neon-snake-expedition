import { loadAndMigrate, persistSave, type SaveData } from "./migrate";

export class SaveManager {
  data: SaveData;

  constructor(storage: Storage = localStorage) {
    this.storage = storage;
    this.data = loadAndMigrate(storage);
  }

  private storage: Storage;

  meta(id: string): number {
    return this.data.meta[id] || 0;
  }

  persist(): void {
    persistSave(this.storage, this.data);
  }
}
