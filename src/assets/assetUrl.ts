export function assetBase(): string {
  const base = import.meta.env.BASE_URL || "./";
  const normalized = base.endsWith("/") ? base : `${base}/`;
  return `${normalized}assets/`;
}

export function assetUrl(rel: string): string {
  return assetBase() + rel.replace(/^\.?\//, "");
}
