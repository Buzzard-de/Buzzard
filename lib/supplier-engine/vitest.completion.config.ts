import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "lib/supplier-engine/supplierEngine.completion.test.ts",
      "lib/supplier-engine/supplierEngine.final.test.ts",
      "lib/supplier-engine/supplierEngine.stockIntegrity.test.ts",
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
