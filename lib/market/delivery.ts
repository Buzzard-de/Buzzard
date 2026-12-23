import { getShippingCoverage } from "./shipping";

export function getDeliveryEstimate(countryCode: string): string {
  const coverage = getShippingCoverage(countryCode);
  if (!coverage.liveCarrier || coverage.deliveryPromise !== true || coverage.deliveryCalculationBlocked) {
    return "UNKNOWN";
  }
  return "UNKNOWN";
}
