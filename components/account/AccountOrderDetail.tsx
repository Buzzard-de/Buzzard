"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { orderLookupView } from "@/lib/account/orderLookup";
import { fetchAccountOrder } from "@/lib/account/client";
import type { CustomerOrder } from "@/lib/account/types";
import { useLocale } from "@/lib/i18n/context";
import type { Shipment } from "@/lib/logistics/types";
import { showPrices } from "@/lib/shop/mode";
import PriceLabel from "@/components/shop/PriceLabel";

function ShipmentCard({ shipment, t }: { shipment: Shipment; t: (key: string) => string }) {
  return (
    <article className="account-shipment">
      <header className="account-shipment-head">
        <strong>{t("logistics.shipment.title")} #{shipment.id.slice(-6)}</strong>
        <span className={`account-shipment-status status-${shipment.status}`}>
          {t(`logistics.shipment.status.${shipment.status}`)}
        </span>
      </header>
      <ul className="checkout-items">
        {(shipment.lines || []).map((line, idx) => (
          <li key={idx}>
            <span>{line.qty}× {line.name || line.sku}</span>
          </li>
        ))}
      </ul>
      {shipment.trackingNumber ? (
        <p className="account-tracking">
          {t("account.tracking")}: {shipment.carrier}{" "}
          {shipment.trackingUrl ? (
            <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">
              {shipment.trackingNumber}
            </a>
          ) : (
            shipment.trackingNumber
          )}
        </p>
      ) : (
        <p className="account-shipment-pending">{t("logistics.shipment.trackingPending")}</p>
      )}
    </article>
  );
}

function OrderDetailInner() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order") || "";
  const { t } = useLocale();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [lookup, setLookup] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    if (!orderNumber) return;
    let cancelled = false;
    setLookup("loading");
    fetchAccountOrder(orderNumber)
      .then((next) => {
        if (cancelled) return;
        setOrder(next);
        setLookup("ready");
      })
      .catch(() => {
        if (!cancelled) setLookup("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  const lookupView = orderLookupView(orderNumber, lookup, order);
  if (lookupView === "missing-number") return <p>{t("account.orderMissing")}</p>;
  if (lookupView === "loading") return <p>{t("account.orderLoading")}</p>;
  if (lookupView === "not-found" || !order) return <p>{t("checkout.orderNotFound")}</p>;

  const shipments = order.shipments || [];

  return (
    <div className="account-page">
      <Link href="/konto/bestellungen/" className="checkout-back-link">← {t("account.backOrders")}</Link>
      <h1>{order.orderNumber}</h1>
      <p>{t(`account.status.${order.status}`)} · {new Date(order.createdAt).toLocaleString("de-DE")}</p>
      <div className="account-panel">
        <ul className="checkout-items">
          {(order.lines || []).map((line, idx) => (
            <li key={idx}>
              <span>{line.qty}× {line.name}</span>
              {showPrices() ? <PriceLabel amount={line.lineTotal} /> : null}
            </li>
          ))}
        </ul>
        {showPrices() ? (
          <>
            <div className="cart-summary-row"><span>{t("cart.subtotal")}</span><PriceLabel amount={order.subtotal || 0} /></div>
            <div className="cart-summary-row"><span>{t("cart.shipping")}</span><PriceLabel amount={order.shipping || 0} /></div>
            <div className="cart-summary-row"><span>{t("cart.vat")}</span><PriceLabel amount={order.vatAmount || 0} /></div>
            <div className="cart-summary-row cart-summary-total"><span>{t("cart.total")}</span><PriceLabel amount={order.total} /></div>
          </>
        ) : null}
      </div>

      {shipments.length > 0 ? (
        <section className="account-shipments">
          <h2>{t("logistics.shipment.sectionTitle")}</h2>
          {shipments.map((shipment) => (
            <ShipmentCard key={shipment.id} shipment={shipment} t={t} />
          ))}
        </section>
      ) : order.trackingNumber ? (
        <p className="account-tracking">{t("account.tracking")}: {order.trackingCarrier} {order.trackingNumber}</p>
      ) : null}
    </div>
  );
}

export default function AccountOrderDetail() {
  return (
    <Suspense fallback={<div className="account-loading">…</div>}>
      <OrderDetailInner />
    </Suspense>
  );
}
