import { defineConfig } from "vitest/config";
import path from "path";

/** Local runner for the G01 final-wave suite. Root vitest.config.ts stays coordinator-owned. */
export default defineConfig({
  test: {
    environment: "node",
    include: [
      "lib/product-engine/productEngine.completion.test.ts",
      "lib/product-engine/productEngine.finalWave.test.ts",
    ],
    fileParallelism: false,
    globals: false,
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "../.."),
    },
  },
});
