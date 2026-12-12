"use client";

import { useLocale } from "@/lib/i18n/context";
import HomeCategoryDiscovery from "./home/HomeCategoryDiscovery";
import HomePhoneGermanyBackground from "./home/HomePhoneGermanyBackground";
import HomeNewsletter from "./home/HomeNewsletter";
import HomeTrustReviews from "./home/HomeTrustReviews";
import HomeLayout from "./HomeLayout";
import ServiceBar from "./ServiceBar";
import BuzzardServices from "./storefront/BuzzardServices";
import MobileHomeCategoryRail from "./mobile/MobileHomeCategoryRail";
import MobileLocaleMarketBar from "./mobile/MobileLocaleMarketBar";
import MobileSearch from "./mobile/MobileSearch";

/**
 * One homepage content tree for every viewport.
 * Hero and category content stay canonical across viewports.
 * Phone-only controls add navigation chrome without a second homepage data source.
 * Do not mount a second phone-only homepage with its own hero/trust/category data.
 */
export default function HomePageContent() {
  const { t } = useLocale();

  return (
    <div className="home-page home-page-canonical">
      <h1 className="home-page-heading">{t("hero.title")}</h1>
      <div className="home-phone-layout">
        <HomePhoneGermanyBackground />
        <MobileHomeCategoryRail />
        <div className="home-phone-main">
          <div className="buzzard-mobile-only home-phone-controls">
            <MobileLocaleMarketBar />
            <MobileSearch />
          </div>
          <HomeCategoryDiscovery />
        </div>
      </div>
      <div className="buzzard-desktop-chrome">
        <HomeLayout />
        <HomeTrustReviews />
        <BuzzardServices />
        <HomeNewsletter />
        <ServiceBar />
      </div>
    </div>
  );
}
