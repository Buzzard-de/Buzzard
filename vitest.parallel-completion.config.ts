import { defineConfig } from "vitest/config";
import path from "path";

/** Coordinator runner for the parallel dry-run completion suites. */
export default defineConfig({
  test: {
    environment: "node",
    include: [
      "lib/product-engine/productEngine.completion.test.ts",
      "lib/order-engine/orderEngine.completion.test.ts",
      "lib/inventory-engine/inventoryEngine.completion.test.ts",
      "lib/pricing-engine/pricingEngine.completion.test.ts",
      "lib/supplier-engine/supplierEngine.completion.test.ts",
      "lib/marketplace-engine/marketplaceEngine.completion.test.ts",
      "lib/market-engine/marketEngine.completion.test.ts",
      "lib/ai-orchestrator/aiOrchestrator.completion.test.ts",
      "lib/parallel-integration.completion.test.ts",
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
