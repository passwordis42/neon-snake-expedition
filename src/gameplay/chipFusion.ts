import { CHIP_IDS, minChipGrade, type ChipId } from "../config/chips";
import type { SaveData } from "../save/migrate";
import type { Grade } from "./chipKit";

// 每行依次为普通、优秀、史诗、传奇的实际件数，含装配中的一枚。
// 旧库存只有最高品质，首次改动时按 1 枚导入。空行也要保留，防止旧图鉴或断点补回已消耗的芯片。
export type ChipStack = [number, number, number, number];
export type ChipStacks = Partial<Record<ChipId, ChipStack>>;
type Stock = Pick<SaveData, "chipVault" | "chipStacks" | "chipLoadout">;

export function validStack(raw: unknown): raw is ChipStack {
  return Array.isArray(raw) && raw.length === 4 && raw.every(n => Number.isSafeInteger(n) && n >= 0);
}

export function stackOf(d: Stock, id: ChipId): ChipStack {
  const stack = d.chipStacks[id];
  if (stack) return [...stack];
  const initial: ChipStack = [0,0,0,0];
  const grade = d.chipVault[id];
  if (grade !== undefined) initial[grade] = 1;
  return initial;
}

// 战斗、装配和暂停页继续只读最高品质，副本不会叠加战斗效果。
export function setStack(d: Pick<Stock,"chipVault" | "chipStacks">, id: ChipId, stack: ChipStack) {
  const floor = minChipGrade(id);
  if (floor) {
    stack = [...stack];
    stack.fill(0, 0, floor);
  }
  d.chipStacks[id] = stack;
  const highest = ([3,2,1,0] as const).find(i => stack[i] > 0);
  if (highest === undefined) delete d.chipVault[id];
  else d.chipVault[id] = highest;
}

export function storeChip(d: SaveData, id: ChipId, grade: Grade) {
  if (grade < minChipGrade(id)) return;
  const stack = stackOf(d,id);
  const improved = grade > (d.chipVault[id] ?? -1);
  stack[grade] = Math.min(Number.MAX_SAFE_INTEGER, stack[grade] + 1);
  setStack(d,id,stack);
  d.chipsOwned[id] = true;
  if (improved) d.chipUnread = [id, ...d.chipUnread.filter(i => i !== id)];
}

export function chipMaterials(d: Stock, target: ChipId, grade = d.chipVault[target]) {
  if (grade === undefined || grade < minChipGrade(target) || grade === 3 || !stackOf(d,target)[grade]) return [];
  return CHIP_IDS.flatMap(id => {
    if (grade < minChipGrade(id) || (id !== target && d.chipLoadout.includes(id))) return [];
    const count = stackOf(d,id)[grade] - Number(id === target);
    return count > 0 ? [{ id, count, spare: id === target || d.chipVault[id]! > grade }] : [];
  });
}

/** 以指定型号为主芯片。确认时重新核对品质、装配和两件材料数量，整笔操作在副本上完成。 */
export function fuseChips(d: SaveData, target: ChipId, grade: Grade, materials: ChipId[]): SaveData | null {
  if (!d.meta.bag || !CHIP_IDS.includes(target) || ![0,1,2].includes(grade) || materials.length !== 2) return null;
  const available = new Map(chipMaterials(d,target,grade).map(row => [row.id,row.count]));
  for (const id of materials) {
    const count = available.get(id);
    if (!count) return null;
    available.set(id,count-1);
  }
  const next = { ...d, chipStacks:{ ...d.chipStacks }, chipVault:{ ...d.chipVault } };
  for (const id of materials) {
    const stack = stackOf(next,id);
    stack[grade]--;
    setStack(next,id,stack);
  }
  const stack = stackOf(next,target);
  stack[grade]--;
  stack[grade + 1]++;
  setStack(next,target,stack);
  next.chipUnread = d.chipUnread.filter(id => id !== target && next.chipVault[id] !== undefined);
  return next;
}
