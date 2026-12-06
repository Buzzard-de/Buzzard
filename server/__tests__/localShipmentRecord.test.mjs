import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createShipmentStore, recordShipment, customerTrackingView } = require("../lib/logistics/localShipmentRecord.js");

const PARCEL = { weightKg: 2.5, lengthCm: 30, widthCm: 20, heightCm: 10 };

function store() {
  return createShipmentStore({ dbPath: `/tmp/buzzard-test-sqlite/local-ship-${Date.now()}-${Math.random().toString(16).slice(2)}.sqlite` });
}

describe("local shipment record", () => {
  it("records a DHL parcel without a rate, label, or tracking number", () => {
    const db = store();
    const shipment = recordShipment(db, {
      orderId: "ord_ship1",
      carrier: "DHL",
      origin: { country: "DE", postalCode: "10115" },
      destination: { country: "DE", postalCode: "80331" },
      parcel: PARCEL,
    });
    expect(shipment.ok).toBe(true);
    expect(shipment.shipmentId.startsWith("shp_")).toBe(true);
    expect(shipment.orderId).toBe("ord_ship1");
    expect(shipment.status).toBe("WAITING_CARRIER");
    expect(shipment.deliveryCost).toMatchObject({ amount: null, code: "CARRIER_ACCOUNT_REQUIRED", liveRate: false });
    expect(shipment.trackingNumber).toBeNull();
    expect(shipment.labelPurchased).toBe(false);
    expect(shipment.liveShipment).toBe(false);
    expect(shipment.events.map((event) => event.type)).toEqual(["SHIPMENT_RECORDED"]);
    expect(recordShipment(db, {
      orderId: "ord_ship1",
      carrier: "dhl",
      origin: { country: "DE", postalCode: "10115" },
      destination: { country: "DE", postalCode: "80331" },
      parcel: PARCEL,
    }).duplicate).toBe(true);

    const view = customerTrackingView(db, shipment.shipmentId);
    expect(view.trackingNumber).toBeNull();
    expect(view.liveTracking).toBe(false);
    expect(view.status).toBe("WAITING_CARRIER");
    expect(view.events.every((event) => event.live === false)).toBe(true);
  });

  it("rejects a bad parcel, an unknown carrier, and Hermes outside its countries", () => {
    const db = store();
    expect(recordShipment(db, {
      orderId: "ord_ship2",
      carrier: "DHL",
      origin: { country: "DE", postalCode: "10115" },
      destination: { country: "DE", postalCode: "80331" },
      parcel: { ...PARCEL, weightKg: 0 },
    }).code).toBe("INVALID_WEIGHT");
    expect(recordShipment(db, {
      orderId: "ord_ship2",
      carrier: "FedEx",
      origin: { country: "DE", postalCode: "10115" },
      destination: { country: "DE", postalCode: "80331" },
      parcel: PARCEL,
    }).code).toBe("UNSUPPORTED_CARRIER");
    const hermes = recordShipment(db, {
      orderId: "ord_ship2",
      carrier: "Hermes",
      origin: { country: "DE", postalCode: "10115" },
      destination: { country: "FR", postalCode: "75001" },
      parcel: PARCEL,
    });
    expect(hermes.code).toBe("CARRIER_UNAVAILABLE");
    expect(hermes.trackingNumber).toBeNull();
    expect(hermes.liveRate).toBe(false);
  });
});
