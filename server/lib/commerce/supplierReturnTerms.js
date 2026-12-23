/**
 * Configurable supplier return / warranty terms.
 * Missing written confirmation stays UNKNOWN. Does not accept returns or create supplier credit.
 */
const DEFAULT_TERMS = Object.freeze({
  supplierId: "UNKNOWN",
  returnWindow: "UNKNOWN",
  warranty: "UNKNOWN",
  writtenSupplierConfirmation: false,
  source: "UNKNOWN",
});

let configuredTerms = { ...DEFAULT_TERMS };

function readKnownTerm(value) {
  if (value == null) return "UNKNOWN";
  const text = String(value).trim();
  if (!text || text.toUpperCase() === "UNKNOWN") return "UNKNOWN";
  return text;
}

function getSupplierReturnTerms() {
  return {
    ...configuredTerms,
    consumerWithdrawalDays: 14,
    consumerWarrantyYears: 2,
    customerReturnTrackedSeparately: true,
    supplierCreditTrackedSeparately: true,
    aligned: false,
    legalOpinion: false,
    closed: false,
  };
}

function configureSupplierReturnTerms(input = {}) {
  const written = input.writtenSupplierConfirmation === true;
  configuredTerms = {
    supplierId: readKnownTerm(input.supplierId),
    returnWindow: written ? readKnownTerm(input.returnWindow) : "UNKNOWN",
    warranty: written ? readKnownTerm(input.warranty) : "UNKNOWN",
    writtenSupplierConfirmation: written,
    source: written ? readKnownTerm(input.source) : "UNKNOWN",
  };
  return getSupplierReturnTerms();
}

function resetSupplierReturnTerms() {
  configuredTerms = { ...DEFAULT_TERMS };
  return getSupplierReturnTerms();
}

function acceptCustomerReturn() {
  return {
    accepted: false,
    blocked: true,
    code: "supplier_return_confirmation_missing",
    customerReturnAccepted: false,
    supplierCreditCreated: false,
  };
}

function createSupplierCredit() {
  return {
    created: false,
    blocked: true,
    code: "supplier_credit_blocked",
    supplierCredit: null,
    customerReturnLinked: false,
  };
}

module.exports = {
  getSupplierReturnTerms,
  configureSupplierReturnTerms,
  resetSupplierReturnTerms,
  acceptCustomerReturn,
  createSupplierCredit,
};
