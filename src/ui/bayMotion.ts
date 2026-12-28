/** 操作立即生效，过渡只使用合成层属性，不逐帧改布局。 */
export function bayMotion() {
  return !document.documentElement.classList.contains("reduce-motion") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const animations = new WeakMap<Element, Animation>();
export function playBayMotion(el: HTMLElement, frames: Keyframe[], duration: number, easing = "cubic-bezier(.2,.82,.22,1)") {
  animations.get(el)?.cancel();
  if (!bayMotion() || !el.animate) return;
  const a = el.animate(frames, { duration, easing });
  animations.set(el, a);
  return a;
}

/** 只处理机库与详情之间的进退。购买、调整音量和切换研发分页都不重播转场。 */
export function bayPage(overlay: HTMLElement) {
  const page = overlay.firstElementChild;
  if (overlay.classList.contains("menu-hangar") && page instanceof HTMLElement &&
      page.matches(".lab-panel,.settings-panel,.heat-modal,.daily-panel,.ach-panel,.reset-panel,.codex-panel")) return page;
}

export function enterBayPage(overlay: HTMLElement, menu: HTMLElement) {
  const page = bayPage(overlay);
  if (!page) return;
  const art = menu.querySelector<HTMLImageElement>(".menu-hero");
  if (art) overlay.style.setProperty("--bay-art", `url("${art.src}")`);
  overlay.style.setProperty("--bay-color", menu.style.getPropertyValue("--iris"));
  playBayMotion(page, [
    { transform:"translateY(26px)", opacity:0 },
    { transform:"none", opacity:1 },
  ], 260);
}
