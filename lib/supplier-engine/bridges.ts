/**
 * In-process identity bridges toward product, inventory, and order engines.
 * Reads public APIs only. Does not edit those engines.
 */

import {
  getProduct,
  getProductByEan,
  getProductBySku,
  listProducts,
} from "@/lib/product-engine";
import {
  getInventoryRecord,
  getStockRecord,
  listStockRecords,
  resolveFixtureProductId,
} from "@/lib/inventory-engine";
import { getManagedOrder, getOrder, getOrderByNumber, listAllOrders } from "@/lib/order-engine";
import { supplierFail, supplierOk, type SupplierEngineResult } from "./result";

export interface ProductIdentityBridge {
  found: boolean;
  productId?: string;
  sku?: string;
  ean?: string;
  supplierId?: string;
  supplierSku?: string;
  source: "productId" | "sku" | "ean" | "supplierSku" | "fixture" | "none";
}

export interface InventoryIdentityBridge {
  found: boolean;
  productId?: string;
  supplierId?: string;
  supplierOfferId?: string;
  quantity?: number;
  stockStatus?: string;
}

export interface OrderIdentityBridge {
  found: boolean;
  orderId?: string;
  orderNumber?: string;
  status?: string;
  supplierIds: string[];
  commercial: boolean;
}

function offerSku(product: { supplierOffers?: Array<{ supplierId: string; supplierSku?: string }> }, sku: string, supplierId?: string) {
  return (product.supplierOffers || []).find((offer) => {
    if (supplierId && offer.supplierId !== supplierId) return false;
    return String(offer.supplierSku || "") === sku;
  });
}

export function resolveSupplierProductIdentity(input: {
  productId?: string;
  sku?: string;
  ean?: string;
  supplierId?: string;
  supplierSku?: string;
}): SupplierEngineResult<ProductIdentityBridge> {
  if (input.productId) {
    const product = getProduct(input.productId);
    if (product) {
      return supplierOk(
        {
          found: true,
          productId: product.productId,
          sku: product.sku,
          ean: product.ean,
          supplierId: input.supplierId,
          supplierSku: input.supplierSku || input.sku,
          source: "productId",
        },
        "PRODUCT_IDENTITY_RESOLVED"
      );
    }
  }

  const sku = input.sku || input.supplierSku;
  if (sku) {
    const bySku = getProductBySku(sku);
    if (bySku) {
      return supplierOk(
        {
          found: true,
          productId: bySku.productId,
          sku: bySku.sku,
          ean: bySku.ean,
          supplierId: input.supplierId,
          supplierSku: sku,
          source: "sku",
        },
        "PRODUCT_IDENTITY_RESOLVED"
      );
    }

    const fixtureId = resolveFixtureProductId(sku);
    if (fixtureId) {
      const fixture = getProduct(fixtureId);
      if (fixture) {
        return supplierOk(
          {
            found: true,
            productId: fixture.productId,
            sku: fixture.sku,
            ean: fixture.ean,
            supplierId: input.supplierId,
            supplierSku: sku,
            source: "fixture",
          },
          "PRODUCT_IDENTITY_RESOLVED"
        );
      }
    }

    for (const product of listProducts()) {
      if (offerSku(product, sku, input.supplierId)) {
        return supplierOk(
          {
            found: true,
            productId: product.productId,
            sku: product.sku,
            ean: product.ean,
            supplierId: input.supplierId,
            supplierSku: sku,
            source: "supplierSku",
          },
          "PRODUCT_IDENTITY_RESOLVED"
        );
      }
    }
  }

  if (input.ean) {
    const byEan = getProductByEan(input.ean);
    if (byEan) {
      return supplierOk(
        {
          found: true,
          productId: byEan.productId,
          sku: byEan.sku,
          ean: byEan.ean,
          supplierId: input.supplierId,
          supplierSku: input.supplierSku || input.sku,
          source: "ean",
        },
        "PRODUCT_IDENTITY_RESOLVED"
      );
    }
  }

  return supplierOk(
    {
      found: false,
      supplierId: input.supplierId,
      supplierSku: input.supplierSku || input.sku,
      source: "none",
    },
    "PRODUCT_IDENTITY_UNRESOLVED"
  );
}

