import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "server/__tests__/**/*.test.mjs",
      "lib/contact/inquiryHref.test.ts",
      "lib/products/pimPage.test.ts",
      "lib/account/orderLookup.test.ts",
      "lib/cart/salesLockCart.test.ts",
    ],
    exclude: [
      "server/__tests__/part24ProductionReleaseReadiness.test.mjs",
      "server/__tests__/part27OperationalFinalization.test.mjs",
      "server/__tests__/part28FinalGoLiveReadiness.test.mjs",
      "server/__tests__/part29FinalPreLaunchAudit.test.mjs",
      "server/__tests__/part30FinalOperationalReadiness.test.mjs",
      "server/__tests__/part31FinalLaunchGovernance.test.mjs",
      "server/__tests__/part32FinalControlRecovery.test.mjs",
      "server/__tests__/part33FinalPreLaunchControl.test.mjs",
      "server/__tests__/part34FinalLaunchControl.test.mjs",
      "server/__tests__/part35FinalProductionGovernance.test.mjs",
    ],
    fileParallelism: false,
    globals: false,
    testTimeout: 15000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
