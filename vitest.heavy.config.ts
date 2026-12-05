import { defineConfig } from "vitest/config";
import path from "path";

/** Heavy model files only. One worker, after the unit pool has exited. */
export default defineConfig({
  test: {
    environment: "node",
    include: [
      "server/__tests__/antaliaCommands.test.mjs",
      "server/__tests__/commandCatalog.test.mjs",
      "server/__tests__/councilCompletion.test.mjs",
      "server/__tests__/councilFloor.test.mjs",
      "server/__tests__/councilLive.test.mjs",
      "server/__tests__/councilSystem.test.mjs",
      "server/__tests__/personalVoice.test.mjs",
      "server/__tests__/realLocalModel.test.mjs",
    ],
    fileParallelism: false,
    maxWorkers: 1,
    globals: false,
    testTimeout: 15000,
    env: {
      BUZZARD_SALES_GATE_BYPASS: "1",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
