"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/lib/i18n/context";
import { fetchIntegrationStatus } from "@/lib/integrations/client";
import { fetchIntelligenceBridgeStatus } from "@/lib/api/intelligence";
import type { CommercialIntegrationStatus } from "@/lib/integrations/types";
import type { IntelligenceBridgeStatus } from "@/lib/api/intelligence";

function StatusBadge({ ready }: { ready: boolean }) {
  const { t } = useLocale();
  return (
    <strong className={ready ? "integration-status-ok" : "integration-status-pending"}>
      {ready ? t("admin.connected") : t("admin.configure")}
    </strong>
  );
}

export default function AdminIntegrationsPanel() {
  const { t } = useLocale();
  const [data, setData] = useState<CommercialIntegrationStatus | null>(null);
  const [intelligence, setIntelligence] = useState<IntelligenceBridgeStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchIntegrationStatus()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "integrations.requestFailed"));
    fetchIntelligenceBridgeStatus().then(setIntelligence);
  }, []);

  const groups: Array<[string, string, Record<string, boolean> | boolean | undefined]> = data
    ? [
        ["payments", "admin.payGroup", data.payments],
        ["carriers", "admin.carrierGroup", data.carriers],
        ["tax", "admin.taxGroup", { tax: Boolean(data.tax) }],
        ["fx", "admin.fxGroup", { fx: Boolean(data.fx) }],
        ["suppliers", "admin.supplierGroup", { supplier: Boolean(data.supplier) }],
        ["tecdoc", "admin.tecdocGroup", { tecdoc: Boolean(data.tecdoc) }],
      ]
    : [];

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <h1>{t("admin.integrationsTitle")}</h1>
        {data?.version && <span className="admin-note">API v{data.version}</span>}
      </div>

      <p className="admin-note">
        {t("admin.integrationsLead")}
      </p>

      {error && <p className="shop-modal-error">{error}</p>}

      {intelligence && (
        <section className="admin-panel integration-group">
          <h2>Intelligence Production Bridge</h2>
          <p className="admin-note">
            Verbindung zum Python Intelligence-Stack (Production MAX). Verkauf bleibt im Katalogmodus deaktiviert —
            Checkout-Routen antworten mit <code>sales_disabled</code>.
          </p>
          <div className="integration-row">
            <span>Bridge</span>
            <strong>{intelligence.bridge}</strong>
          </div>
          {intelligence.embedded && (
            <p className="admin-note">
              {t("admin.embeddedBridge")}
            </p>
          )}
          <div className="integration-row">
            <span>{t("admin.catalogMode")}</span>
            <StatusBadge ready={!intelligence.catalogMode} />
          </div>
          {intelligence.production?.readiness?.checks?.map((check) => (
            <div key={check.name} className="integration-row">
              <span>{check.name}</span>
              <strong>{check.status}</strong>
            </div>
          ))}
          {intelligence.shopBridge && !("error" in intelligence.shopBridge) && (
            <>
              <div className="integration-row">
                <span>Shop Bridge Sales Gate</span>
                <strong>{intelligence.shopBridge.sales_enabled ? "READY" : "BLOCKED"}</strong>
              </div>
              {intelligence.shopBridge.missing?.map((item) => (
                <div key={item} className="integration-row">
                  <span>fehlt: {item}</span>
                  <strong>BLOCKED</strong>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {data && (
        <div className="integration-groups">
          {groups.map(([id, titleKey, items]) => (
            <section key={id} className="admin-panel integration-group">
              <h2>{t(titleKey)}</h2>
              {items &&
                typeof items === "object" &&
                Object.entries(items).map(([name, ready]) => (
                  <div key={name} className="integration-row">
                    <span>{name}</span>
                    <StatusBadge ready={Boolean(ready)} />
                  </div>
                ))}
            </section>
          ))}

          {data.webhooks && (
            <section className="admin-panel integration-group">
              <h2>Webhooks</h2>
              <p className="admin-note">{data.webhooks.note}</p>
              <div className="integration-row">
                <span>{t("admin.signedWebhooks")}</span>
                <StatusBadge ready={Boolean(data.webhooks.configured)} />
              </div>
            </section>
          )}
        </div>
      )}

      <section className="admin-panel">
        <h2>{t("admin.nextSteps")}</h2>
        <ol className="admin-list">
          <li>{t("admin.nextCredentials")}</li>
          <li>{t("admin.nextWebhooks")}</li>
          <li>{t("admin.nextTax")}</li>
          <li>{t("admin.nextCarrier")}</li>
          <li>{t("admin.nextSupplier")}</li>
        </ol>
      </section>
    </div>
  );
}
