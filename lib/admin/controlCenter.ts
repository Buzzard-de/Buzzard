import type {
  ActivityEvent,
  AiEmployee,
  AiTask,
  Approval,
  ControlCenterStatus,
  DashboardSummary,
  Integration,
} from "./controlCenterTypes";

const TOKEN_KEY = "buzzard_admin_token";
const G08_SESSION_KEY = "buzzard_g08_session";

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_BUZZARD_API_URL || "").replace(/\/$/, "");
}

function authHeaders(): HeadersInit {
  const token = typeof window !== "undefined" ? sessionStorage.getItem(TOKEN_KEY) : null;
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = apiBase();
  if (!base) throw new Error("admin.apiUnavailable");
  const res = await fetch(`${base}${path}`, { ...init, headers: { ...authHeaders(), ...init?.headers } });
  const data = (await res.json()) as T & { success?: boolean; errorKey?: string };
  if (!res.ok) throw new Error((data as { errorKey?: string }).errorKey || "admin.requestFailed");
  return data;
}

export async function fetchControlCenterStatus(): Promise<ControlCenterStatus> {
  const data = await request<{ success: boolean } & ControlCenterStatus>("/api/admin/control-center/status");
  return { generatedAt: data.generatedAt, services: data.services };
}

export interface DeploymentReadiness {
  overall: string;
  checks: Array<{ name: string; status: string; detail?: string }>;
}

export interface DeploymentPanel {
  generatedAt: string;
  deployment: {
    status: string;
    match?: boolean | null;
    drift?: boolean | null;
    expectedCommit?: string;
    runningCommit?: string;
    identity?: Record<string, unknown>;
  };
  readiness: DeploymentReadiness;
  summary?: Record<string, unknown>;
}

export async function fetchDeploymentReadiness(): Promise<DeploymentPanel> {
  const data = await request<{ success: boolean } & DeploymentPanel>("/api/admin/control-center/deployment");
  return {
    generatedAt: data.generatedAt,
    deployment: data.deployment,
    readiness: data.readiness,
    summary: data.summary,
  };
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const data = await request<{ success: boolean; summary: DashboardSummary }>("/api/admin/control-center/summary");
  return data.summary;
}

export async function fetchAiEmployees(): Promise<AiEmployee[]> {
  const data = await request<{ success: boolean; employees: AiEmployee[] }>("/api/admin/ai/employees");
  return data.employees;
}

export async function fetchAiTasks(status?: string): Promise<AiTask[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await request<{ success: boolean; tasks: AiTask[] }>(`/api/admin/ai/tasks${qs}`);
  return data.tasks;
}

export async function createAiTask(body: {
  title: string;
  description?: string;
  employeeId?: string;
  priority?: string;
  permissionsRequired?: string[];
}): Promise<AiTask> {
  const data = await request<{ success: boolean; task: AiTask }>("/api/admin/ai/tasks", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return data.task;
}

export async function fetchApprovals(status = "PENDING"): Promise<Approval[]> {
  const data = await request<{ success: boolean; approvals: Approval[] }>(
    `/api/admin/approvals?status=${encodeURIComponent(status)}`
  );
  return data.approvals;
}

async function ensureG08SessionId(): Promise<string> {
  const existing = typeof window !== "undefined" ? sessionStorage.getItem(G08_SESSION_KEY) : null;
  if (existing) return existing;
  const data = await request<{ success: boolean; sessionId?: string; live?: boolean }>(
    "/api/admin/approvals/g08-session",
    {
      method: "POST",
      body: JSON.stringify({}),
    }
  );
  const sessionId = String(data.sessionId || "").trim();
  if (!sessionId) throw new Error("G08_SESSION_REQUIRED");
  if (typeof window !== "undefined") sessionStorage.setItem(G08_SESSION_KEY, sessionId);
  return sessionId;
}

export async function decideApproval(id: string, decision: "approve" | "reject"): Promise<Approval> {
  const sessionId = await ensureG08SessionId();
  try {
    const data = await request<{ success: boolean; approval: Approval }>(`/api/admin/approvals/${id}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision, session: { sessionId } }),
    });
    return data.approval;
  } catch (error) {
    if (typeof window !== "undefined") sessionStorage.removeItem(G08_SESSION_KEY);
    throw error;
  }
}

export async function fetchIntegrations(refresh = false): Promise<Integration[]> {
  const data = await request<{ success: boolean; integrations: Integration[] }>(
    `/api/admin/control-center/integrations${refresh ? "?refresh=1" : ""}`
  );
  return data.integrations;
}

export async function fetchActivity(limit = 30): Promise<ActivityEvent[]> {
  const data = await request<{ success: boolean; activity: ActivityEvent[] }>(
    `/api/admin/control-center/activity?limit=${limit}`
  );
  return data.activity;
}

export async function fetchCategoryVisibility(): Promise<Record<string, { status: string; readiness?: Record<string, string> }>> {
  const data = await request<{ success: boolean; visibility: Record<string, { status: string }> }>(
    "/api/admin/categories/visibility"
  );
  return data.visibility;
}

export async function updateCategoryVisibility(
  categoryId: string,
  status: string
): Promise<void> {
  await request(`/api/admin/categories/${encodeURIComponent(categoryId)}/visibility`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function globalAdminSearch(q: string): Promise<Record<string, unknown>> {
  const data = await request<{ success: boolean; results: Record<string, unknown> }>(
    `/api/admin/control-center/search?q=${encodeURIComponent(q)}`
  );
  return data.results;
}
