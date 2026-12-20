/**
 * Local AI communication bus. Messages stay in-process or in a temp JSON file.
 * Communication never grants approval and never performs commercial writes.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { isAiActor } from "./approvalIdentity";
import { orchestratorFail, orchestratorOk, type OrchestratorResult } from "./result";

export interface AiMessage {
  messageId: string;
  from: string;
  to: string;
  kind: string;
  body: string;
  correlationId: string;
  taskId?: string;
  createdAt: string;
  live: false;
}

const messages: AiMessage[] = [];
let persistPath: string | null = null;
let messageCounter = 0;

function assertTempFile(filePath: string): string {
  const resolved = path.resolve(filePath);
  const tmp = fs.realpathSync(os.tmpdir());
  if (path.basename(resolved) === "buzzard.db" || resolved.includes(`${path.sep}buzzard.db`)) {
    throw new Error("DURABLE_PATH_BLOCKED");
  }
  if (!(resolved === tmp || resolved.startsWith(tmp + path.sep))) {
    throw new Error("TEMP_DIRECTORY_REQUIRED");
  }
  if (resolved.includes(`${path.sep}buzzard-parallel-c293${path.sep}`)) {
    throw new Error("WORKTREE_PATH_FORBIDDEN");
  }
  return resolved;
}

function persist(): void {
  if (!persistPath) return;
  fs.mkdirSync(path.dirname(persistPath), { recursive: true });
  fs.writeFileSync(persistPath, JSON.stringify(messages, null, 2));
}

function load(): void {
  if (!persistPath || !fs.existsSync(persistPath)) return;
  try {
    const parsed = JSON.parse(fs.readFileSync(persistPath, "utf8"));
    if (Array.isArray(parsed)) {
      messages.length = 0;
      for (const row of parsed) messages.push(row);
    }
  } catch {
    messages.length = 0;
  }
}

export function bindCommunicationFile(filePath: string): OrchestratorResult<{ path: string }> {
  try {
    persistPath = assertTempFile(filePath);
    load();
    return orchestratorOk({ path: persistPath });
  } catch (error) {
    return orchestratorFail("DURABLE_PATH_BLOCKED", error instanceof Error ? error.message : "DURABLE_PATH_BLOCKED");
  }
}

export function sendAiMessage(input: {
  from: string;
  to: string;
  kind?: string;
  body: string;
  correlationId?: string;
  taskId?: string;
}): OrchestratorResult<AiMessage> {
  const from = String(input.from || "").trim();
  const to = String(input.to || "").trim();
  const body = String(input.body || "").trim();
  if (!from || !to) return orchestratorFail("COMMUNICATION_IDENTITY_REQUIRED", "from and to are required");
  if (!body) return orchestratorFail("COMMUNICATION_BODY_REQUIRED", "message body is required");
  if (from === to) return orchestratorFail("COMMUNICATION_SELF_DENIED", "an actor cannot message itself as delivery");

  messageCounter += 1;
  const message: AiMessage = {
    messageId: `BZ-AI-MSG-${String(messageCounter).padStart(6, "0")}`,
    from,
    to,
    kind: String(input.kind || "NOTE"),
    body,
    correlationId: String(input.correlationId || `corr_msg_${messageCounter}`),
    taskId: input.taskId,
    createdAt: new Date().toISOString(),
    live: false,
  };
  messages.push(message);
  persist();
  return orchestratorOk(message, "MESSAGE_RECORDED");
}

export function listInbox(agentId: string): OrchestratorResult<AiMessage[]> {
  const id = String(agentId || "").trim();
  if (!id) return orchestratorFail("COMMUNICATION_IDENTITY_REQUIRED", "agentId is required");
  return orchestratorOk(messages.filter((row) => row.to === id || row.from === id));
}

export function listThread(correlationId: string): OrchestratorResult<AiMessage[]> {
  const id = String(correlationId || "").trim();
  if (!id) return orchestratorFail("CORRELATION_REQUIRED", "correlationId is required");
  return orchestratorOk(messages.filter((row) => row.correlationId === id));
}

export function communicationCannotApprove(actorId: string): boolean {
  return isAiActor(actorId);
}

export function clearCommunication(): void {
  messages.length = 0;
  messageCounter = 0;
  persistPath = null;
}

export function getCommunicationCount(): number {
  return messages.length;
}
