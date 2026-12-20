/**
 * Amazon Logistics dry-run adapter. Local quotes, tracking, and refused labels.
 * Missing credentials = EXTERNAL_ACCESS_REQUIRED. No carrier HTTP.
 */

const { envelope } = require("../commerce/providers/contractEnvelope");
const carrierOperations = require("./carrierOperations");

const CARRIER_ID = "amazon";

function operationalStatus() {
  const listed = carrierOperations.listSupportedCarriers().carriers.find((row) => row.id === CARRIER_ID);
  return envelope({
    ok: true,
    carrierId: CARRIER_ID,
    name: "Amazon Logistics",
    credentialsPresent: listed ? listed.credentialsPresent : false,
    missingEnv: listed ? listed.missingEnv : ["AMAZON_LOGISTICS_API_KEY"],
    externalAccessRequired: listed ? listed.externalAccessRequired : true,
    liveVerified: false,
    labelPurchased: false,
    code: listed && listed.credentialsPresent ? "LIVE_HTTP_BLOCKED" : "EXTERNAL_ACCESS_REQUIRED",
  });
}

function quote(input = {}) {
  return carrierOperations.quote({ ...input, carrierId: CARRIER_ID });
}

function createShipmentDryRun(input = {}) {
  return carrierOperations.createShipmentDryRun({ ...input, carrierId: CARRIER_ID });
}

function track(input = {}) {
  return carrierOperations.track({ ...input, carrierId: CARRIER_ID });
}

function generateLabel(input = {}) {
  return carrierOperations.generateLabel({ ...input, carrierId: CARRIER_ID });
}

module.exports = {
  CARRIER_ID,
  operationalStatus,
  quote,
  createShipmentDryRun,
  track,
  generateLabel,
};