export function resolveSupplierInventoryIdentity(input: {
  productId?: string;
  supplierId: string;
  supplierSku?: string;
  supplierOfferId?: string;
}): SupplierEngineResult<InventoryIdentityBridge> {
  const product = resolveSupplierProductIdentity({
    productId: input.productId,
    sku: input.supplierSku,
    supplierId: input.supplierId,
    supplierSku: input.supplierSku,
  });
  const productId = input.productId || product.data?.productId;
  const offerId = input.supplierOfferId || input.supplierSku;
  if (!productId || !offerId) {
    return supplierOk(
      { found: false, supplierId: input.supplierId, supplierOfferId: offerId },
      "INVENTORY_IDENTITY_UNRESOLVED"
    );
  }

  const record =
    getStockRecord(productId, input.supplierId, offerId) ||
    listStockRecords({ productId, supplierId: input.supplierId }).find(
      (row) => row.supplierOfferId === offerId || row.supplierSku === input.supplierSku
    );

  if (!record) {
    const lookup = getInventoryRecord({
      productId,
      supplierId: input.supplierId,
      supplierOfferId: offerId,
    });
    if (!lookup.ok) {
      return supplierOk(
        {
          found: false,
          productId,
          supplierId: input.supplierId,
          supplierOfferId: offerId,
        },
        "INVENTORY_IDENTITY_UNRESOLVED"
      );
    }
  }

  const resolved = record || getStockRecord(productId, input.supplierId, offerId);
  if (!resolved) {
    return supplierOk(
      {
        found: false,
        productId,
        supplierId: input.supplierId,
        supplierOfferId: offerId,
      },
      "INVENTORY_IDENTITY_UNRESOLVED"
    );
  }

  return supplierOk(
    {
      found: true,
      productId: resolved.productId,
      supplierId: resolved.supplierId,
      supplierOfferId: resolved.supplierOfferId,
      quantity: resolved.quantity,
      stockStatus: resolved.stockStatus,
    },
    "INVENTORY_IDENTITY_RESOLVED"
  );
}

export function resolveSupplierOrderIdentity(input: {
  orderId?: string;
  orderNumber?: string;
  supplierId?: string;
}): SupplierEngineResult<OrderIdentityBridge> {
  const order =
    (input.orderId ? getOrder(input.orderId) : undefined) ||
    (input.orderNumber ? getOrderByNumber(input.orderNumber) : undefined);

  if (!order && input.orderId) {
    const managed = getManagedOrder(input.orderId);
    if (!managed.ok) {
      return supplierFail(managed.code || "ORDER_NOT_FOUND", managed.error, {
        found: false,
        supplierIds: [],
        commercial: false,
      });
    }
  }

  if (!order) {
    if (input.supplierId) {
      const matches = listAllOrders().filter((row) =>
        (row.items || []).some((item) => item.supplierId === input.supplierId)
      );
      if (matches.length === 1) {
        return resolveSupplierOrderIdentity({ orderId: matches[0].orderId, supplierId: input.supplierId });
      }
    }
    return supplierOk({ found: false, supplierIds: [], commercial: false }, "ORDER_IDENTITY_UNRESOLVED");
  }

  const supplierIds = [
    ...new Set(
      [
        ...(order.items || []).map((item) => item.supplierId).filter(Boolean),
        ...((order.supplierOrders || []) as Array<{ supplierId?: string }>).map((row) => row.supplierId).filter(Boolean),
      ] as string[]
    ),
  ];

  if (input.supplierId && supplierIds.length && !supplierIds.includes(input.supplierId)) {
    return supplierOk(
      {
        found: false,
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        status: order.status,
        supplierIds,
        commercial: order.commercial === true,
      },
      "ORDER_SUPPLIER_MISMATCH"
    );
  }

  return supplierOk(
    {
      found: true,
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      status: order.status,
      supplierIds,
      commercial: order.commercial === true,
    },
    "ORDER_IDENTITY_RESOLVED"
  );
}
