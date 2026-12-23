import type { BuzzardLocale } from "./types";
import type { TranslationTree } from "./types-catalog";
import { catalog as de } from "./locales/de";
import { catalog as en } from "./locales/en";
import { catalog as tr } from "./locales/tr";
import { catalog as ar } from "./locales/ar";
import { messageCatalogs } from "./locales/messages";

export type { TranslationTree };

const catalogs: Record<BuzzardLocale, TranslationTree> = {
  de,
  en,
  tr,
  ar,
  bg: messageCatalogs.bg,
  bs: messageCatalogs.bs,
  cs: messageCatalogs.cs,
  da: messageCatalogs.da,
  el: messageCatalogs.el,
  es: messageCatalogs.es,
  et: messageCatalogs.et,
  fi: messageCatalogs.fi,
  fr: messageCatalogs.fr,
  ga: messageCatalogs.ga,
  hr: messageCatalogs.hr,
  hu: messageCatalogs.hu,
  it: messageCatalogs.it,
  lt: messageCatalogs.lt,
  lv: messageCatalogs.lv,
  lb: messageCatalogs.lb,
  mk: messageCatalogs.mk,
  mt: messageCatalogs.mt,
  nl: messageCatalogs.nl,
  no: messageCatalogs.no,
  pl: messageCatalogs.pl,
  pt: messageCatalogs.pt,
  ro: messageCatalogs.ro,
  sk: messageCatalogs.sk,
  sl: messageCatalogs.sl,
  sq: messageCatalogs.sq,
  sr: messageCatalogs.sr,
  sv: messageCatalogs.sv,
  uk: messageCatalogs.uk,
};

const missingKeys = new Set<string>();

function resolve(tree: TranslationTree, key: string): string | undefined {
  const parts = key.split(".");
  let node: string | TranslationTree | undefined = tree;
  for (const part of parts) {
    if (!node || typeof node === "string") return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

export function translate(locale: BuzzardLocale, key: string): string {
  const value = resolve(catalogs[locale], key);
  if (value) return value;

  if (process.env.NODE_ENV === "development" && !missingKeys.has(`${locale}:${key}`)) {
    missingKeys.add(`${locale}:${key}`);
    console.warn(`[i18n] missing translation key: ${key} (${locale})`);
  }
  return "\u2026";
}

export function getCatalog(locale: BuzzardLocale): TranslationTree {
  return catalogs[locale];
}

export { catalogs };
