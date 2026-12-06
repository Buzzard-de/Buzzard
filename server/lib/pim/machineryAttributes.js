/**
 * Category-specific checks for the existing agricultural machinery tree.
 * Category ids are not renamed, retired, or invented here.
 */
const PLACEHOLDER = /^(mock|demo|test|n\/a|na|none)$/i;

function categoryIdOf(raw = {}) {
  return String(raw.buzzard_category || raw.taxonomy_category_id || raw.category_id || "").trim();
}

function validateMachineryAttributes(raw = {}) {
  const categoryId = categoryIdOf(raw);
  if (!categoryId.startsWith("cat-20")) {
    return { applicable: false, ok: true, issues: [], categoryId, idsChanged: false };
  }
  const attrs = raw.attributes && typeof raw.attributes === "object" ? raw.attributes : {};
  const issues = [];
  for (const key of ["power_kw", "pto_rpm", "working_width_m", "weight_kg"]) {
    if (attrs[key] == null || attrs[key] === "") continue;
    const value = Number(attrs[key]);
    if (!Number.isFinite(value) || value < 0) {
      issues.push(key === "power_kw" ? "MACHINERY_POWER_INVALID" : "MACHINERY_MEASURE_INVALID");
    }
  }
  for (const key of ["hitch", "drive"]) {
    if (attrs[key] == null || attrs[key] === "") continue;
    if (PLACEHOLDER.test(String(attrs[key]).trim())) issues.push("MACHINERY_PLACEHOLDER");
  }
  return { applicable: true, ok: issues.length === 0, issues, categoryId, idsChanged: false };
}

module.exports = { validateMachineryAttributes };
