"use strict";

const path = require("path");
const { isSalesEnabled } = require("../salesMode");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { productionWrite } = require("../workforce/catalogWriter");
const { CONTRACT } = require("../workforce/contract");
const { census } = require("../taxonomy/sourceCensus");
const { snapshot: shippingSnapshot } = require("../logistics/shippingConnectorRegistry");

function lockIntegrity() {
  const sales = evaluateSalesGate();
  const catalog = productionWrite();
  const salesEnabled = isSalesEnabled();
  const taxonomy = census({ root: path.join(__dirname, "..", "..", "..") });
  const counts = Object.fromEntries(taxonomy.sources.map((source) => [source.id, source.declared]));
  const shipping = shippingSnapshot();
  const taxonomySeparate = counts["shop-l1"] === 53 && counts["master-48-de"] === 48 && counts["master-50"] === 50 && taxonomy.collapsedToOneCount === false;
  const priceWriteArmed = process.env.BUZZARD_PRICE_WRITE_ARMED === "1";
  return {
    ok: sales.locked === true && salesEnabled === false && catalog.catalogWrite === false && CONTRACT.catalogWriteArmed === false && taxonomySeparate && shipping.anyLive === false && priceWriteArmed === false,
    salesEnabled,
    salesGate: sales.status,
    paymentLive: sales.conditions.PAYMENT_LIVE === true,
    catalogWrite: catalog.catalogWrite,
    catalogCode: catalog.code,
    catalogWriteArmed: CONTRACT.catalogWriteArmed,
    commercialExecution: CONTRACT.commercialExecution,
    taxonomyCode: taxonomy.code,
    taxonomyCounts: counts,
    taxonomyCollapsed: taxonomy.collapsedToOneCount,
    shippingLive: shipping.anyLive,
    shippingLiveShipment: shipping.liveShipment,
    priceWriteArmed,
    databaseWrite: false,
    orderSent: false,
  };
}

module.exports = { lockIntegrity };
