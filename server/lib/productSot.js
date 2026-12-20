/**
 * Local Product SoT status for the Pusat worktree.
 * Exclusive SoT stays inactive unless both explicit flags are set.
 * This module does not open or write the main Buzzard catalog database.
 */
const { MODE, label } = require("./integrationMode");

const TARGET = "D";
const TARGET_TABLE = "pim_core_products";
const TARGET_MODULE = "productCore";

function isExclusiveWriteEnabled() {
  return process.env.BUZZARD_PRODUCT_SOT_EXCLUSIVE === "1";
}

function isSotActive() {
  return process.env.BUZZARD_PRODUCT_SOT_ACTIVE === "1" && isExclusiveWriteEnabled();
}

function getStatus() {
  const active = isSotActive();
  return {
    target: TARGET,
    targetTable: TARGET_TABLE,
    targetModule: TARGET_MODULE,
    selected: true,
    exclusiveWrite: isExclusiveWriteEnabled(),
    active,
    status: active ? "ACTIVE" : "SELECTED_AS_TARGET / NOT_YET_ACTIVE",
    migration: "NOT_STARTED",
    identityUnified: false,
    mode: active ? MODE.LIVE : MODE.DRY_RUN,
    ...label(active ? MODE.LIVE : MODE.DRY_RUN),
  };
}

module.exports = {
  TARGET,
  TARGET_TABLE,
  TARGET_MODULE,
  isExclusiveWriteEnabled,
  isSotActive,
  getStatus,
};
