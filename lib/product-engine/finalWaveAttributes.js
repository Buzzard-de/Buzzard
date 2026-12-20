const ATTRIBUTE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

const CATEGORY_ATTRIBUTE_SCHEMA = {
  "cat-05-01": ["viscosity", "capacity", "acea", "api"],
  "cat-05-02": ["width", "aspectRatio", "rimDiameter", "loadIndex", "speedRating", "season"],
  "cat-05-03": ["diameter", "thickness", "axlePosition"],
  "cat-05-07": ["capacityAh", "voltage", "terminalType"],
};

function isValidAttributeKey(key) {
  return ATTRIBUTE_KEY_PATTERN.test(String(key || "").trim());
}

function isValidAttributeValue(value) {
  if (value === null) return true;
  if (typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  return false;
}

function getProductAttributes(product) {
  return { ...(product.technicalData || {}) };
}

function setProductAttributes(product, attributes) {
  const errors = [];
  const nextData = { ...(product.technicalData || {}) };
  for (const [key, value] of Object.entries(attributes || {})) {
    if (!isValidAttributeKey(key)) {
      errors.push(`ATTRIBUTE_KEY_INVALID:${key}`);
      continue;
    }
    if (!isValidAttributeValue(value)) {
      errors.push(`ATTRIBUTE_VALUE_INVALID:${key}`);
      continue;
    }
    nextData[key] = value;
  }
  if (errors.length) {
    return { product, ok: false, errors };
  }
  return {
    ok: true,
    errors: [],
    product: {
      ...product,
      technicalData: nextData,
      updatedAt: new Date().toISOString(),
    },
  };
}

function validateProductAttributes(product) {
  const errors = [];
  const warnings = [];
  const data = product?.technicalData || {};

  for (const [key, value] of Object.entries(data)) {
    if (!isValidAttributeKey(key)) {
      errors.push({
        field: `technicalData.${key}`,
        code: "ATTRIBUTE_KEY_INVALID",
        message: `Attribute key ${key} is invalid`,
      });
    }
    if (!isValidAttributeValue(value)) {
      errors.push({
        field: `technicalData.${key}`,
        code: "ATTRIBUTE_VALUE_INVALID",
        message: `Attribute ${key} must be a string, number, boolean, or null`,
      });
    }
    if (typeof value === "number" && value < 0 && /diameter|width|weight|capacity|voltage/i.test(key)) {
      errors.push({
        field: `technicalData.${key}`,
        code: "ATTRIBUTE_NEGATIVE",
        message: `Attribute ${key} cannot be negative`,
      });
    }
  }

  const required = CATEGORY_ATTRIBUTE_SCHEMA[product.categoryId] || [];
  for (const attr of required) {
    const value = data[attr];
    if (value === undefined || value === null || value === "") {
      warnings.push({
        field: `technicalData.${attr}`,
        code: "ATTRIBUTE_MISSING",
        message: `Recommended attribute ${attr} is missing for ${product.categoryId}`,
      });
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

module.exports = {
  CATEGORY_ATTRIBUTE_SCHEMA,
  isValidAttributeKey,
  isValidAttributeValue,
  getProductAttributes,
  setProductAttributes,
  validateProductAttributes,
};
