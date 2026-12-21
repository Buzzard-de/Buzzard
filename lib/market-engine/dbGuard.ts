import { createRequire } from "module";
import path from "path";
import { marketFail, marketOk } from "./result";
import type { MarketEngineResult } from "./types";

const require = createRequire(import.meta.url);

type PathGuard = {
  assertIsolatedPath: (filePath: string) => string;
  forbiddenName: (filePath: string) => boolean;
};

type IsolatedStore = {
  openIsolatedStore: (filePath: string) => {
    exec: (sql: string) => unknown;
    prepare: (sql: string) => {
      run: (...args: unknown[]) => unknown;
      get: (...args: unknown[]) => unknown;
      all: (...args: unknown[]) => unknown[];
    };
    close: () => void;
  };
};

function loadPathGuard(): PathGuard {
  return require("../../server/lib/finalWave/pathGuard.js") as PathGuard;
}

function loadIsolatedStore(): IsolatedStore {
  return require("../../server/lib/finalWave/isolatedStore.js") as IsolatedStore;
}

export const DEFAULT_MARKET_STORE_PATH = "/tmp/buzzard-final-c293/isolated-db/g07-market-final.sqlite";

export function isProtectedMarketDbPath(filePath: string | undefined | null): boolean {
  const raw = String(filePath || "").trim();
  if (!raw) return false;
  const resolved = path.resolve(raw);
  const base = path.basename(resolved);
  if (base === "buzzard.db" || base.startsWith("buzzard_guardian")) return true;
  try {
    loadPathGuard().assertIsolatedPath(resolved);
    return false;
  } catch {
    return true;
  }
}

export function refuseProtectedMarketDb(filePath?: string | null): MarketEngineResult<{
  path: string | null;
  refused: boolean;
  opened: false;
}> {
  const candidate = String(filePath ?? process.env.BUZZARD_DB_PATH ?? "").trim() || null;
  if (!candidate) {
    return marketOk({ path: null, refused: true, opened: false }, "NO_DB_PATH");
  }
  if (isProtectedMarketDbPath(candidate)) {
    return marketFail("PROTECTED_PATH_REFUSED", `Market engine refuses protected database path ${candidate}`, {
      path: candidate,
      refused: true,
      opened: false,
    });
  }
  try {
    loadPathGuard().assertIsolatedPath(candidate);
    return marketOk({ path: candidate, refused: false, opened: false }, "ISOLATED_PATH_OK");
  } catch (error) {
    const code = (error as { code?: string }).code || "PROTECTED_PATH_REFUSED";
    return marketFail(code, `Market engine refuses database path ${candidate}`, {
      path: candidate,
      refused: true,
      opened: false,
    });
  }
}

export function openMarketIsolatedStore(filePath: string = DEFAULT_MARKET_STORE_PATH) {
  const refusal = refuseProtectedMarketDb(filePath);
  if (refusal.data?.refused || !refusal.ok) {
    const error = new Error(refusal.code || "PROTECTED_PATH_REFUSED");
    (error as Error & { code?: string }).code = refusal.code || "PROTECTED_PATH_REFUSED";
    throw error;
  }
  return loadIsolatedStore().openIsolatedStore(filePath);
}
