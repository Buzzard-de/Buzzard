import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { selectProvider, INSTALL_PLAN, OPUS_TARGETS, M2M_TARGETS } = require("../lib/workforce/translation/providers.js");
const { createLocalModelAdapter } = require("../lib/workforce/translation/localAdapter.js");

describe("local translation readiness", () => {
  it("keeps weights unapproved and does not translate without a model directory", () => {
    expect(INSTALL_PLAN.downloadApproved).toBe(false);
    expect(INSTALL_PLAN.dependenciesApproved).toBe(false);
    expect(INSTALL_PLAN.packagesNotInstalled).toEqual(["ctranslate2", "sentencepiece"]);
    expect(selectProvider("de").code).toBe("SOURCE_LOCALE");
    expect(selectProvider("mt")).toMatchObject({ provider: null, code: "NO_QUALIFIED_PROVIDER" });
    expect(selectProvider("eu").provider).toBe("opus-mt");
    expect(selectProvider("sl").provider).toBe("m2m100-418M");
    expect(OPUS_TARGETS.has("sl")).toBe(false);
    expect(M2M_TARGETS.has("eu")).toBe(false);
    expect(M2M_TARGETS.has("mt")).toBe(false);
    const adapter = createLocalModelAdapter();
    const blocked = adapter.translate({ text: "Ölfilter", sourceLocale: "de", targetLocale: "en" });
    expect(blocked).toMatchObject({ performed: false, code: "MODEL_NOT_INSTALLED", text: null, provider: "opus-mt" });
    const access = adapter.access();
    expect(access.every((row) => row.runtimeAvailable === false)).toBe(true);
    expect(access.find((row) => row.locale === "mt")?.code).toBe("NO_QUALIFIED_PROVIDER");
    expect(access.filter((row) => row.code === "MODEL_NOT_INSTALLED").length).toBeGreaterThan(0);
  });
});
