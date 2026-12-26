import { SUPPORT_IDS, type SupportId } from "../gameplay/support";
import { assetUrl } from "../assets/assetUrl";
import { makeSupportModel, type SupportModel } from "../assets/supportModel";
import { canvas } from "../assets/drawUtil";

const cache = new Map<SupportModel | "bay", HTMLCanvasElement>();

export function unitIcon(id: SupportId, size = 20) {
  return `<span class="ico" data-unit-art="${id}" aria-hidden="true" style="display:inline-block;width:${size}px;height:${size}px;background:var(--unit-art-${id}) center/contain no-repeat"></span>`;
}

export function supportArt(id: SupportModel | "bay") {
  let image = cache.get(id);
  if (!image) {
    image = id === "bay" ? canvas(142, 142)[0] : makeSupportModel(id);
    cache.set(id, image);
  }
  return image;
}

export async function loadSupportArt() {
  // 商店、编组、跃迁和战斗共用模型，底栏和详情使用缩略图，避免每帧拼接长字符串。
  const [icon, ctx] = canvas(96, 96);
  ctx.imageSmoothingQuality = "high";
  for (const id of SUPPORT_IDS) {
    ctx.clearRect(0, 0, 96, 96);
    ctx.drawImage(supportArt(id), 0, 0, 96, 96);
    document.documentElement.style.setProperty("--unit-art-" + id, `url("${icon.toDataURL()}")`);
  }
  // 旧图集仅保留第八格的首领维修平台。
  const bay = supportArt("bay").getContext("2d")!;
  const img = new Image();
  img.src = assetUrl("support-98.webp");
  try {
    await img.decode();
    bay.drawImage(img,426,142,142,142,0,0,142,142);
  } catch {
    bay.drawImage(supportArt("dock"), 0, 0, 142, 142);
  }
}
