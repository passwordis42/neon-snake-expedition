/**
 * 把一段 HTML 字符串同步到元素上。标签结构没变时只改有差异的文字和属性，
 * 节点保留，动画、悬停和按下状态不会被打断；结构变了才整段重建。
 */
const TOKEN = /<[^>"]*(?:"[^"]*"[^>"]*)*>|[^<]+/g;
const ATTR = /([\w:-]+)="([^"]*)"/g;

interface Mounted {
  html: string;
  tokens: string[];
  nodes: (Node | null)[];
}

const mounted = new WeakMap<Element, Mounted>();

const nameOf = (tag: string) => /^<\/?([\w-]+)/.exec(tag)?.[1] || "";

export function sameShape(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    const tag = a[i][0] === "<";
    if (tag !== (b[i][0] === "<")) return false;
    // 转义字符交给浏览器解析
    if (b[i].includes("&")) return false;
    if (tag && (nameOf(a[i]) !== nameOf(b[i]) || a[i][1] === "/" || b[i][1] === "/")) return false;
  }
  return true;
}

export function tokenize(html: string): string[] {
  return html.match(TOKEN) || [];
}

/** 让每个开始标签和文字片段对应到真实节点；对不上时返回 null，之后一律整段重建。 */
function link(host: Element, tokens: readonly string[]): (Node | null)[] | null {
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const out: (Node | null)[] = [];
  for (const t of tokens) {
    if (t.startsWith("</")) {
      out.push(null);
      continue;
    }
    const node = walker.nextNode();
    if (!node) return null;
    const ok = t[0] === "<" ? node.nodeName.toLowerCase() === nameOf(t).toLowerCase() : node.nodeType === Node.TEXT_NODE;
    if (!ok) return null;
    out.push(node);
  }
  return walker.nextNode() ? null : out;
}

function attrsOf(tag: string): Map<string, string> {
  return new Map([...tag.matchAll(ATTR)].map((m) => [m[1], m[2]]));
}

function patchTag(el: Element, prev: string, next: string): void {
  const a = attrsOf(prev);
  const b = attrsOf(next);
  for (const [k, v] of b) if (a.get(k) !== v) el.setAttribute(k, v);
  for (const k of a.keys()) if (!b.has(k)) el.removeAttribute(k);
}

/** 返回 true 表示整段重建过。host 里外挂的节点要在 beforeRebuild 里先移走。 */
export function patchHtml(host: Element, html: string, beforeRebuild?: () => void): boolean {
  const old = mounted.get(host);
  if (old?.html === html) return false;
  const tokens = tokenize(html);
  if (old?.nodes.length && sameShape(old.tokens, tokens)) {
    for (let i = 0; i < tokens.length; i++) {
      if (old.tokens[i] === tokens[i]) continue;
      const node = old.nodes[i]!;
      if (tokens[i][0] === "<") patchTag(node as Element, old.tokens[i], tokens[i]);
      else (node as Text).data = tokens[i];
    }
    old.html = html;
    old.tokens = tokens;
    return false;
  }
  beforeRebuild?.();
  host.innerHTML = html;
  mounted.set(host, { html, tokens, nodes: link(host, tokens) || [] });
  return true;
}
