import { tailCanvas, tailModel } from "../assets/tailModel";
import type { TailId } from "../gameplay/tail";

const icons = new Map<TailId,string>();

/** 用战场原图生成卡片，只在首次显示时编码一次。沿用 SVG 容器和方形卡片的摆放角度。 */
export function tailIcon(id:TailId):string {
  const icon=icons.get(id);
  if (icon) return icon;
  const { icon:pose }=tailModel(id);
  const image=tailCanvas(id).toDataURL("image/webp",.94);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" data-tail-icon="${id}"><image width="100" height="100" transform="${pose}" href="${image}"/></svg>`;
  icons.set(id,svg);
  return svg;
}
