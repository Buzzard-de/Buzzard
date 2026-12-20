export type {
  ChannelAvailabilityEntry,
  ChannelAvailabilityStatus,
  InventoryChannel,
  InventoryEngineAdminRow,
  MarketAvailabilityEntry,
  MarketAvailabilityStatus,
  MissingStockPolicy,
  ReservationResult,
  ReservationStatus,
  StalePolicy,
  StockAuditEntry,
  StockBufferConfig,
  StockBufferType,
  StockEvent,
  StockEventType,
  StockReservation,
  StockStatus,
  StockSyncResult,
  StockSyncType,
  StockUpdateInput,
  StockUpdateResult,
  StockValidationResult,
  SupplierSelectionStockInfo,
  SupplierStockRecord,
} from "./types";

export {
  stockRecordKey,
  getStockRecord,
  upsertStockRecord,
  listStockRecords,
  clearStockRegistry,
  getDefaultStaleAfterMs,
  getDefaultStalePolicy,
  getStalePolicy,
  getMissingStockPolicy,
  getLowStockThreshold,
  getStockBufferConfig,
  getReservationTtlMs,
  getMaxReservationQuantity,
  getSupportedChannels,
  resolveFixtureProductId,
  getFixtureProductMapping,
} from "./registry";

export { applyStockBuffer, describeStockBuffer } from "./buffer";
export {
  validateSupplierQuantity,
  deriveStockStatus,
  isStockStale,
  calculateSaleableQuantity,
  recomputeStockRecord,
  createInitialStockRecord,
} from "./stock";
export { computeMarketAvailability, updateMarketAvailabilityForRecord } from "./market";
export { computeChannelAvailability, updateChannelAvailabilityForRecord } from "./channel";
export {
  createStockReservation,
  releaseReservation,
  consumeReservation,
  cancelReservation,
  getActiveReservations,
  getHoldingReservations,
  getTotalReservedQuantity,
  getReservation,
  listReservations,
  clearAllReservations,
  attachReservedQuantity,
  reconcileConsumedReservations,
  isConsumedReservationReconciled,
} from "./reservation";
export {
  processSupplierStockUpdate,
  processSupplierSyncFailure,
  runInventoryStockSync,
  markOfferDiscontinued,
  pauseOffer,
  resumeOffer,
  getSupplierSelectionStockInfo,
  isPricingRecalculationRequired,
  consumePricingRecalculationFlag,
  clearPricingRecalcQueue,
} from "./sync";
export { emitStockEvent, getStockEvents, clearStockEvents, getLastStockEvent, inferStockEventType } from "./events";
export { recordStockAudit, getStockAuditLog, clearStockAuditLog, createAuditFromUpdate } from "./audit";
export {
  isServerOnlyInventoryField,
  rejectClientInventoryModification,
  validateInventoryRequest,
  sanitizeClientInventoryPatch,
} from "./security";
export { buildInventoryAdminRow, getInventoryAdminOverview } from "./admin";
export {
  FIXTURE_SKU_MAP,
  STOCK_TEST_SCENARIOS,
  buildStockUpdateFixture,
  getAllFixtureProductIds,
  TEST_SUPPLIER_ID,
} from "./test-fixtures";

export type { InventoryEngineResult, InventorySafetyState } from "./contract";
export {
  INVENTORY_LIVE,
  INVENTORY_DRY_RUN,
  STOCK_BUY_STATUS,
  inventoryOk,
  inventoryFail,
  getInventorySafetyState,
  requestStockBuy,
} from "./contract";
export type { StockAvailabilityQuery, StockAvailabilityOffer, StockAvailabilitySnapshot } from "./availability";
export { getStockAvailability, isStockAvailable } from "./availability";
export type {
  ConsistencySeverity,
  InventoryConsistencyIssue,
  InventoryConsistencyReport,
} from "./consistency";
export { checkStockConsistency, repairStockConsistency } from "./consistency";
export type {
  InventoryAlertSeverity,
  InventoryAlert,
  InventoryMonitoringSnapshot,
} from "./monitoring";
export {
  collectInventoryAlerts,
  getInventoryMonitoringSnapshot,
  getInventoryMonitoringOverview,
} from "./monitoring";
export type { LocalStockSyncInput } from "./management";
export {
  syncSupplierStockLocal,
  applyLocalSupplierStockUpdate,
  recordLocalSyncFailure,
  listInventoryRecords,
  getInventoryRecord,
  pauseInventoryOffer,
  resumeInventoryOffer,
  discontinueInventoryOffer,
  reserveStockLocal,
  releaseStockLocal,
  consumeStockLocal,
  cancelStockLocal,
  getInventoryReservation,
  listInventoryReservations,
  getInventoryManagementOverview,
} from "./management";
