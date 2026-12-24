import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** 样式表挪到启动画面之后：先画出启动画面，再等样式。 */
function stylesAfterSplash(): Plugin {
  return {
    name: "styles-after-splash",
    enforce: "post",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const links: string[] = [];
        const rest = html.replace(/[ \t]*<link rel="stylesheet"[^>]*>\n?/g, (tag) => {
          links.push(tag.trim());
          return "";
        });
        return rest.replace("<!--styles-->", links.join("\n    "));
      },
    },
  };
}

function presentAssets(): string[] {
  try {
    return JSON.parse(readFileSync("public/assets/present.json", "utf8"));
  } catch {
    return [];
  }
}

export default defineConfig({
  base: "./",
  publicDir: "public",
  plugins: [stylesAfterSplash()],
  define: { __PRESENT_ASSETS__: JSON.stringify(presentAssets()) },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
    target: "es2022",
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        /** Pixi 默认把 WebGL 渲染器拆成多层动态分块，启动要多跑几个来回；合成一块，WebGPU 与 Canvas 渲染器仍按需加载。 */
        manualChunks(id) {
          if (id.includes("/node_modules/pixi.js/") && !/\/(gpu|canvas)\/|WebGPU|CanvasRenderer/.test(id)) return "pixi";
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
