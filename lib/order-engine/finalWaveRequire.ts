import { createRequire } from "module";
import path from "path";

const require = createRequire(import.meta.url);

export function finalWaveRoot(): string {
  return (
    process.env.BUZZARD_FINAL_WAVE_ROOT ||
    process.env.BUZZARD_REPO_ROOT ||
    path.resolve(process.cwd())
  );
}

export function requireFromRoot<T = unknown>(relativePath: string): T {
  return require(path.join(finalWaveRoot(), relativePath)) as T;
}
