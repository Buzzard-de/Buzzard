/**
 * Checklist for a later T-17.3 / T-1.2 cutover.
 * This module does not create a secret, bind a port, spawn a process, or send a signal.
 * A secret file is opened with O_NOFOLLOW and checked with fstat. Its bytes are never read.
 * The repository root and the process owner come from this module, not from the caller.
 */
const fs = require("fs");
const path = require("path");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { evaluateEgress } = require("./egressPolicy");

const PROTECTED_PORTS = Object.freeze([3000, 3001]);
const TRUSTED_REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const LEAK_FLAGS = Object.freeze(["inArgv", "inRepository", "inShellHistory", "inLogs"]);
const SIGNING_SOURCES = Object.freeze(["EPHEMERAL_PROCESS", "JWT_SECRET", "AUTH_SECRET"]);
const OPEN_FLAGS = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW;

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

function rawPresence(value) {
  return Boolean(value) && value !== "SET" && value !== "UNSET";
}

function rawSecretSupplied(input) {
  for (const key of ["jwtSecret", "authSecret"]) {
    if (rawPresence(input[key])) return true;
  }
  const parent = input.watcherParent || {};
  for (const key of ["jwtSecret", "authSecret"]) {
    if (rawPresence(parent[key])) return true;
  }
  const evidence = input.evidence;
  if (evidence && Object.prototype.hasOwnProperty.call(evidence, "secret")) return true;
  const file = input.secretFile;
  return Boolean(file && Object.prototype.hasOwnProperty.call(file, "contents"));
}

function listedPresence(value) {
  return value === "SET" || value === "UNSET";
}

function positivePid(value) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function unsafe() {
  return { ok: false, code: "SECRET_TRANSFER_UNSAFE" };
}

function inspectSecretFile(filePath) {
  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  if (typeof filePath !== "string" || filePath.length === 0 || !Number.isInteger(uid) || uid < 0) return unsafe();
  let listed;
  try {
    listed = fs.lstatSync(filePath);
  } catch {
    return unsafe();
  }
  if (listed.isSymbolicLink() || !listed.isFile() || listed.nlink !== 1) return unsafe();
  let fd;
  try {
    fd = fs.openSync(filePath, OPEN_FLAGS);
    const stated = fs.fstatSync(fd);
    if (!stated.isFile() || stated.isSymbolicLink() || stated.nlink !== 1) return unsafe();
    if (stated.dev !== listed.dev || stated.ino !== listed.ino) return unsafe();
    if ((stated.mode & 0o7777) !== 0o600) return unsafe();
    if (stated.uid !== uid) return unsafe();
    const resolved = path.resolve(fs.realpathSync(filePath));
    const root = TRUSTED_REPO_ROOT;
    const insideRepo = resolved === root || resolved.startsWith(`${root}${path.sep}`);
    if (insideRepo) return unsafe();
    const confirmed = fs.lstatSync(resolved);
    if (confirmed.isSymbolicLink() || confirmed.dev !== stated.dev || confirmed.ino !== stated.ino) return unsafe();
    return { ok: true, code: "SECRET_FILE_ACCEPTED" };
  } catch {
    return unsafe();
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* the plan records no path and no file bytes */ }
    }
  }
}

function acceptReplacementPort(port, bindHost) {
  const number = Number(port);
  if (!Number.isInteger(number) || number < 1 || number > 65535) return { ok: false, code: "REPLACEMENT_PORT_REQUIRED" };
  if (PROTECTED_PORTS.includes(number)) return { ok: false, code: "REPLACEMENT_PORT_REQUIRED" };
  if (bindHost !== "127.0.0.1") return { ok: false, code: "LOOPBACK_BIND_REQUIRED" };
  return { ok: true, code: "PORT_ACCEPTED", port: number, bindHost };
}

function listenInodes(ports) {
  const wanted = new Set(ports);
  const inodes = new Map();
  for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    let text;
    try { text = fs.readFileSync(file, "utf8"); } catch { continue; }
    for (const line of text.split("\n").slice(1)) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 10 || parts[3] !== "0A") continue;
      const local = parts[1] || "";
      const port = Number.parseInt(local.slice(local.lastIndexOf(":") + 1), 16);
      if (!wanted.has(port)) continue;
      const portsForInode = inodes.get(parts[9]) || new Set();
      portsForInode.add(port);
      inodes.set(parts[9], portsForInode);
    }
  }
  return inodes;
}

