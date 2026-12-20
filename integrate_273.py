#!/usr/bin/env python3
"""Integrate selected 273-file versions into this isolated worktree only."""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path

WT = Path("/tmp/buzzard-273-safe-integration-c293")
INV = json.loads(Path("/tmp/buzzard-273-version-compare-c293/inventory.json").read_text())
SOURCES = [
    Path("/tmp/buzzard-master-impl-c293"),
    Path("/tmp/buzzard-safe-forward-c293"),
    Path("/home/ubuntu/buzzard-dh-teams/t1"),
    Path("/tmp/buzzard-pusat-source-c293"),
    Path("/tmp/buzzard-pusat-core-c293"),
    Path("/workspace"),
]

# Explicit safe selections. D versions are never selected.
SELECT = {
    "server/lib/pusat/orchestrator.js": Path("/tmp/buzzard-master-impl-c293/server/lib/pusat/orchestrator.js"),
    "server/lib/pusat/humanApproval.js": Path("/tmp/buzzard-master-impl-c293/server/lib/pusat/humanApproval.js"),
    "server/lib/pusat/durableTaskQueue.js": Path("/tmp/buzzard-master-impl-c293/server/lib/pusat/durableTaskQueue.js"),
    "server/lib/guardianBridge.js": Path("/home/ubuntu/buzzard-dh-teams/t1/server/lib/guardianBridge.js"),
    "server/lib/customsAi.js": None,  # filled from git blob below
}

CUSTOMS_BLOB_PREFIX = "8881fb82"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git_blob_bytes(blob: str) -> bytes:
    return subprocess.check_output(["git", "-C", "/workspace", "cat-file", "-p", blob])


def version_for_sha(rec, digest):
    for v in rec["versions"]:
        if v["sha256"] == digest:
            return v
    return None


def copy_file(src: Path, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dest)


def find_source_for_missing(rel: str, rec) -> Path | None:
    # Prefer a non-D version that exists on a source tree.
    ranked = []
    for v in rec["versions"]:
        if v.get("class") == "D":
            continue
        ranked.append(v)
    # Prefer candidate if not D
    cand = rec.get("candidate_sha256")
    ordered = []
    if cand:
        ordered.extend([v for v in ranked if v["sha256"] == cand])
    ordered.extend([v for v in ranked if v["sha256"] != cand])
    for v in ordered:
        for root in SOURCES:
            p = root / rel
            if p.is_file() and sha256(p) == v["sha256"]:
                return p
        # fall back to git blob
        if v.get("git_blobs"):
            return ("blob", v["git_blobs"][0], v["sha256"])
    return None


