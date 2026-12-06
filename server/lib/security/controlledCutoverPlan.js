/**
 * Checklist for a later T-17.3 / T-1.2 cutover.
 * This module does not create a secret, bind a port, spawn a process, or send a signal.
 */
const PROTECTED_PORTS = Object.freeze([3000, 3001]);

const PROCEDURE = Object.freeze([
  "reread_listeners",
  "confirm_sales_and_egress_locks",
  "human_writes_secret_file_outside_repo",
  "select_loopback_port",
  "readonly_database_probe",
  "collect_memory_code_identity",
  "compare_database_identity",
  "compare_key_identity",
  "verify_synthetic_token",
  "keep_old_listener",
  "human_switches_clients",
]);

function closedResult(code) {
  return {
    ok: false,
    code,
    executed: false,
    processStarted: false,
    signalsSent: false,
    portsTouched: false,
    secretWritten: false,
    secretDisplayed: false,
    approvedReload: false,
    oldListenerKept: true,
    tasksVerifiedComplete: false,
    salesChange: false,
    egressChange: false,
    valueIncluded: false,
  };
}

function rawSecretSupplied(input) {
  for (const key of ["jwtSecret", "authSecret"]) {
    const value = input[key];
    if (value && value !== "SET" && value !== "UNSET") return true;
  }
  const evidence = input.evidence;
  return Boolean(evidence && Object.prototype.hasOwnProperty.call(evidence, "secret"));
}

function acceptReplacementPort(port, bindHost) {
  const number = Number(port);
  if (!Number.isInteger(number) || number < 1 || number > 65535) return { ok: false, code: "REPLACEMENT_PORT_REQUIRED" };
  if (PROTECTED_PORTS.includes(number)) return { ok: false, code: "REPLACEMENT_PORT_REQUIRED" };
  if (bindHost !== "127.0.0.1") return { ok: false, code: "LOOPBACK_BIND_REQUIRED" };
  return { ok: true, code: "PORT_ACCEPTED", port: number, bindHost };
}

function planControlledCutover(input = {}) {
  if (rawSecretSupplied(input)) return closedResult("SECRET_LEAK_BLOCKED");

  const blockers = [];
  if (input.humanApproved !== true) blockers.push("HUMAN_APPROVAL_REQUIRED");
  if (input.salesStatus !== "LOCKED") blockers.push("SALES_LOCK_REQUIRED");
  if (input.egressCode !== "EXTERNAL_AI_EGRESS_DENIED") blockers.push("EGRESS_DENY_REQUIRED");

  const listeners = Array.isArray(input.listeners) ? input.listeners : [];
  const expected = Array.isArray(input.expectedListeners) ? input.expectedListeners : [];
  if (!expected.length || !listeners.length) blockers.push("PROCESS_NOT_BOUND");
  for (const want of expected) {
    const got = listeners.find((row) => Number(row.port) === Number(want.port));
    if (!got || Number(got.pid) !== Number(want.pid)) blockers.push("WRONG_PID");
    if (!want.startedCommit || String(got?.startedCommit || "") !== String(want.startedCommit)) blockers.push("START_COMMIT_CHANGED");
  }

  const port = acceptReplacementPort(input.replacement?.port, input.replacement?.bindHost);
  if (!port.ok) blockers.push(port.code);

  const evidence = input.evidence || {};
  const codeIdentity = typeof evidence.codeIdentity === "string" && /^[a-f0-9]{16}$/.test(evidence.codeIdentity)
    ? evidence.codeIdentity
    : null;
  if (evidence.valueIncluded === true) blockers.push("SECRET_LEAK_BLOCKED");
  if (evidence.memoryProof !== true || !codeIdentity) blockers.push(evidence.fileHash ? "FILE_HASH_NOT_MEMORY_PROOF" : "CODE_IDENTITY_REQUIRED");
  else if (evidence.fileHash && evidence.fileHash === codeIdentity) blockers.push("FILE_HASH_NOT_MEMORY_PROOF");

  if (input.replacementSecretPresence !== "SET") blockers.push("UNSTABLE_SECRET");
  if (input.liveSigningSource === "EPHEMERAL_PROCESS" && input.ephemeralBreakAcknowledged !== true) {
    blockers.push("EPHEMERAL_BREAK_UNACKNOWLEDGED");
  }
  const transfer = input.secretTransfer || {};
  if (transfer.method !== "FILE_0600_OUTSIDE_REPO") blockers.push("SECRET_TRANSFER_REQUIRED");
  if (transfer.inArgv === true || transfer.inRepository === true || transfer.inShellHistory === true) {
    blockers.push("SECRET_TRANSFER_UNSAFE");
  }

  const database = input.database || {};
  if (database.category === "production" || database.productionPath === true) blockers.push("PRODUCTION_DB_REFUSED");
  if (database.sameDeviceInode !== true) blockers.push("DATABASE_IDENTITY_UNVERIFIED");
  if (database.startupInitialize === true) blockers.push("LIVE_DB_MIGRATION_REFUSED");
  if (database.openMode !== "readonly") blockers.push("READONLY_PROBE_REQUIRED");

  const token = input.tokenCheck || {};
  if (token.synthetic !== true || token.realCustomer !== false) blockers.push("TOKEN_CHECK_INVALID");
  if (token.keyIdentityMatch !== true) blockers.push("KEY_IDENTITY_MISMATCH");
  if (token.liveTokenVerified === true) blockers.push("LIVE_TOKEN_CLAIM_REJECTED");

  if (input.oldProcessClosed === true) blockers.push("CLOSE_BEFORE_HEALTHY");
  const failure = input.failureAction || {};
  if (failure.signalOld === true || failure.closeOld === true) blockers.push("OLD_LISTENER_MUST_STAY");

  const unique = [...new Set(blockers)];
  return {
    ok: unique.length === 0,
    code: unique[0] || "PLAN_READY_NOT_EXECUTED",
    blockers: unique,
    executed: false,
    processStarted: false,
    signalsSent: false,
    portsTouched: false,
    secretWritten: false,
    secretDisplayed: false,
    approvedReload: false,
    oldListenerKept: true,
    tasksVerifiedComplete: false,
    salesChange: false,
    egressChange: false,
    valueIncluded: false,
    procedure: PROCEDURE.slice(),
    secretTransfer: {
      method: "FILE_0600_OUTSIDE_REPO",
      argv: false,
      repository: false,
      shellHistory: false,
      logs: false,
      chat: false,
      authSecret: "UNSET_OR_EQUAL",
    },
    evidenceCollection: {
      where: "INSIDE_REPLACEMENT_PROCESS",
      call: "signingModuleEvidence",
      codeIdentity: "sha256 of the in-memory resolveSigningMaterial source, first 16 hex characters",
      keyIdentity: "sha256 of the configured key, first 16 hex characters, only when the key is configured",
      livePidProbe: false,
      fileHashAlone: false,
    },
    replacementBind: "127.0.0.1",
    protectedPorts: PROTECTED_PORTS.slice(),
    liveTokenEffect: "Access tokens signed by the current ephemeral process fail in a process that has a new stable key.",
  };
}

module.exports = {
  PROTECTED_PORTS,
  PROCEDURE,
  acceptReplacementPort,
  planControlledCutover,
};