function liveListenerPids(ports) {
  const inodes = listenInodes(ports);
  const holders = new Map(ports.map((port) => [port, new Set()]));
  let names;
  try { names = fs.readdirSync("/proc"); } catch { return null; }
  for (const name of names) {
    if (!/^[1-9][0-9]*$/.test(name)) continue;
    let fds;
    try { fds = fs.readdirSync(`/proc/${name}/fd`); } catch { continue; }
    for (const fdName of fds) {
      let link;
      try { link = fs.readlinkSync(`/proc/${name}/fd/${fdName}`); } catch { continue; }
      const match = /^socket:\[(\d+)\]$/.exec(link);
      if (!match) continue;
      const portSet = inodes.get(match[1]);
      if (!portSet) continue;
      for (const port of portSet) holders.get(port).add(Number(name));
    }
  }
  const snapshot = new Map();
  for (const port of ports) {
    const found = [...holders.get(port)];
    if (found.length !== 1) return null;
    snapshot.set(port, found[0]);
  }
  return snapshot;
}

function parentPid(pid) {
  try {
    const text = fs.readFileSync(`/proc/${pid}/status`, "utf8");
    const line = text.split("\n").find((row) => row.startsWith("PPid:"));
    if (!line) return null;
    return positivePid(Number(line.slice(5).trim()));
  } catch {
    return null;
  }
}

function commandLine(pid) {
  try {
    return fs.readFileSync(`/proc/${pid}/cmdline`).toString("utf8").replaceAll("\0", " ");
  } catch {
    return "";
  }
}

function readSecretPresence(pid) {
  let fd;
  try {
    fd = fs.openSync(`/proc/${pid}/environ`, "r");
    const chunks = [];
    const scratch = Buffer.alloc(4096);
    let total = 0;
    const limit = 1024 * 1024;
    while (total < limit) {
      const count = fs.readSync(fd, scratch, 0, scratch.length, null);
      if (count <= 0) break;
      chunks.push(Buffer.from(scratch.subarray(0, count)));
      total += count;
    }
    scratch.fill(0);
    if (total >= limit) {
      for (const chunk of chunks) chunk.fill(0);
      return null;
    }
    const data = Buffer.concat(chunks);
    for (const chunk of chunks) chunk.fill(0);
    let jwt = false;
    let auth = false;
    let start = 0;
    for (let index = 0; index <= data.length; index += 1) {
      if (index !== data.length && data[index] !== 0) continue;
      const eq = data.indexOf(0x3d, start);
      if (eq >= start && eq < index) {
        const key = data.toString("utf8", start, eq);
        const hasValue = eq + 1 < index;
        if (key === "JWT_SECRET" && hasValue) jwt = true;
        if (key === "AUTH_SECRET" && hasValue) auth = true;
      }
      start = index + 1;
    }
    data.fill(0);
    return { jwt: jwt ? "SET" : "UNSET", auth: auth ? "SET" : "UNSET" };
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* presence stays unread */ }
    }
  }
}

function signingSourceFromPresence(presence) {
  if (!presence) return null;
  if (presence.jwt === "SET" && presence.auth === "SET") return "CONFLICT";
  if (presence.jwt === "SET") return "JWT_SECRET";
  if (presence.auth === "SET") return "AUTH_SECRET";
  return "EPHEMERAL_PROCESS";
}

function observeRuntime() {
  const ports = liveListenerPids(PROTECTED_PORTS);
  if (!ports) return null;
  const apiPid = ports.get(3001);
  const webPid = ports.get(3000);
  const watcherPid = parentPid(apiPid);
  if (!watcherPid) return null;
  return {
    ports,
    apiPid,
    webPid,
    watcherPid,
    apiCommand: commandLine(apiPid),
    webCommand: commandLine(webPid),
    watcherCommand: commandLine(watcherPid),
    signingSource: signingSourceFromPresence(readSecretPresence(apiPid)),
    parentSecrets: readSecretPresence(watcherPid),
  };
}

