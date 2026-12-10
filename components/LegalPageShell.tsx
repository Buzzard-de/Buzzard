"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/context";

interface LegalPageShellProps {
  title: string;
  description: string;
  breadcrumb: string;
  binding?: boolean;
  children: React.ReactNode;
}

export function LegalBindingNotice() {
  const { t } = useLocale();
  return <p className="legal-catalog-notice">{t("legalNotice.binding")}</p>;
}

export function CatalogModeNotice() {
  const { t } = useLocale();
  return (
    <p className="legal-catalog-notice">
      <strong>{t("legalNotice.catalogStrong")}</strong> {t("legalNotice.catalogBody")}{" "}
      <Link href="/hilfe/#kontakt">{t("legalNotice.contactForm")}</Link>
    </p>
  );
}

export function catalogModeNotice() {
  return <CatalogModeNotice />;
}

/** @deprecated Use catalogModeNotice */
export const legalStubNotice = catalogModeNotice;

export function StatutoryHero({ title, description, breadcrumb }: { title: string; description: string; breadcrumb: string }) {
  const { t } = useLocale();
  return (
    <section className="page-hero">
      <div className="page-hero-inner">
        <nav className="page-hero-breadcrumb" aria-label={t("category.breadcrumb")}>
          <Link href="/">{t("category.home")}</Link> <span>/</span> <span>{breadcrumb}</span>
        </nav>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </section>
  );
}

export function LegalPageShell({ title, description, breadcrumb, binding = false, children }: LegalPageShellProps) {
  const { t } = useLocale();
  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner">
          <nav className="page-hero-breadcrumb" aria-label={t("category.breadcrumb")}>
            <Link href="/">{t("category.home")}</Link> <span>/</span> <span>{breadcrumb}</span>
          </nav>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </section>
      <div className="subpage-content">
        {binding ? <LegalBindingNotice /> : null}
        {children}
      </div>
    </>
  );
}
