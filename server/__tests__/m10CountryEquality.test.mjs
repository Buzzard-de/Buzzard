import { describe, it, expect } from "vitest";
import { readCountryEquality, readMarketRouteClass } from "../../lib/market/countries.ts";

describe("M10 read-only country equality", () => {
  it("classifies DE / DE as SAME", () => {
    expect(readCountryEquality("DE", "DE")).toEqual({
      equality: "SAME",
      marketCountry: "DE",
      shippingCountry: "DE",
    });
  });

  it("classifies de / DE as SAME", () => {
    expect(readCountryEquality("de", "DE")).toEqual({
      equality: "SAME",
      marketCountry: "DE",
      shippingCountry: "DE",
    });
  });

  it("classifies DE / AT and AT / DE as DIFFERENT", () => {
    expect(readCountryEquality("DE", "AT")).toEqual({
      equality: "DIFFERENT",
      marketCountry: "DE",
      shippingCountry: "AT",
    });
    expect(readCountryEquality("AT", "DE")).toEqual({
      equality: "DIFFERENT",
      marketCountry: "AT",
      shippingCountry: "DE",
    });
  });

  it("does not treat de-DE or DE-DE as a country", () => {
    expect(readCountryEquality("de-DE", "DE")).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: "DE",
    });
    expect(readCountryEquality("DE-DE", "AT")).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: "AT",
    });
  });

  it("classifies EL / GR and AR / DE as NOT_COUNTRY", () => {
    expect(readCountryEquality("EL", "GR")).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: "GR",
    });
    expect(readCountryEquality("AR", "DE")).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: "DE",
    });
  });

  it("classifies empty, null, undefined, and numbers as NOT_COUNTRY without assigning DE", () => {
    expect(readCountryEquality("", "DE")).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: "DE",
    });
    expect(readCountryEquality(null, null)).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: null,
    });
    expect(readCountryEquality(undefined, undefined)).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: null,
    });
    expect(readCountryEquality(49, "AT")).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: "AT",
    });
  });

  it("does not mutate its inputs", () => {
    const market = " de ";
    const shipping = " at ";
    expect(readCountryEquality(market, shipping)).toEqual({
      equality: "DIFFERENT",
      marketCountry: "DE",
      shippingCountry: "AT",
    });
    expect(market).toBe(" de ");
    expect(shipping).toBe(" at ");

    const boxedMarket = { code: "DE" };
    const boxedShipping = { code: "AT" };
    const marketBefore = JSON.stringify(boxedMarket);
    const shippingBefore = JSON.stringify(boxedShipping);
    expect(readCountryEquality(boxedMarket, boxedShipping)).toEqual({
      equality: "NOT_COUNTRY",
      marketCountry: null,
      shippingCountry: null,
    });
    expect(JSON.stringify(boxedMarket)).toBe(marketBefore);
    expect(JSON.stringify(boxedShipping)).toBe(shippingBefore);
  });

  it("keeps readMarketRouteClass DE / AT as CROSS_BORDER", () => {
    expect(readMarketRouteClass("DE", "AT")).toEqual({
      routeClass: "CROSS_BORDER",
      originCountry: "DE",
      destinationCountry: "AT",
    });
  });
});