function readAllowlistedEnv(pid, keys) {
  const allow = new Set(keys.filter((key) => key !== "JWT_SECRET" && key !== "AUTH_SECRET"));
  const found = {};
  let fd;
  try {
    fd = fs.openSync(`/proc/${pid}/environ`, "r");
    const chunks = [];
    const scratch = Buffer.alloc(4096);
    let total = 0;
    while (total < 1024 * 1024) {
      const count = fs.readSync(fd, scratch, 0, scratch.length, null);
      if (count <= 0) break;
      chunks.push(Buffer.from(scratch.subarray(0, count)));
      total += count;
    }
    scratch.fill(0);
    if (total >= 1024 * 1024) {
      for (const chunk of chunks) chunk.fill(0);
      return null;
    }
    const data = Buffer.concat(chunks);
    for (const chunk of chunks) chunk.fill(0);
    let start = 0;
    for (let index = 0; index <= data.length; index += 1) {
      if (index !== data.length && data[index] !== 0) continue;
      const eq = data.indexOf(0x3d, start);
      if (eq >= start && eq < index) {
        const key = data.toString("utf8", start, eq);
        if (allow.has(key)) found[key] = data.toString("utf8", eq + 1, index);
      }
      start = index + 1;
    }
    data.fill(0);
    return found;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* env values other than the allowlist were not kept */ }
    }
  }
}

function fileIdentity(filePath) {
  if (typeof filePath !== "string" || filePath.length === 0) return null;
  let listed;
  try { listed = fs.lstatSync(filePath); } catch { return null; }
  if (listed.isSymbolicLink() || !listed.isFile()) return null;
  let fd;
  try {
    fd = fs.openSync(filePath, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    const stated = fs.fstatSync(fd);
    if (!stated.isFile() || stated.dev !== listed.dev || stated.ino !== listed.ino) return null;
    return { dev: stated.dev, ino: stated.ino };
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* identity is only dev and ino */ }
    }
  }
}

function processHoldsIdentity(pid, identity) {
  let names;
  try { names = fs.readdirSync(`/proc/${pid}/fd`); } catch { return false; }
  for (const name of names) {
    try {
      const stated = fs.statSync(`/proc/${pid}/fd/${name}`);
      if (stated.isFile() && stated.dev === identity.dev && stated.ino === identity.ino) return true;
    } catch { /* an unreadable descriptor is not a match */ }
  }
  return false;
}

function isProductionDatabasePath(filePath) {
  if (typeof filePath !== "string" || filePath.length === 0) return false;
  const resolved = path.resolve(filePath);
  const dataDir = path.resolve(TRUSTED_REPO_ROOT, "server", "data");
  const catalog = path.join(dataDir, "buzzard.db");
  if (resolved === catalog || resolved === dataDir || resolved.startsWith(`${dataDir}${path.sep}`)) return true;
  return resolved === "/var/data" || resolved.startsWith(`${path.sep}var${path.sep}data${path.sep}`);
}

function observeDatabase(apiPid) {
  const env = readAllowlistedEnv(apiPid, ["BUZZARD_DB_PATH"]);
  if (!env || typeof env.BUZZARD_DB_PATH !== "string" || env.BUZZARD_DB_PATH.length === 0) return null;
  if (isProductionDatabasePath(env.BUZZARD_DB_PATH)) return { production: true, verified: false };
  const identity = fileIdentity(env.BUZZARD_DB_PATH);
  if (!identity || !processHoldsIdentity(apiPid, identity)) return null;
  return { production: false, verified: true, dev: identity.dev, ino: identity.ino };
}

function readTrustedHead() {
  try {
    const gitPath = path.join(TRUSTED_REPO_ROOT, ".git");
    const listed = fs.lstatSync(gitPath);
    let gitDir = gitPath;
    if (listed.isFile()) {
      const match = /^gitdir:\s*(.+)$/.exec(fs.readFileSync(gitPath, "utf8").trim());
      if (!match) return null;
      gitDir = path.resolve(TRUSTED_REPO_ROOT, match[1]);
    } else if (!listed.isDirectory()) return null;
    const headText = fs.readFileSync(path.join(gitDir, "HEAD"), "utf8").trim();
    if (/^[0-9a-f]{40}$/.test(headText)) return headText;
    const ref = /^ref:\s*(\S+)$/.exec(headText);
    if (!ref) return null;
    let common = gitDir;
    const commonFile = path.join(gitDir, "commondir");
    if (fs.existsSync(commonFile)) common = path.resolve(gitDir, fs.readFileSync(commonFile, "utf8").trim());
    for (const base of [gitDir, common]) {
      const file = path.join(base, ref[1]);
      if (!fs.existsSync(file)) continue;
      const sha = fs.readFileSync(file, "utf8").trim();
      if (/^[0-9a-f]{40}$/.test(sha)) return sha;
    }
    const packed = path.join(common, "packed-refs");
    if (!fs.existsSync(packed)) return null;
    for (const line of fs.readFileSync(packed, "utf8").split("\n")) {
      if (!line || line.startsWith("#") || line.startsWith("^")) continue;
      const [sha, name] = line.split(" ");
      if (name === ref[1] && /^[0-9a-f]{40}$/.test(sha)) return sha;
    }
    return null;
  } catch {
    return null;
  }
}

