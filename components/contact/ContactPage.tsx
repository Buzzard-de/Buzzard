"use client";

import Link from "next/link";
import { useEffect } from "react";
import ContactForm from "@/components/ContactForm";
import { CatalogModeNotice } from "@/components/LegalPageShell";
import { useLocale } from "@/lib/i18n/context";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL } from "@/lib/site/contact";

export default function ContactPage() {
  const { t } = useLocale();

  useEffect(() => {
    const apply = () => {
      document.title = t("help.contact");
      const meta = document.head.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", t("help.contactText"));
    };
    apply();
    const timer = window.setTimeout(apply, 0);
    return () => window.clearTimeout(timer);
  }, [t]);

  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner">
          <nav className="page-hero-breadcrumb" aria-label={t("category.breadcrumb")}>
            <Link href="/">{t("category.home")}</Link> <span>/</span> <span>{t("help.contact")}</span>
          </nav>
          <h1>{t("help.contact")}</h1>
          <p>{t("help.contactText")}</p>
        </div>
      </section>
      <div className="subpage-content">
        <CatalogModeNotice />

        <section>
          <h2>{t("help.supportQ")}</h2>
          <p>
            <a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE_DISPLAY}</a>
            <br />
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <br />
            <Link href="/hilfe/">{t("help.title")}</Link>
            {" · "}
            <Link href="/impressum/">{t("help.imprint")}</Link>
          </p>
        </section>

        <section id="kontakt" className="contact-form">
          <h2>{t("help.contact")}</h2>
          <p>{t("help.contactText")}</p>
          <ContactForm />
        </section>
      </div>
    </>
  );
}
