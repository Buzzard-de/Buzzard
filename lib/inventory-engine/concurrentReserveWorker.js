/**
 * Child-process worker for concurrent reservation tests.
 * Opens the isolated G03 store and attempts one reservation.
 */
const inventory = module.require("./persistentInventory");

function readInput() {
  const raw = process.argv[2];
  if (!raw) {
    throw new Error("WORKER_INPUT_REQUIRED");
  }
  return JSON.parse(raw);
}

try {
  const input = readInput();
  if (input.dbPath) {
    inventory.openInventoryStore(input.dbPath);
  }
  const result = inventory.reserveStock({
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    quantity: input.quantity,
    orderId: input.orderId,
  });
  process.stdout.write(JSON.stringify(result));
  inventory.closePersistentStore();
} catch (error) {
  process.stdout.write(
    JSON.stringify({
      ok: false,
      live: false,
      dryRun: true,
      stockBuy: "BLOCKED",
      purchased: false,
      code: error.code || "WORKER_FAILED",
      error: error.message,
    })
  );
  process.exitCode = 1;
}
