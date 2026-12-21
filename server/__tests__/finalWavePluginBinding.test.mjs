import { createRequire } from "module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { runPluginBindingAudit } = require("../lib/finalWave/pluginBindingAudit.js");

describe("wave-3 plugin binding audit", () => {
  it("loads the ten final-wave plugins on the isolated host without starting server.js", async () => {
    const audit = await runPluginBindingAudit();
    expect(audit.live).toBe(false);
    expect(audit.files.missing).toEqual([]);
    expect(audit.files.unloadable).toEqual([]);
    expect(audit.isolated.missing).toEqual([]);
    expect(audit.server.autoLoadsPlugins).toBe(true);
    expect(audit.server.startsValidateDatabaseStartup).toBe(true);
    expect(audit.server.serverJsStarted).toBe(false);
    expect(audit.protectedCatalogRefused).toBe(true);
    expect(audit.productionMount).toBe("NOT LIVE VERIFIED");
    expect(audit.ok).toBe(true);
  });
});
