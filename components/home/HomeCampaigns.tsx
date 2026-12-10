"use client";

import Link from "next/link";
import ProductSvg from "@/components/ProductSvg";
import { useLocale } from "@/lib/i18n/context";
import { homeCampaigns } from "@/lib/navigation/home-config";

const campaignCopy: Record<string, { tag: string; title: string }> = {
  "camp-1": { tag: "home.camp1Tag", title: "home.camp1Title" },
  "camp-2": { tag: "home.camp2Tag", title: "home.camp2Title" },
  "camp-3": { tag: "home.camp3Tag", title: "home.camp3Title" },
};

export default function HomeCampaigns() {
  const { t } = useLocale();

  return (
    <section className="home-section home-campaigns" aria-labelledby="home-campaigns-title">
      <div className="home-section-head">
        <h2 id="home-campaigns-title">{t("home.campaigns")}</h2>
      </div>
      <div className="home-campaign-grid">
        {homeCampaigns.map((camp) => {
          const copy = campaignCopy[camp.id];
          return (
            <Link key={camp.id} href={camp.href} className="home-campaign-card">
              <div className="home-campaign-visual">
                <ProductSvg imageKey={camp.imageKey} />
              </div>
              <div className="home-campaign-body">
                <span className="home-campaign-tag">{copy ? t(copy.tag) : camp.tag}</span>
                <strong>{copy ? t(copy.title) : camp.title}</strong>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
