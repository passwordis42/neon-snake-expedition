import { INK, tailModel, tailPaint } from "../assets/tailModel";
import type { TailId } from "../gameplay/tail";

const icons = new Map<TailId,string>();

/** 与战场共用切面，旋转到最适合在方形卡片里辨认的角度。 */
export function tailIcon(id:TailId):string {
  const icon=icons.get(id);
  if (icon) return icon;
  const {icon:pose,panels}=tailModel(id);
  const paths=panels.map(([fill,d,width]) =>
    `<path fill="${tailPaint(id,fill)}" d="${d}"${width ? ` stroke="${INK}" stroke-width="${width}"` : ""}/>`
  ).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" data-tail-icon="${id}" stroke-linejoin="round"><g transform="${pose}">${paths}</g></svg>`;
  icons.set(id,svg);
  return svg;
}
