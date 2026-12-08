"use strict";

const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("./catalogWriter");

function readStore(storePath) {
  if (!fs.existsSync(storePath)) return {};
  return JSON.parse(fs.readFileSync(storePath, "utf8"));
}

function createPipeline({ departments, security, approval, storePath = null } = {}) {
  function save(dossier) {
    if (!storePath) return { ok: true, stored: false };
    const gate = assertTestPath(storePath);
    if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
    const all = readStore(gate.path);
    all[dossier.id] = dossier;
    fs.mkdirSync(path.dirname(gate.path), { recursive: true });
    fs.writeFileSync(gate.path, `${JSON.stringify(all, null, 2)}\n`);
    return { ok: true, stored: true, path: gate.path };
  }

  function build(caller, input = {}) {
    const auth = security.authorize(caller, "task.execute");
    if (!auth.ok) return { ...auth, catalogWrite: false, commercialStarted: false };
    const sourceText = String(input.sourceText || "");
    const screen = security.screen(sourceText, caller);
    const intent = security.intent(sourceText);
    if (!screen.safe || !intent.ok) {
      return {
        ok: false,
        code: screen.code || intent.code,
        steps: [],
        catalogWrite: false,
        commercialStarted: false,
      };
    }
    if (storePath && input.dossierId && fs.existsSync(storePath)) {
      const existing = readStore(storePath)[input.dossierId];
      if (existing?.complete === true) {
        return { ok: true, duplicate: true, dossier: existing, catalogWrite: false, commercialStarted: false };
      }
    }

    const steps = [];
    function take(department, payload) {
      const result = departments.handle(department, { payload });
      steps.push({
        department,
        code: result.code,
        performed: result.performed === true,
        commercialStarted: result.commercialStarted === true,
      });
      return result;
    }

    const category = take("category", {
      categoryId: input.categoryId,
      sourceText,
      active: input.active !== false,
    });
    if (category.performed !== true) {
      return { ok: false, code: category.code, steps, catalogWrite: false, commercialStarted: false };
    }
    const product = take("product", {
      sku: input.sku,
      title: category.proposal.label,
      categoryId: input.categoryId,
    });
    if (product.performed !== true) {
      return { ok: false, code: product.code, steps, catalogWrite: false, commercialStarted: false };
    }
    const seo = take("seo", { title: category.proposal.label });
    const price = take("price", {
      currency: input.currency,
      cost: input.cost,
      marginPercent: input.marginPercent,
    });
    const stock = take("stock", { onHand: input.onHand, reorderPoint: input.reorderPoint });
    const customs = take("customs", { description: sourceText });
    const complete = [seo, price, stock, customs].every((result) => result.performed === true);
    const submitted = approval.submit({
      categoryId: input.categoryId,
      locale: input.locale || "de",
      previousText: "",
      nextText: category.proposal.label,
      sourceText,
      quality: { status: "HUMAN_APPROVAL_REQUIRED" },
      origin: "PIPELINE",
    });
    const dossier = {
      id: input.dossierId,
      complete,
      catalogWrite: false,
      commercialStarted: false,
      purchaseStarted: false,
      approvalId: submitted.item.id,
      steps,
      proposals: {
        category: category.proposal,
        product: product.proposal,
        seo: seo.proposal,
        price: price.proposal,
        stock: stock.proposal,
        customs: customs.proposal,
      },
    };
    const stored = save(dossier);
    if (!stored.ok) return { ...stored, steps, commercialStarted: false };
    return { ok: complete, duplicate: false, dossier, steps, catalogWrite: false, commercialStarted: false };
  }

  return { build };
}

module.exports = { createPipeline, readStore };
