"use client";

import Link from "next/link";
import CategoryIcon from "./CategoryIcon";
import { useLocale } from "@/lib/i18n/context";
import { isSalesEnabled } from "@/lib/shop/mode";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "@/lib/site/contact";

const catalogBadges = [
  { key: "service.wide", icon: "star" },
  { key: "service.info", icon: "box" },
  { key: "service.reach", icon: "phone" },
  { key: "service.advice", icon: "shield" },
] as const;

const salesBadges = [
  { key: "service.brands", icon: "star" },
  { key: "service.delivery", icon: "truck" },
  { key: "service.shipping", icon: "box" },
  { key: "service.payment", icon: "shield" },
] as const;

export default function ServiceBar() {
  const { t } = useLocale();
  const badges = isSalesEnabled() ? salesBadges : catalogBadges;

  return (
    <section className="service-bar" aria-label={t("service.aria")}>
      <div className="service-trust-row" aria-label={t("service.benefits")}>
        {badges.map((badge) => (
          <div key={badge.key} className="service-trust-item">
            <CategoryIcon name={badge.icon} size={20} />
            <span>{t(badge.key)}</span>
          </div>
        ))}
      </div>
      <div className="service-bar-inner">
        <div className="service-item">
          <CategoryIcon name="phone" size={28} />
          <div>
            <strong>{t("service.customer")}</strong>
            <span>{CONTACT_PHONE_DISPLAY}</span>
          </div>
        </div>
        <div className="service-item">
          <CategoryIcon name="mail" size={28} />
          <div>
            <strong>{t("service.email")}</strong>
            <span>{CONTACT_EMAIL}</span>
          </div>
        </div>
        <Link href="/hilfe/#faq" className="service-item">
          <CategoryIcon name="return" size={28} />
          <div>
            <strong>{t("service.help")}</strong>
            <span>/hilfe/</span>
          </div>
        </Link>
        <Link href="/datenschutz/" className="service-item">
          <CategoryIcon name="lock" size={28} />
          <div>
            <strong>{t("service.privacy")}</strong>
            <span>{t("service.privacyHint")}</span>
          </div>
        </Link>
      </div>
    </section>
  );
}
