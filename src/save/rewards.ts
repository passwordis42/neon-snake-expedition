import { CHIP_IDS, minChipGrade } from "../config/chips";
import type { Run } from "../engine/Game";
import type { ChipDrop } from "../gameplay/chipKit";
import type { SaveData } from "./migrate";

// 只跟随永久存档写入，不能跟波初断点一起回退。每种模式只保留一波的凭据。
const seats = ["field0", "field1", "wave0", "wave1", "combat0", "combat1"] as const;
export type BossSeat = typeof seats[number];
export interface BossReceipt { chip?: ChipDrop; collected?: boolean }
interface WaveReceipt {
  runId: number;
  wave: number;
  bosses: Partial<Record<BossSeat, BossReceipt>>;
  bounty?: { chapter: number; gold: number; souls: number };
}
export type Receipts = Partial<Record<"campaign" | "endless", WaveReceipt>>;

function count(n: number) { return Number.isSafeInteger(n) && n >= 0; }

export function parseReceipts(raw: unknown): Receipts {
  const result: Receipts = {};
  for (const mode of ["campaign", "endless"] as const) {
    const item = (raw as Receipts | null)?.[mode];
    if (!item || !count(item.runId) || !count(item.wave)) continue;
    const { runId, wave, bounty } = item;
    const receipt: WaveReceipt = { runId, wave, bosses: {} };
    if (bounty && count(bounty.chapter) && bounty.chapter < 4 && count(bounty.gold) && count(bounty.souls)) {
      receipt.bounty = { chapter:bounty.chapter, gold:bounty.gold, souls:bounty.souls };
    }
    for (const seat of seats) {
      const boss = item.bosses?.[seat];
      if (!boss || typeof boss !== "object") continue;
      const chip = boss.chip;
      const entry: BossReceipt = { collected: boss.collected === true };
      if (chip && CHIP_IDS.includes(chip.id) && count(chip.grade) && chip.grade >= minChipGrade(chip.id) && chip.grade <= 3) {
        entry.chip = { id:chip.id, grade:chip.grade, boss:true };
      }
      receipt.bosses[seat] = entry;
    }
    result[mode] = receipt;
  }
  return result;
}

export function waveReceipt(data: SaveData, run: Run): WaveReceipt | undefined {
  if (run.daily || !run.runId) return;
  const mode = run.endless ? "endless" : "campaign";
  const slots = data.receipts ??= {};
  const last = slots[mode];
  if (last?.runId === run.runId && last.wave === run.wave) return last;
  return slots[mode] = { runId:run.runId, wave:run.wave, bosses:{} };
}

// 金币与局内合约记录同步补回波初。蛇魂和凭据在同一次 localStorage 写入中提交。
export function applyBounty(run: Run, {chapter, gold, souls}: NonNullable<WaveReceipt["bounty"]>) {
  if (run.bountyDone[chapter]) return false;
  run.gold += gold;
  run.goldEarned += gold;
  run.bountyGold += gold;
  run.bountySouls += souls;
  run.bountyWins++;
  run.bountyDone[chapter] = true;
  return true;
}

export function restoreBounty(data: SaveData, r: Run) {
  const receipt = data.receipts?.[r.endless ? "endless" : "campaign"];
  if (receipt?.bounty && receipt.runId === r.runId && receipt.wave === r.wave) applyBounty(r, receipt.bounty);
}
