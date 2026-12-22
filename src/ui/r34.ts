import { R34_ICONS, type R34IconId } from "./r34-icons";

export type { R34IconId };

export function r34Icon(id: R34IconId, size = 18): string {
  const svg = R34_ICONS[id];
  return svg
    .replace("<svg ", `<svg class="ico" aria-hidden="true" `)
    .replace(/width="24"/, `width="${size}"`)
    .replace(/height="24"/, `height="${size}"`);
}
