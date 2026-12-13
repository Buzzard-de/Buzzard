"use client";

import { useEffect, useState } from "react";
import { fetchApiHealth, type ApiHealthState } from "@/lib/api/health";
import { isApiConfigured } from "@/lib/api/config";
import { useLocale } from "@/lib/i18n/context";

const DISMISS_KEY = "buzzard_storefront_api_banner_dismissed";

export default function StorefrontApiBanner() {
  const { t } = useLocale();
  const [state, setState] = useState<ApiHealthState>("checking");
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  useEffect(() => {
    if (!isApiConfigured()) {
      setState("unconfigured");
      return;
    }

    let cancelled = false;
    fetchApiHealth().then((snapshot) => {
      if (!cancelled) setState(snapshot.state);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (dismissed || state === "checking" || state === "live" || state === "unconfigured") {
    return null;
  }

  return (
    <div className="storefront-api-banner" role="status">
      <p>
        <strong>{t("storefrontBanner.strong")}</strong> {t("storefrontBanner.body")}
      </p>
      <button type="button" className="storefront-api-banner-dismiss" onClick={dismiss} aria-label={t("storefrontBanner.dismiss")}>
        ×
      </button>
    </div>
  );
}