function startTicks(pid) {
  try {
    const text = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
    const rest = text.slice(text.lastIndexOf(")") + 1).trim().split(/\s+/);
    const ticks = Number(rest[19]);
    return Number.isInteger(ticks) && ticks > 0 ? ticks : null;
  } catch {
    return null;
  }
}

function fileContainsSecretMarker(filePath) {
  const markers = [Buffer.from("JWT_SECRET"), Buffer.from("AUTH_SECRET")];
  let fd;
  try {
    const listed = fs.lstatSync(filePath);
    if (listed.isSymbolicLink() || !listed.isFile()) return null;
    if (listed.size > 256 * 1024) return null;
    fd = fs.openSync(filePath, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    const stated = fs.fstatSync(fd);
    if (!stated.isFile() || stated.ino !== listed.ino || stated.size > 256 * 1024) return null;
    const data = Buffer.alloc(stated.size);
    fs.readSync(fd, data, 0, stated.size, 0);
    const found = markers.some((marker) => data.includes(marker));
    data.fill(0);
    return found;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* marker scan keeps no file bytes */ }
    }
  }
}

function observeLeakFlags(runtime, secretAccepted) {
  if (!runtime || !runtime.apiCommand || !runtime.watcherCommand) return null;
  const marker = (text) => text.includes("JWT_SECRET") || text.includes("AUTH_SECRET");
  const env = readAllowlistedEnv(runtime.apiPid, ["HOME"]);
  if (!env || typeof env.HOME !== "string" || env.HOME.length === 0) return null;
  let history = false;
  for (const name of [".bash_history", ".zsh_history"]) {
    const file = path.join(env.HOME, name);
    if (!fs.existsSync(file)) continue;
    const found = fileContainsSecretMarker(file);
    if (found == null) return null;
    if (found) history = true;
  }
  const logFiles = [];
  for (const dir of [path.join(TRUSTED_REPO_ROOT, "logs"), path.join(TRUSTED_REPO_ROOT, "server", "logs")]) {
    let names;
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const name of names) {
      if (name.endsWith(".log")) logFiles.push(path.join(dir, name));
    }
  }
  let fds;
  try { fds = fs.readdirSync(`/proc/${runtime.apiPid}/fd`); } catch { return null; }
  for (const name of fds) {
    let link;
    try { link = fs.readlinkSync(`/proc/${runtime.apiPid}/fd/${name}`); } catch { continue; }
    if (link.endsWith(".log")) logFiles.push(link);
  }
  let logs = false;
  for (const file of logFiles) {
    const found = fileContainsSecretMarker(file);
    if (found == null) return null;
    if (found) logs = true;
  }
  return {
    inArgv: marker(runtime.apiCommand) || marker(runtime.watcherCommand),
    inRepository: secretAccepted !== true,
    inShellHistory: history,
    inLogs: logs,
  };
}

