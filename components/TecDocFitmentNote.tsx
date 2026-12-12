"use client";

import { useLocale } from "@/lib/i18n/context";

interface TecDocFitmentNoteProps {
  sku: string;
}

/**
 * TecDoc has no live account on this storefront.
 * The note stays visible so a mock adapter is not presented as a fitment check.
 */
export default function TecDocFitmentNote({ sku }: TecDocFitmentNoteProps) {
  const { t } = useLocale();
  return (
    <p className="product-fitment-note" data-sku={sku}>
      {t("product.tecdocNotLive")}
    </p>
  );
}
