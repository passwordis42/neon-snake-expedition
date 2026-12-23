import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vite.config";

export default mergeConfig(
  base,
  defineConfig({
    test: {
      environment: "node",
      include: ["tests/**/*.test.ts"],
      globals: true,
    },
  })
);
