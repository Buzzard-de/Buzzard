import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "lib/product-engine/productEngine.completion.test.ts",
      "lib/product-engine/productEngine.finalWave.test.ts",
      "lib/order-engine/orderEngine.completion.test.ts",
      "lib/order-engine/orderEngine.finalWave.test.ts",
      "lib/inventory-engine/inventoryEngine.completion.test.ts",
      "lib/inventory-engine/inventoryEngine.finalWave.test.ts",
      "lib/pricing-engine/pricingEngine.completion.test.ts",
      "lib/pricing-engine/pricingEngine.final.test.ts",
      "lib/supplier-engine/supplierEngine.completion.test.ts",
      "lib/supplier-engine/supplierEngine.final.test.ts",
      "lib/marketplace-engine/marketplaceEngine.completion.test.ts",
      "lib/marketplace-engine/sandboxHttp.completion.test.ts",
      "lib/market-engine/marketEngine.completion.test.ts",
      "lib/market-engine/marketEngine.finalWave.test.ts",
      "lib/ai-orchestrator/aiOrchestrator.completion.test.ts",
      "lib/ai-orchestrator/aiOrchestrator.final.test.ts",
      "lib/parallel-integration.completion.test.ts",
      "lib/final-wave.integration.test.ts",
      "server/__tests__/finalWaveIsolatedStore.test.mjs",
      "server/__tests__/finalWavePluginBinding.test.mjs",
    ],
    fileParallelism: false,
    globals: false,
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