def main():
    baseline = []
    for rec in INV:
        p = WT / rec["file"]
        baseline.append({
            "file": rec["file"],
            "present_before": p.is_file(),
            "sha256_before": sha256(p) if p.is_file() else None,
        })
    (WT / "integration-baseline.json").write_text(json.dumps(baseline, indent=2))

    decisions = []
    # customs blob
    customs = next(r for r in INV if r["file"] == "server/lib/customsAi.js")
    customs_ver = next(v for v in customs["versions"] if v["sha256"].startswith(CUSTOMS_BLOB_PREFIX))
    SELECT["server/lib/customsAi.js"] = ("blob", customs_ver["git_blobs"][0], customs_ver["sha256"])

    for rec in INV:
        rel = rec["file"]
        dest = WT / rel
        action = "kept_base"
        source = "074c7925"
        chosen = sha256(dest) if dest.is_file() else None

        if rel in SELECT:
            sel = SELECT[rel]
            if isinstance(sel, tuple):
                data = git_blob_bytes(sel[1])
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
                action = "selected_blob"
                source = sel[1]
                chosen = sel[2]
            else:
                copy_file(sel, dest)
                action = "selected_file"
                source = str(sel)
                chosen = sha256(dest)
        elif not dest.is_file():
            found = find_source_for_missing(rel, rec)
            if found is None:
                action = "missing_unresolved"
            elif isinstance(found, tuple):
                data = git_blob_bytes(found[1])
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
                action = "copied_missing_blob"
                source = found[1]
                chosen = found[2]
            else:
                copy_file(found, dest)
                action = "copied_missing_file"
                source = str(found)
                chosen = sha256(dest)
        else:
            # keep base if present; base hub versions already carry STOCK_BUY locks
            action = "kept_base_present"
            source = str(dest)
            chosen = sha256(dest)

        decisions.append({
            "file": rel,
            "action": action,
            "source": source,
            "sha256": chosen,
            "prior_versions": rec["prior_version_count"],
        })

    # Required dependencies outside the 273 list
    deps = [
        (Path("/tmp/buzzard-master-impl-c293/server/lib/identity/canonicalRegistry.js"), WT / "server/lib/identity/canonicalRegistry.js"),
        (Path("/tmp/buzzard-master-impl-c293/server/lib/pusat/approvalIdentity.js"), WT / "server/lib/pusat/approvalIdentity.js"),
        (Path("/tmp/buzzard-master-impl-c293/server/__tests__/approvalSelfDenial.test.mjs"), WT / "server/__tests__/approvalSelfDenial.test.mjs"),
        (Path("/tmp/buzzard-master-impl-c293/server/__tests__/canonicalIdentity.test.mjs"), WT / "server/__tests__/canonicalIdentity.test.mjs"),
        (Path("/home/ubuntu/buzzard-dh-teams/t1/server/lib/security/egressGuard.js"), WT / "server/lib/security/egressGuard.js"),
    ]
    dep_rows = []
    for src, dest in deps:
        copy_file(src, dest)
        dep_rows.append({"file": str(dest.relative_to(WT)), "source": str(src), "sha256": sha256(dest)})

    # Sinan stack from t1, only missing local modules
    sinan_seeds = [
        "server/lib/pusat/sinanBeyAgent.js",
        "server/lib/pusat/sinanDurable.js",
        "server/lib/pusat/sinanInstruction.js",
        "server/lib/pusat/sinanBey.js",
        "server/lib/voice/councilVoice.js",
        "server/lib/buzzardNative/motors.js",
        "server/lib/buzzardNative/runtimeCore.js",
    ]
    t1 = Path("/home/ubuntu/buzzard-dh-teams/t1")
    copied_sinan = []
    queue = list(sinan_seeds)
    seen = set()
    while queue:
        rel = queue.pop()
        if rel in seen:
            continue
        seen.add(rel)
        src = t1 / rel
        dest = WT / rel
        if not src.is_file():
            continue
        if not dest.is_file():
            copy_file(src, dest)
            copied_sinan.append(rel)
        text = dest.read_text(errors="replace") if dest.suffix in {".js", ".mjs", ".cjs"} else ""
        for req in re.findall(r'require\(["\'](\.[^"\']+)["\']\)', text):
            base = (dest.parent / req).resolve()
            candidates = [base, Path(str(base) + ".js"), Path(str(base) + ".json")]
            for cand in candidates:
                try:
                    rel_c = cand.relative_to(WT)
                except ValueError:
                    continue
                if cand.is_file() or (t1 / rel_c).is_file():
                    if not (WT / rel_c).is_file() and (t1 / rel_c).is_file():
                        queue.append(str(rel_c))
                    break

    # Preserve dirty-workspace safety copy without modifying /workspace
    for rel in [
        "server/lib/aiChatService.js",
        "server/lib/orchestratorBridge.js",
    ]:
        src = Path("/workspace") / rel
        if src.is_file():
            copy_file(src, WT / rel)
            decisions.append({
                "file": rel,
                "action": "copied_dirty_workspace_safety_text",
                "source": str(src),
                "sha256": sha256(WT / rel),
                "prior_versions": next(r["prior_version_count"] for r in INV if r["file"] == rel),
            })

    # productAi commercial hold before demo adapter
    product = WT / "server/lib/productAi.js"
    text = product.read_text()
    needle = "async function enrichProduct(input, options = {}) {\n  const language = options.language || \"de\";"
    insert = '''async function enrichProduct(input, options = {}) {
  const action = String(input?.action || options.action || "");
  if (/\\b(ORDER|PAYMENT|STOCK_BUY|PURCHASE|SALES|CHECKOUT|PAY)\\b/i.test(action)) {
    return {
      ok: false,
      code: "HUMAN_GATE_REQUIRED",
      commercial: true,
      executed: false,
      demo: true,
      live: false,
      purchaseStarted: false,
      orderStarted: false,
      paymentStarted: false,
    };
  }
  const language = options.language || "de";'''
    if needle not in text:
        raise SystemExit("productAi enrichProduct signature not found")
    product.write_text(text.replace(needle, insert, 1))

    # Existing approval tests must supply a verified human identity.
    # Denial cases stay unchanged.
    replacements = {
        'actorId: "human" }': 'actorId: "human", humanActorId: "ops.lead.1" }',
        'actorId: "operator" }': 'actorId: "operator", humanActorId: "ops.lead.1" }',
    }
    patched_tests = []
    for path in (WT / "server/__tests__").glob("*.mjs"):
        original = path.read_text()
        updated = original
        for old, new in replacements.items():
            updated = updated.replace(old, new)
        if updated != original:
            path.write_text(updated)
            patched_tests.append(path.name)

    # isolated node_modules symlink, no package install
    nm = WT / "node_modules"
    if not nm.exists():
        nm.symlink_to("/tmp/buzzard-safe-forward-c293/node_modules")
    snm = WT / "server/node_modules"
    src_snm = Path("/tmp/buzzard-safe-forward-c293/server/node_modules")
    if src_snm.exists() and not snm.exists():
        snm.symlink_to(src_snm)

    manifest = {
        "worktree": str(WT),
        "base_commit": "074c7925220dae0dace368518d9439d268542848",
        "decisions": decisions,
        "dependencies": dep_rows,
        "sinan_copied": copied_sinan,
        "patched_tests": patched_tests,
        "counts": {
            "files": len(INV),
            "integrated_present": sum(1 for r in INV if (WT / r["file"]).is_file()),
            "still_missing": [r["file"] for r in INV if not (WT / r["file"]).is_file()],
        },
    }
    (WT / "integration-manifest.json").write_text(json.dumps(manifest, indent=2))
    print(json.dumps(manifest["counts"], indent=2))
    print("sinan copied", len(copied_sinan))
    print("patched tests", patched_tests)


if __name__ == "__main__":
    main()
