"use client";

import Link from "next/link";
import { useEffect } from "react";
import ContactForm from "@/components/ContactForm";
import { CatalogModeNotice } from "@/components/LegalPageShell";
import { useLocale } from "@/lib/i18n/context";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL } from "@/lib/site/contact";

export default function HelpPage() {
  const { t } = useLocale();

  useEffect(() => {
    const apply = () => {
      document.title = t("help.metaTitle");
      const meta = document.head.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", t("help.metaDescription"));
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
            <Link href="/">{t("category.home")}</Link> <span>/</span> <span>{t("help.breadcrumb")}</span>
          </nav>
          <h1>{t("help.title")}</h1>
          <p>{t("help.description")}</p>
        </div>
      </section>
      <div className="subpage-content">
        <CatalogModeNotice />

        <section id="faq">
          <h2>{t("help.faq")}</h2>
          <h3>{t("help.orderQ")}</h3>
          <p>{t("help.orderA")}</p>
          <h3>{t("help.priceQ")}</h3>
          <p>{t("help.priceA")}</p>
          <h3>{t("help.accountQ")}</h3>
          <p>{t("help.accountA")}</p>
          <h3>{t("help.supportQ")}</h3>
          <p>
            <a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE_DISPLAY}</a>
            <br />
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <br />
            {t("help.supportForm")} <Link href="/impressum/">{t("help.imprint")}</Link>
            <br />
            {t("help.supportReply")}
          </p>
          <h3>{t("help.startQ")}</h3>
          <p>{t("help.startA")}</p>
        </section>

        <section>
          <h2>{t("help.more")}</h2>
          <ul>
            <li><Link href="/agb/">{t("help.terms")}</Link></li>
            <li><Link href="/versand/">{t("help.shipping")}</Link></li>
            <li><Link href="/widerruf/">{t("help.withdrawal")}</Link></li>
            <li><Link href="/datenschutz/">{t("help.privacy")}</Link></li>
            <li><Link href="/impressum/">{t("help.imprint")}</Link></li>
          </ul>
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
