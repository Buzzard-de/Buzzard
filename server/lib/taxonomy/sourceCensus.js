"use strict";

const fs = require("fs");
const path = require("path");

const SOURCES = Object.freeze([
  {
    id: "shop-l1",
    role: "storefront-menu",
    file: "data/buzzard_categories.json",
    countKey: "main_category_count",
  },
  {
    id: "master-48-de",
    role: "public-master",
    file: "data/taxonomy/buzzard_master_48_main_categories_de.json",
    countKey: "main_categories",
  },
  {
    id: "master-48-tr",
    role: "public-master",
    file: "data/taxonomy/buzzard_master_48_main_categories_tr.json",
    countKey: "main_categories",
  },
  {
    id: "master-50",
    role: "later-master",
    file: "data/taxonomy/buzzard_master_50_main_categories.json",
    countKey: "main_categories",
  },
]);

function readJson(root, rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

function codesOf(doc) {
  const rows = Array.isArray(doc.categories) ? doc.categories : [];
  return rows.filter((row) => row && row.code).map((row) => row.code);
}

function measure(root, spec) {
  const doc = readJson(root, spec.file);
  const rows = Array.isArray(doc.categories) ? doc.categories : [];
  const declared = doc[spec.countKey];
  const retired = Array.isArray(doc.retired_codes) ? doc.retired_codes : [];
  const codes = codesOf(doc);
  return {
    id: spec.id,
    role: spec.role,
    file: spec.file,
    declared,
    length: rows.length,
    declaredMatchesLength: declared === rows.length,
    retiredListed: retired,
    retiredInsideRows: retired.filter((code) => codes.includes(code)),
    codes,
  };
}

function census({ root = process.cwd() } = {}) {
  const sources = SOURCES.map((spec) => measure(root, spec));
  const byId = Object.fromEntries(sources.map((source) => [source.id, source]));
  const de = new Set(byId["master-48-de"].codes);
  const fifty = new Set(byId["master-50"].codes);
  const only48 = [...de].filter((code) => !fifty.has(code)).sort();
  const only50 = [...fifty].filter((code) => !de.has(code)).sort();
  const shop = readJson(root, "data/buzzard_categories.json");
  const rules = shop.rules || {};
  const countsAgree = sources.every((source) => source.declaredMatchesLength);
  return {
    ok: countsAgree,
    code: countsAgree ? "TAXONOMY_SOURCES_NAMED" : "TAXONOMY_COUNT_MISMATCH",
    collapsedToOneCount: false,
    catalogWrite: false,
    salesEnabled: false,
    sources: sources.map(({ codes, ...rest }) => rest),
    difference: {
      onlyOn48: only48,
      onlyOn50: only50,
      retiredOn50: byId["master-50"].retiredListed,
      retiredInside50Rows: byId["master-50"].retiredInsideRows,
    },
    shopRules: {
      masterTaxonomyL1: rules.master_taxonomy_l1 ?? null,
      shopL1: rules.master_taxonomy_shop_l1 ?? null,
    },
  };
}

module.exports = { census, SOURCES };
