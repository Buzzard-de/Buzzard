"use client";

import { useEffect, type ReactNode } from "react";
import { getCategoryById, getCategoryLabel } from "@/lib/categories";
import { kfzLabel } from "@/lib/categories/kfz-labels";
import { useLocale } from "@/lib/i18n/context";

export function Tx({ k, vars }: { k: string; vars?: Record<string, string | number> }) {
  const { t } = useLocale();
  let text = t(k);
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return <>{text}</>;
}

export function BreadcrumbNav({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  return (
    <nav className="page-hero-breadcrumb" aria-label={t("category.breadcrumb")}>
      {children}
    </nav>
  );
}

export function CategoryDocumentMeta({ id, crumbIds }: { id: string; crumbIds: string[] }) {
  const { locale, t } = useLocale();
  const category = getCategoryById(id);
  useEffect(() => {
    if (!category) return;
    const name = getCategoryLabel(category, locale);
    const description = t("category.metaDescription").replaceAll("{name}", name);
    document.title = `${name} – Buzzard24`;
    let meta = document.head.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", description);
    const setProperty = (property: string, content: string) => {
      let el = document.head.querySelector(`meta[property="${property}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute("property", property);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };
    setProperty("og:title", `${name} – Buzzard24`);
    setProperty("og:description", description);
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(script.textContent || "");
        const nodes = Array.isArray(data) ? data : [data];
        let changed = false;
        for (const node of nodes) {
          if (node["@type"] === "CollectionPage") {
            node.name = name;
            node.description = description;
            changed = true;
          }
          if (node["@type"] === "BreadcrumbList" && Array.isArray(node.itemListElement)) {
            if (node.itemListElement[0]) node.itemListElement[0].name = t("category.home");
            crumbIds.forEach((crumbId, index) => {
              const crumb = getCategoryById(crumbId);
              const item = node.itemListElement[index + 1];
              if (crumb && item) item.name = getCategoryLabel(crumb, locale);
            });
            changed = true;
          }
        }
        if (changed) script.textContent = JSON.stringify(Array.isArray(data) ? nodes : nodes[0]);
      } catch {
        /* leave untouched structured data */
      }
    }
  }, [category, crumbIds, locale, t]);
  return null;
}

export function CategoryName({ id }: { id: string }) {
  const { locale } = useLocale();
  const category = getCategoryById(id);
  if (!category) return null;
  return <>{getCategoryLabel(category, locale)}</>;
}

export function KfzName({ name }: { name: string }) {
  const { locale } = useLocale();
  const label = kfzLabel(name, locale);
  return <>{label}</>;
}

export function KfzDocumentMeta({ name, code }: { name: string; code: string }) {
  const { locale, t } = useLocale();
  useEffect(() => {
    const label = kfzLabel(name, locale) || code;
    const nextTitle = `${label} – Buzzard24`;
    const description = t("category.metaKfz").replaceAll("{name}", label);
    const apply = () => {
      document.title = nextTitle;
      let meta = document.head.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "description");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", description);
    };
    apply();
    const titleNode = document.querySelector("title");
    const observer = titleNode
      ? new MutationObserver(() => {
          if (document.title !== nextTitle) apply();
        })
      : null;
    observer?.observe(titleNode!, { childList: true, characterData: true, subtree: true });
    const timer = window.setTimeout(apply, 50);
    return () => {
      observer?.disconnect();
      window.clearTimeout(timer);
    };
  }, [name, code, locale, t]);
  return null;
}