function planControlledCutover(input = {}) {
  if (rawSecretSupplied(input)) return closedResult("SECRET_LEAK_BLOCKED");

  const blockers = [];
  if (input.humanApproved !== true) blockers.push("HUMAN_APPROVAL_REQUIRED");
  let liveSales = "UNREADABLE";
  let liveEgress = "UNREADABLE";
  try { liveSales = evaluateSalesGate().status; } catch { liveSales = "UNREADABLE"; }
  try {
    const egress = evaluateEgress({ destinationUrl: "https://api.openai.com/v1/chat" });
    liveEgress = egress.allowed === false ? egress.code : "EGRESS_ALLOWED";
  } catch { liveEgress = "UNREADABLE"; }
  if (input.salesStatus !== "LOCKED" || liveSales !== "LOCKED") blockers.push("SALES_LOCK_REQUIRED");
  if (input.egressCode !== "EXTERNAL_AI_EGRESS_DENIED" || liveEgress !== "EXTERNAL_AI_EGRESS_DENIED") blockers.push("EGRESS_DENY_REQUIRED");

  const listeners = Array.isArray(input.listeners) ? input.listeners : [];
  const expected = Array.isArray(input.expectedListeners) ? input.expectedListeners : [];
  if (!expected.length || !listeners.length) blockers.push("PROCESS_NOT_BOUND");
  for (const want of expected) {
    const got = listeners.find((row) => Number(row.port) === Number(want.port));
    if (!got || positivePid(got.pid) == null || positivePid(want.pid) == null || got.pid !== want.pid) blockers.push("WRONG_PID");
    if (!want.startedCommit || String(got?.startedCommit || "") !== String(want.startedCommit)) blockers.push("START_COMMIT_CHANGED");
  }

  const runtime = observeRuntime();
  if (!runtime) blockers.push("WRONG_PID");
  else {
    for (const port of PROTECTED_PORTS) {
      const want = expected.find((row) => Number(row.port) === port);
      const got = listeners.find((row) => Number(row.port) === port);
      if (!want || !got || want.pid !== runtime.ports.get(port) || got.pid !== runtime.ports.get(port)) blockers.push("WRONG_PID");
    }
    if (!runtime.webCommand.includes("next")) blockers.push("WRONG_PID");
    if (!runtime.apiCommand.includes("server.js") || runtime.apiCommand.includes("--watch")) blockers.push("WRONG_PID");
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
  const claimedSource = input.liveSigningSource;
  const observedSource = runtime ? runtime.signingSource : null;
  if (!SIGNING_SOURCES.includes(claimedSource) || !observedSource || observedSource === "CONFLICT") {
    blockers.push(observedSource === "CONFLICT" ? "OLD_KEY_MIX" : "WATCHER_PRESENCE_REQUIRED");
  } else if (claimedSource !== observedSource) {
    blockers.push(observedSource === "EPHEMERAL_PROCESS" ? "WATCHER_PRESENCE_REQUIRED" : "OLD_KEY_MIX");
  }
  if (observedSource === "EPHEMERAL_PROCESS" && input.ephemeralBreakAcknowledged !== true) {
    blockers.push("EPHEMERAL_BREAK_UNACKNOWLEDGED");
  }
  const transfer = input.secretTransfer || {};
  if (transfer.method !== "FILE_0600_OUTSIDE_REPO") blockers.push("SECRET_TRANSFER_REQUIRED");
  const secretFile = inspectSecretFile(input.secretFilePath);
  if (!secretFile.ok) blockers.push(secretFile.code);
  const leak = observeLeakFlags(runtime, secretFile.ok === true);
  if (!leak || LEAK_FLAGS.some((flag) => transfer[flag] !== false || leak[flag] !== false)) blockers.push("SECRET_TRANSFER_UNSAFE");

  const head = readTrustedHead();
  const claimedHead = input.expectedCommit;
  if (!head || (typeof claimedHead === "string" && claimedHead !== head)) blockers.push("START_COMMIT_CHANGED");
  const apiTicks = runtime ? startTicks(runtime.apiPid) : null;
  const webTicks = runtime ? startTicks(runtime.webPid) : null;
  if (!apiTicks || !webTicks) blockers.push("START_COMMIT_CHANGED");

  const database = input.database || {};
  const liveDatabase = runtime ? observeDatabase(runtime.apiPid) : null;
  if (database.category === "production" || database.productionPath === true || (liveDatabase && liveDatabase.production) || isProductionDatabasePath(database.path)) {
    blockers.push("PRODUCTION_DB_REFUSED");
  }
  const claimedIdentity = database.identity;
  const claimedFile = typeof database.path === "string" ? fileIdentity(database.path) : null;
  if (database.sameDeviceInode !== true || !liveDatabase || liveDatabase.verified !== true) blockers.push("DATABASE_IDENTITY_UNVERIFIED");
  if (claimedIdentity && (claimedIdentity.dev !== liveDatabase?.dev || claimedIdentity.ino !== liveDatabase?.ino)) blockers.push("DATABASE_IDENTITY_UNVERIFIED");
  if (typeof database.path === "string" && (!claimedFile || claimedFile.dev !== liveDatabase?.dev || claimedFile.ino !== liveDatabase?.ino)) {
    blockers.push("DATABASE_IDENTITY_UNVERIFIED");
  }
  if (database.startupInitialize === true) blockers.push("LIVE_DB_MIGRATION_REFUSED");
  if (database.openMode !== "readonly") blockers.push("READONLY_PROBE_REQUIRED");

  const token = input.tokenCheck || {};
  if (token.liveTokenVerified === true || token.sessionContinues === true) blockers.push("LIVE_TOKEN_CLAIM_REJECTED");
  if (token.synthetic !== true || token.realCustomer !== false) blockers.push("TOKEN_CHECK_INVALID");
  if (token.keyIdentityMatch === true) blockers.push("KEY_IDENTITY_MISMATCH");

  if (input.oldProcessClosed === true) blockers.push("CLOSE_BEFORE_HEALTHY");
  const failure = input.failureAction || {};
  if (failure.signalOld !== false || failure.closeOld !== false) blockers.push("OLD_LISTENER_MUST_STAY");

  const parent = input.watcherParent || {};
  const claimedWatcher = positivePid(parent.pid);
  const replacementPpid = positivePid(input.replacement?.ppid);
  if (!listedPresence(parent.jwtSecret) || !listedPresence(parent.authSecret) || claimedWatcher == null || !runtime || claimedWatcher !== runtime.watcherPid) {
    blockers.push("WATCHER_PRESENCE_REQUIRED");
  }
  if (!runtime || !runtime.watcherCommand.includes("--watch") || !runtime.watcherCommand.includes("server.js")) {
    blockers.push("WATCHER_PRESENCE_REQUIRED");
  }
  if (runtime && runtime.parentSecrets) {
    if (parent.jwtSecret === "SET" || runtime.parentSecrets.jwt === "SET") blockers.push("OLD_KEY_MIX");
    if (parent.authSecret === "SET" || runtime.parentSecrets.auth === "SET") blockers.push("OLD_KEY_MIX");
  } else blockers.push("WATCHER_PRESENCE_REQUIRED");
  if (replacementPpid == null || (claimedWatcher != null && replacementPpid === claimedWatcher) || (runtime && replacementPpid === runtime.watcherPid)) {
    blockers.push("OLD_KEY_MIX");
  }

  const unique = [...new Set(blockers)];
  const observedParent = runtime && runtime.parentSecrets ? runtime.parentSecrets : null;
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
      argv: leak ? leak.inArgv === true : null,
      repository: leak ? leak.inRepository === true : null,
      shellHistory: leak ? leak.inShellHistory === true : null,
      logs: leak ? leak.inLogs === true : null,
      chat: false,
      authSecret: "UNSET_OR_EQUAL",
    },
    expectedCommit: head,
    processEvidence: {
      commit: null,
      api: runtime && apiTicks ? { pid: runtime.apiPid, startTicks: apiTicks } : null,
      web: runtime && webTicks ? { pid: runtime.webPid, startTicks: webTicks } : null,
    },
    databaseIdentity: liveDatabase && liveDatabase.verified === true
      ? { verified: true, dev: liveDatabase.dev, ino: liveDatabase.ino }
      : { verified: false },
    sessionContinuity: "NOT_ACCEPTED",
    evidenceCollection: {
      where: "INSIDE_REPLACEMENT_PROCESS",
      call: "signingModuleEvidence",
      codeIdentity: "sha256 of the in-memory resolveSigningMaterial source, first 16 hex characters",
      keyIdentity: "sha256 of the configured key, first 16 hex characters, only when the key is configured",
      livePidProbe: false,
      listenerSocketCheck: true,
      fileHashAlone: false,
    },
    replacementBind: "127.0.0.1",
    protectedPorts: PROTECTED_PORTS.slice(),
    liveTokenEffect: "Access tokens signed by the current ephemeral process fail in a process that has a new stable key.",
    secretFileAccepted: secretFile.ok === true,
    watcherParent: observedParent
      ? { jwtSecret: observedParent.jwt, authSecret: observedParent.auth }
      : { jwtSecret: "UNREADABLE", authSecret: "UNREADABLE" },
  };
}

module.exports = {
  PROTECTED_PORTS,
  PROCEDURE,
  TRUSTED_REPO_ROOT,
  acceptReplacementPort,
  inspectSecretFile,
  fileContainsSecretMarker,
  readTrustedHead,
  planControlledCutover,
};
