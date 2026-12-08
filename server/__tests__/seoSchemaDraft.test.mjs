import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { draft, productSchema, livePublish } = require("../lib/buzzardNative/core/specialists/seoEngine.js");
const { review } = require("../lib/workforce/autonomy/qa.js");

describe("product schema draft", () => {
  it("builds a non-chargeable product schema and leaves live publish closed", () => {
    const schema = productSchema({ sku: "OF-1", name: "Ölfilter", description: "Filtre", lang: "de" });
    expect(schema).toMatchObject({
      schemaCheck: "PASS",
      livePublish: false,
      catalogWrite: false,
      chargeable: false,
    });
    expect(schema.jsonLd["@type"]).toBe("Product");
    expect(schema.jsonLd.sku).toBe("OF-1");
    const fromDraft = draft({ titleFacts: ["Ölfilter"], sku: "OF-1" });
    expect(fromDraft.schemaCheck).toBe("PASS");
    expect(fromDraft.schema.sku).toBe("OF-1");
    expect(livePublish().code).toBe("HUMAN_GATE_REQUIRED");
  });

  it("rejects a missing sku and an invented claim", () => {
    expect(productSchema({ name: "Ölfilter" }).schemaCheck).toBe("SCHEMA_INCOMPLETE");
    expect(productSchema({ sku: "OF-1", name: "iso 9001 filter" }).code).toBe("SEO_INVENTED_CLAIM_DENIED");
    const qa = review({
      producerId: "seo_ai",
      reviewerId: "qa_independent",
      result: { tests: [{ name: "unit:schema", passed: true }] },
    });
    expect(qa.status).toBe("PASS");
    expect(review({
      producerId: "seo_ai",
      reviewerId: "seo_ai",
      result: { tests: [{ name: "unit:schema", passed: true }] },
    }).code).toBe("SELF_APPROVAL_FORBIDDEN");
  });
});
