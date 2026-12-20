import { defineConfig } from "vitest/config";
import path from "path";

const repoRoot = path.resolve(__dirname, "../..");

export default defineConfig({
  root: repoRoot,
  test: {
    environment: "node",
    include: ["lib/market-engine/marketEngine.completion.test.ts"],
    globals: false,
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": repoRoot,
    },
  },
});
