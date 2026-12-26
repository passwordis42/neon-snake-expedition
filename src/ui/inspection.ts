import type { Game } from "../engine/Game";
import "../styles/inspection.css";

const hot = "[data-inspect-w],[data-inspect-c],[data-inspect-seg],[data-inspect-offer],[data-inspect-pause]";
const hit = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLElement>(hot) : null;

/** 悬停详情紧靠当前物品，在滚动窗口的外层绘制，鼠标可以直接移到下一件。 */
export function positionHint(layer: HTMLElement, anchor: HTMLElement) {
  const outer=layer.getBoundingClientRect();
  const source=anchor.getBoundingClientRect();
  const card=layer.querySelector<HTMLElement>(".inspect-card");
  if (!card) return;
  const {width,height}=card.getBoundingClientRect();
  const gap=12, pad=8, right=source.right-outer.left+gap, left=source.left-outer.left-width-gap;
  const x=right+width+pad<=outer.width ? right : left>=pad ? left : (outer.width-width)/2;
  const y=left<pad && right+width+pad>outer.width
    ? (source.top-outer.top>height+gap ? source.top-outer.top-height-gap : source.bottom-outer.top+gap)
    : source.top-outer.top+(source.height-height)/2;
  const frame=layer.querySelector<HTMLElement>(".inspect-layer")!;
  frame.style.left=Math.round(Math.max(pad, Math.min(x,outer.width-width-pad)))+"px";
  frame.style.top=Math.round(Math.max(pad, Math.min(y,outer.height-height-pad)))+"px";
}

export function bindInspection(g: Game) {
  let anchor:HTMLElement|null=null;
  const dismiss=()=>{
    if (anchor && !g.inspectPinned) g.hideInspect();
    anchor=null;
  };
  const enter=(el:HTMLElement)=>{
    if (g.inspectPinned || el===anchor) return;
    dismiss();
    anchor=el;
    const {inspectW,inspectC,inspectSeg,inspectOffer,inspectPause}=el.dataset;
    if (inspectW!==undefined) g.showInspect("weapon",inspectW,true,el);
    else if (inspectC!==undefined) g.showInspect("chip",inspectC,true,el);
    else if (inspectOffer!==undefined) g.showInspect("offer",inspectOffer,true,el);
    else if (inspectPause!==undefined) g.showInspect("pause",inspectPause,true,el);
    else g.showInspect("seg",inspectSeg!,true,el);
  };
  // 关闭弹窗后浏览器会向原地的指针补发 pointerover。等鼠标真的移动再展示悬浮详情。
  document.addEventListener("pointermove",e=>{
    if (e.pointerType!=="mouse" || g.inspectPinned) return;
    const el=hit(e.target);
    if (el) enter(el);
  });
  document.addEventListener("pointerout",e=>{
    if (anchor && anchor===hit(e.target) && anchor!==hit(e.relatedTarget)) dismiss();
  });
  document.addEventListener("focusin",e=>{
    const el=hit(e.target);
    if (el && el.matches(":focus-visible")) enter(el);
  });
  document.addEventListener("focusout",e=>{
    if (anchor && anchor===hit(e.target) && anchor!==hit(e.relatedTarget)) dismiss();
  });
  document.addEventListener("scroll",dismiss,true);
  window.addEventListener("resize",dismiss);
  window.addEventListener("blur",dismiss);
  const layer=document.getElementById("inspectLayer")!;
  // 触屏 pointerup 刚打开弹窗时，合成 click 可能已重定向到弹窗下的按钮。
  // 只有在弹窗内开始的新手势，或键盘产生的激活，才可执行确认。
  layer.addEventListener("pointerdown",()=>{g.suppressOverlayClick=false;});
  layer.addEventListener("click",e=>{
    if (!g.suppressOverlayClick || e.detail===0) return;
    g.suppressOverlayClick=false;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
  layer.addEventListener("click",e=>{
    if (e.target===layer && g.inspectPinned) g.hideInspect(true);
  });
  // 固定详情打开后，Tab 只在详情的操作与关闭键中移动。
  layer.addEventListener("keydown",e=>{
    if (!g.inspectPinned || e.code!=="Tab") return;
    const controls=Array.from(layer.querySelectorAll<HTMLElement>("button:not(:disabled)"));
    if (!controls.length) return;
    const index=controls.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    controls[(index+(e.shiftKey?-1:1)+controls.length)%controls.length].focus();
  });
}
