import { SUPPORT_IDS, type SupportId } from "../gameplay/support";
import { assetUrl } from "../assets/assetUrl";

// 同一张俯视图集供机库、编组、跃迁和实战复用。第八格是首领维修平台。
const sheet = assetUrl("support-98.webp");
const ids = [...SUPPORT_IDS, "bay"] as const;
const cell = 142;
const cache = new Map<SupportId | "bay", HTMLCanvasElement>();

export function unitIcon(id: SupportId, size = 20) {
  const index = ids.indexOf(id);
  return `<span class="ico" aria-hidden="true" style="display:inline-block;width:${size}px;height:${size}px;background:url('${sheet}') ${index%4*100/3}% ${Math.floor(index/4)*100}%/400% 200%"></span>`;
}

export function supportArt(id: SupportId | "bay") {
  let canvas = cache.get(id);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = cell;
    cache.set(id,canvas);
  }
  return canvas;
}

export async function loadSupportArt() {
  const img = new Image();
  img.src = sheet;
  try {
    await img.decode();
    ids.forEach((id,i) => {
      supportArt(id).getContext("2d")!.drawImage(img,(i%4)*cell,Math.floor(i/4)*cell,cell,cell,0,0,cell,cell);
    });
  } catch {
    // 贴图丢失不应阻止启动。
    ids.forEach(id => {
      const p = supportArt(id).getContext("2d")!;
      p.fillStyle = "#65ffda";
      p.font = "bold 78px sans-serif";
      p.fillText(id[0].toUpperCase(),40,98);
    });
  }
}
