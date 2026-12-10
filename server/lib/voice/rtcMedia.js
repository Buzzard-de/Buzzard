/**
 * Voice readiness only. This module does not open a socket or place a call.
 */
function internetCallStatus() {
  const missingAccounts = ["TURN_REACHABLE_ADDRESS", "TURN_LONG_TERM_CREDENTIAL", "PHONE_CARRIER_ACCOUNT"].filter(
    (name) => !process.env[name]
  );
  return { internet: false, live: false, missingAccounts };
}

module.exports = { internetCallStatus };
