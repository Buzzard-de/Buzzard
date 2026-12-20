import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "lib/ai-orchestrator/**/*.test.ts",
      "lib/ai-workers/**/*.test.ts",
      "lib/order-engine/**/*.test.ts",
      "lib/supplier-engine/supplierEngine.test.ts",
    ],
    fileParallelism: false,
    globals: false,
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
