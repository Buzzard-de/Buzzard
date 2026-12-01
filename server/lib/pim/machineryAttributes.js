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
  if (attrs.power_kw != null && attrs.power_kw !== "") {
    const power = Number(attrs.power_kw);
    if (!Number.isFinite(power) || power < 0) issues.push("MACHINERY_POWER_INVALID");
  }
  for (const key of ["hitch", "drive"]) {
    if (attrs[key] == null || attrs[key] === "") continue;
    if (PLACEHOLDER.test(String(attrs[key]).trim())) issues.push("MACHINERY_PLACEHOLDER");
  }
  return { applicable: true, ok: issues.length === 0, issues, categoryId, idsChanged: false };
}

module.exports = { validateMachineryAttributes };
