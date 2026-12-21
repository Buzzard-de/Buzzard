const path = module.require("path");

const catalog = module.require(path.join(__dirname, "..", "..", "data", "buzzard_categories.json"));

const byId = new Map();
const parentById = new Map();

function indexTree(nodes, parentId) {
  for (const node of nodes || []) {
    byId.set(node.id, node);
    if (parentId) parentById.set(node.id, parentId);
    if (node.children?.length) indexTree(node.children, node.id);
  }
}

indexTree(catalog.categories || []);

function isKnownProductCategory(categoryId) {
  const id = String(categoryId ?? "").trim();
  return Boolean(id && byId.has(id));
}

function isCategoryOrDescendant(categoryId, ancestorId) {
  if (categoryId === ancestorId) return true;
  let current = parentById.get(categoryId);
  while (current) {
    if (current === ancestorId) return true;
    current = parentById.get(current);
  }
  return false;
}

function categoriesShareLineage(categoryId, relatedId) {
  if (!categoryId || !relatedId) return false;
  if (categoryId === relatedId) return true;
  return isCategoryOrDescendant(relatedId, categoryId) || isCategoryOrDescendant(categoryId, relatedId);
}

function validateProductCategoryAssignment(categoryId, subcategoryId) {
  const errors = [];
  const warnings = [];
  const category = String(categoryId ?? "").trim();
  const subcategory = String(subcategoryId ?? "").trim();

  if (!category) {
    errors.push({ field: "categoryId", code: "CATEGORY_MISSING", message: "Category is required" });
    return { valid: false, errors, warnings };
  }

  if (!isKnownProductCategory(category)) {
    warnings.push({
      field: "categoryId",
      code: "CATEGORY_UNKNOWN",
      message: `Category ${category} is not in the local catalog`,
    });
  }

  if (subcategory) {
    if (!isKnownProductCategory(subcategory)) {
      warnings.push({
        field: "subcategoryId",
        code: "SUBCATEGORY_UNKNOWN",
        message: `Subcategory ${subcategory} is not in the local catalog`,
      });
    } else if (isKnownProductCategory(category) && !categoriesShareLineage(category, subcategory)) {
      errors.push({
        field: "subcategoryId",
        code: "CATEGORY_LINEAGE_MISMATCH",
        message: "Subcategory must share a catalog lineage with categoryId",
      });
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

function assignProductCategory(product, categoryId, subcategoryId) {
  const validation = validateProductCategoryAssignment(categoryId, subcategoryId);
  if (!validation.valid) return { product, validation };
  return {
    product: {
      ...product,
      categoryId: String(categoryId).trim(),
      subcategoryId: subcategoryId ? String(subcategoryId).trim() : undefined,
      productType: String(categoryId).trim().startsWith("cat-05") ? "automotive" : product.productType || "general",
      updatedAt: new Date().toISOString(),
    },
    validation,
  };
}

module.exports = {
  isKnownProductCategory,
  categoriesShareLineage,
  validateProductCategoryAssignment,
  assignProductCategory,
};
