import type { BuzzardLocale } from "@/lib/i18n/types";
import { translate } from "@/lib/i18n/translations";

const KEYS: Record<string, string> = {
  durchmesser: "product.attr.diameter",
  material: "product.attr.material",
  achse: "product.attr.axle",
  oem_referenz: "product.attr.oem",
};

const VALUES: Record<string, string> = {
  Vorderachse: "product.attrValue.frontAxle",
  "Gusseisen verzinkt": "product.attrValue.castIron",
  "OEM-kompatibel": "product.attrValue.oemCompatible",
  "Compatible OEM": "product.attrValue.compatibleOem",
};

export function displayAttributeKey(key: string, locale: BuzzardLocale): string | null {
  if (key === "image_key") return null;
  const path = KEYS[key];
  return path ? translate(locale, path) : key;
}

export function displayAttributeValue(value: string, locale: BuzzardLocale): string {
  const path = VALUES[value];
  return path ? translate(locale, path) : value;
}
