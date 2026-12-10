/**
 * Webhook admission status. Secrets are not returned and no receipt is stored.
 */
const SCOPES = Object.freeze({
  payment: "BUZZARD_WEBHOOK_SECRET_PAYMENT",
  payout: "BUZZARD_WEBHOOK_SECRET_PAYOUT",
  dispute: "BUZZARD_WEBHOOK_SECRET_DISPUTE",
  marketplace: "BUZZARD_WEBHOOK_SECRET_MARKETPLACE",
  carrier: "BUZZARD_WEBHOOK_SECRET_CARRIER",
});

function describeConfiguration() {
  return Object.entries(SCOPES).map(([scope, variable]) => {
    const raw = process.env[variable];
    const configured = typeof raw === "string" && raw.trim().length >= 32;
    return { scope, variable, configured, accepted: false };
  });
}

module.exports = { describeConfiguration, SCOPES };
