// 静态站的本标签页开关。游戏存档、画质设置和 URL 都不保存密码或开关状态。
const KEY = "neonSnakeDeveloper_v1";
const SALT = "9bbfbf2774470dc4f90ee231e3eef5e2";
const VERIFIER = "51b1eef31b8eaf81c2f118938466f9605f8fa9fb96e6b11ae2779fcb18670b9f";
const encode = (s: string) => new TextEncoder().encode(s);
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
let verified: string | null = null;

function readSession(): string | null {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
}

// 会话仅持有派生值，发布包中只有它的摘要。每次加载都重新校验，不能靠一个布尔标记开启。
async function valid(token: string): Promise<boolean> {
  return /^[a-f0-9]{64}$/.test(token) && hex(await crypto.subtle.digest("SHA-256", encode(token))) === VERIFIER;
}

export async function restoreDeveloperMode(): Promise<void> {
  verified = null;
  const token = readSession();
  if (token && await valid(token).catch(() => false)) verified = token;
}

export function developerModeEnabled(): boolean {
  return verified !== null && verified === readSession();
}

export async function enableDeveloperMode(password: string, stillOpen: () => boolean): Promise<boolean> {
  if (!password) return false;
  const key = await crypto.subtle.importKey("raw", encode(password), "PBKDF2", false, ["deriveBits"]);
  const token = hex(await crypto.subtle.deriveBits({
    name: "PBKDF2", salt: encode(SALT), iterations: 600_000, hash: "SHA-256",
  }, key, 256));
  // 验证期间允许取消，关闭弹窗后迟到的结果一律作废。
  if (!await valid(token) || !stillOpen()) return false;
  sessionStorage.setItem(KEY, token);
  verified = token;
  return true;
}

export function disableDeveloperMode(): void {
  verified = null;
  try { sessionStorage.removeItem(KEY); } catch { /* 禁用存储时保持关闭 */ }
}

export function rangeUrl(enter: boolean, weapon?: string): string {
  const url = new URL(location.href);
  url.searchParams.delete("trial");
  if (enter && weapon) url.searchParams.set("previewWeapon",weapon);
  else url.searchParams.delete("previewWeapon");
  if (enter) url.searchParams.set("range", "1");
  else url.searchParams.delete("range");
  return url.href;
}

// 参数只选择页面。是否有资格进入全解锁远征始终取决于本标签页已验证的状态。
export function trialUrl(enter: boolean): string {
  const url = new URL(location.href);
  url.searchParams.delete("range");
  if (enter) url.searchParams.set("trial","1");
  else url.searchParams.delete("trial");
  return url.href;
}
