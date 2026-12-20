/**
 * Category expert memories bound to the 48-node master tree (preserved).
 */
const fs = require("fs");
const path = require("path");
const { createMemoryStore } = require("./memory");
const { MEMBERS } = require("./council");

function loadMasterTree() {
  const file = path.join(__dirname, "..", "..", "..", "data", "taxonomy", "buzzard_master_48_main_categories_de.json");
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  return json.categories || [];
}

function loadHubExtensions() {
  const file = path.join(__dirname, "..", "..", "..", "data", "taxonomy", "shop_hub_l1_extensions.json");
  return JSON.parse(fs.readFileSync(file, "utf8")).hubs || [];
}

function createCategoryExperts({ dbPath, sharedDbPath, memory, testMode = false } = {}) {
  const tree = loadMasterTree();
  const hubs = loadHubExtensions();
  const store = memory || createMemoryStore(dbPath ? { dbPath, sharedDbPath } : testMode ? { testMode: true } : {});
  const experts = MEMBERS.filter((m) => m.role === "category_expert");

  function expertForCode(code) {
    return experts.find((e) => e.categoryCode === code) || null;
  }

  function remember({ expertId, key, value, taskId }) {
    const expert = MEMBERS.find((m) => m.id === expertId && m.role === "category_expert");
    if (!expert) return { ok: false, code: "UNKNOWN_EXPERT" };
    if (!taskId) return { ok: false, code: "TASK_ID_REQUIRED" };
    try {
      const entry = store.putPersonal(expertId, { key, taskId, value });
      if (!entry || entry.userId !== expertId || entry.taskId !== taskId) {
        return { ok: false, code: "MEMORY_WRITE_FAILED" };
      }
      return { ok: true, entry };
    } catch (error) {
      return { ok: false, code: error && error.code ? error.code : "MEMORY_WRITE_FAILED" };
    }
  }

  function read({ expertId, requesterId }) {
    return store.getPersonal(expertId, requesterId);
  }

  function readShared(requesterId) {
    const expert = MEMBERS.find((m) => m.id === requesterId && m.role === "category_expert");
    if (!expert) return { ok: false, code: "PERSONAL_MEMORY_DENIED", records: [] };
    return { ok: true, records: store.readShared(requesterId) };
  }

  return {
    treeCount: tree.length,
    treePreserved: tree.length === 48,
    hubs,
    hubCount: hubs.length,
    experts,
    expertForCode,
    remember,
    read,
    readShared,
    memory: store,
    dbPath: store.dbPath || null,
    sharedDbPath: store.sharedDbPath || null,
    durable: store.durable === true,
    codes: tree.map((c) => c.code),
    close: () => store.close(),
  };
}

module.exports = { createCategoryExperts, loadMasterTree };
