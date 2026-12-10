"use client";

import { useEffect, useState } from "react";
import { useShop } from "@/lib/shop";
import { fetchTecDocCompatibility } from "@/lib/supplierHub/client";
import { isVehicleApiEnabled } from "@/lib/api/config";
import { useLocale } from "@/lib/i18n/context";

interface TecDocFitmentNoteProps {
  sku: string;
}

export default function TecDocFitmentNote({ sku }: TecDocFitmentNoteProps) {
  const { vehicle } = useShop();
  const { t } = useLocale();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicle?.vehicleId || !isVehicleApiEnabled() || !sku) {
      setMessage(null);
      return;
    }

    let cancelled = false;
    fetchTecDocCompatibility(sku)
      .then((rows) => {
        if (cancelled) return;
        const match = rows.some((row) => row.vehicle_id === vehicle.vehicleId);
        if (rows.length === 0) {
          setMessage(t("fitment.none"));
        } else if (match) {
          setMessage(t("fitment.match").replace("{vehicle}", `${vehicle.brand} ${vehicle.model}`));
        } else {
          setMessage(t("fitment.mismatch"));
        }
      })
      .catch(() => {
        if (!cancelled) setMessage(null);
      });

    return () => {
      cancelled = true;
    };
  }, [sku, t, vehicle]);

  if (!message) return null;

  return <p className="product-fitment-note">{message}</p>;
}
