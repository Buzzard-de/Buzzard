/**
 * Stock purchase stays a dry run. Approval does not buy inventory.
 */
function requestStockBuy({ humanApproved = false } = {}) {
  if (!humanApproved) {
    return { code: "HUMAN_GATE_REQUIRED", result: { purchased: false, purchaseGate: { ok: false, purchased: false } } };
  }
  return {
    code: "APPROVED_DRY_RUN",
    result: { purchased: false, purchaseGate: { ok: false, purchased: false } },
  };
}

function readSaleableStock(product = {}) {
  const onHand = Number(product.stock);
  const quantity = Number.isFinite(onHand) ? Math.max(0, onHand) : 0;
  return {
    sku: product.sku || null,
    onHand: quantity,
    reserved: 0,
    saleable: quantity,
    written: false,
    purchased: false,
  };
}

function suggestReorder(product = {}) {
  const onHand = Number(product.onHand ?? product.stock);
  const reorderPoint = Number(product.reorderPoint);
  if (!Number.isInteger(onHand) || !Number.isInteger(reorderPoint) || onHand < 0 || reorderPoint < 0) {
    return { ok: false, code: "STOCK_INPUT_REQUIRED", suggestedUnits: 0, purchased: false, written: false };
  }
  return {
    ok: true,
    code: "STOCK_SUGGESTION_READY",
    suggestedUnits: onHand < reorderPoint ? reorderPoint - onHand : 0,
    purchased: false,
    written: false,
  };
}

module.exports = { requestStockBuy, readSaleableStock, suggestReorder };
