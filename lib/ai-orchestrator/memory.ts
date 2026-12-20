/**
 * Central orchestrator memory. Personal records stay owner-scoped.
 * Optional persistence uses a temp JSON file only.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { orchestratorFail, orchestratorOk, type OrchestratorResult } from "./result";

export interface MemoryRecord {
  ownerId: string;
  key: string;
  value: unknown;
  classification: "personal" | "shared";
  taskId?: string;
  toIds?: string[];
  updatedAt: string;
}

const personal = new Map<string, MemoryRecord>();
const shared: MemoryRecord[] = [];
let persistPath: string | null = null;

const SENSITIVE_KEY = /secret|password|token|authorization|cookie|card|iban|cvv/i;

function maskValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(maskValue);
  if (!value || typeof value !== "object") return value;
  const clean: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    clean[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : maskValue(item);
  }
  return clean;
}

function personalKey(ownerId: string, key: string): string {
  return `${ownerId}::${key}`;
}

function assertTempFile(filePath: string): string {
  const resolved = path.resolve(filePath);
  const tmp = fs.realpathSync(os.tmpdir());
  if (path.basename(resolved) === "buzzard.db") throw new Error("DURABLE_PATH_BLOCKED");
  if (!(resolved === tmp || resolved.startsWith(tmp + path.sep))) throw new Error("TEMP_DIRECTORY_REQUIRED");
  if (resolved.includes(`${path.sep}buzzard-parallel-c293${path.sep}`)) throw new Error("WORKTREE_PATH_FORBIDDEN");
  return resolved;
}

function persist(): void {
  if (!persistPath) return;
  fs.mkdirSync(path.dirname(persistPath), { recursive: true });
  fs.writeFileSync(
    persistPath,
    JSON.stringify({ personal: [...personal.values()], shared }, null, 2)
  );
}

function load(): void {
  if (!persistPath || !fs.existsSync(persistPath)) return;
  try {
    const parsed = JSON.parse(fs.readFileSync(persistPath, "utf8")) as {
      personal?: MemoryRecord[];
      shared?: MemoryRecord[];
    };
    personal.clear();
    shared.length = 0;
    for (const row of parsed.personal || []) personal.set(personalKey(row.ownerId, row.key), row);
    for (const row of parsed.shared || []) shared.push(row);
  } catch {
    personal.clear();
    shared.length = 0;
  }
}

export function bindMemoryFile(filePath: string): OrchestratorResult<{ path: string }> {
  try {
    persistPath = assertTempFile(filePath);
    load();
    return orchestratorOk({ path: persistPath });
  } catch (error) {
    return orchestratorFail("DURABLE_PATH_BLOCKED", error instanceof Error ? error.message : "DURABLE_PATH_BLOCKED");
  }
}

export function putMemory(input: {
  ownerId: string;
  key: string;
  value: unknown;
  taskId?: string;
}): OrchestratorResult<MemoryRecord> {
  const ownerId = String(input.ownerId || "").trim();
  const key = String(input.key || "").trim();
  if (!ownerId || !key) return orchestratorFail("MEMORY_KEY_REQUIRED", "ownerId and key are required");
  const record: MemoryRecord = {
    ownerId,
    key,
    value: maskValue(input.value),
    classification: "personal",
    taskId: input.taskId,
    updatedAt: new Date().toISOString(),
  };
  personal.set(personalKey(ownerId, key), record);
  persist();
  return orchestratorOk(record, "MEMORY_STORED");
}

export function getMemory(ownerId: string, requesterId: string, key?: string): OrchestratorResult<MemoryRecord[]> {
  if (!ownerId || !requesterId) return orchestratorFail("MEMORY_IDENTITY_REQUIRED", "ownerId and requesterId are required");
  if (ownerId !== requesterId) return orchestratorFail("PERSONAL_MEMORY_DENIED", "personal memory is owner-scoped");
  const rows = [...personal.values()].filter((row) => row.ownerId === ownerId && (!key || row.key === key));
  return orchestratorOk(rows);
}

export function shareMemory(input: {
  fromId: string;
  toIds: string[];
  key: string;
  value: unknown;
  taskId: string;
}): OrchestratorResult<MemoryRecord> {
  if (!input.fromId || !input.key || !input.taskId) {
    return orchestratorFail("TASK_ID_REQUIRED", "fromId, key, and taskId are required");
  }
  const toIds = (input.toIds || []).filter(Boolean);
  if (!toIds.length) return orchestratorFail("SHARE_DENIED", "at least one recipient is required");
  const record: MemoryRecord = {
    ownerId: input.fromId,
    key: input.key,
    value: maskValue(input.value),
    classification: "shared",
    taskId: input.taskId,
    toIds,
    updatedAt: new Date().toISOString(),
  };
  const index = shared.findIndex((row) => row.ownerId === input.fromId && row.taskId === input.taskId && row.key === input.key);
  if (index >= 0) shared[index] = record;
  else shared.push(record);
  persist();
  return orchestratorOk(record, "MEMORY_SHARED");
}

export function readSharedMemory(requesterId: string): OrchestratorResult<MemoryRecord[]> {
  if (!requesterId) return orchestratorFail("MEMORY_IDENTITY_REQUIRED", "requesterId is required");
  return orchestratorOk(shared.filter((row) => row.ownerId === requesterId || (row.toIds || []).includes(requesterId)));
}

export function memoryHealth(): OrchestratorResult<{ records: number; shared: number; durable: boolean; mainCatalogOpened: false }> {
  return orchestratorOk({
    records: personal.size,
    shared: shared.length,
    durable: Boolean(persistPath),
    mainCatalogOpened: false,
  });
}

export function clearMemory(): void {
  personal.clear();
  shared.length = 0;
  persistPath = null;
}
