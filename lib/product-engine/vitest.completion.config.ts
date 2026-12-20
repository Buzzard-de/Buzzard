import { defineConfig } from "vitest/config";
import path from "path";

/** Local runner for the completion suite. Root vitest.config.ts only includes server tests. */
export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/product-engine/productEngine.completion.test.ts"],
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
