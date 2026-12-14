import { describe, expect, it } from "vitest";
import { installReadiness } from "../lib/workforce/translation/installReadiness.js";
import { selectProvider } from "../lib/workforce/translation/providers.js";

describe("local model install readiness", () => {
  it("stays uninstalled and does not qualify Maltese", () => {
    const readiness = installReadiness();
    expect(readiness.downloadApproved).toBe(false);
    expect(readiness.dependenciesApproved).toBe(false);
    expect(readiness.weightsDownloaded).toBe(false);
    expect(readiness.ctranslate2).toBe(false);
    expect(readiness.sentencepiece).toBe(false);
    expect(readiness.opus.envSet).toBe(false);
    expect(readiness.m2m.envSet).toBe(false);
    expect(readiness.m2m.weightsDownloaded).toBe(false);
    expect(readiness.m2m.commercialUse).toBe(true);
    expect(readiness.m2m.absent).toEqual(["eu", "mt"]);
    expect(readiness.m2mCoversBasque).toBe(false);
    expect(readiness.m2mCoversMaltese).toBe(false);
    expect(readiness.opusCoversSlovene).toBe(false);
    expect(readiness.opusTargetCount).toBe(23);
    expect(readiness.m2mTargetCount).toBe(27);
    expect(readiness.code).toBe("MODEL_NOT_INSTALLED");
    expect(readiness.maltese.provider).toBe("NO_QUALIFIED_PROVIDER");
    expect(readiness.maltese.nllbCommercialUse).toBe(false);
    expect(readiness.maltese.approvedLocalModel).toBeNull();
    expect(readiness.humanReviewed).toBe(false);
    expect(selectProvider("eu").provider).toBe("opus-mt");
    expect(selectProvider("sl").provider).toBe("m2m100-418M");
    expect(selectProvider("mt").provider).toBeNull();
  });
});
