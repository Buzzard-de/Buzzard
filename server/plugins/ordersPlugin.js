const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { getSession, extractToken } = require("../lib/customerAuth");
const { verifyPaymentIntent } = require("../lib/paymentVerification");
const {
  createRateLimiter,
  createDuplicateGuard,
  getClientIp,
  isSafeId,
  normalizeText,
} = require("../lib/security");
const { logSecurityEvent } = require("../lib/securityLog");
const { calculateShipping } = require("../lib/shippingEngine");
const fulfillmentPipeline = require("../lib/fulfillmentPipeline");
const fulfillmentStore = require("../lib/fulfillmentStore");
const { validateCoupon } = require("../lib/coupons");

const rootDir = path.join(__dirname, "..", "..");
const dataDir = require("../lib/dataDir").resolveDataDir();
const ordersFile = path.join(dataDir, "orders.json");
const productsFile = require("../lib/catalogFiles").runtimeCatalogFile("buzzard_products.json");

const VALID_PAYMENTS = new Set(["paypal", "stripe", "klarna", "sepa"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const orderRateLimit = createRateLimiter({ windowMs: 60 * 1000, max: 10, keyPrefix: "orders:" });
const duplicateGuard = createDuplicateGuard(60_000);

let productIndex = null;

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function loadProducts() {
  if (productIndex) return productIndex;
  const raw = JSON.parse(fs.readFileSync(productsFile, "utf8"));
  productIndex = new Map();
  for (const product of raw.products || []) {
    if (product.status === "active") productIndex.set(product.id, product);
  }
  return productIndex;
}

function readOrders() {
  ensureDataDir();
  if (!fs.existsSync(ordersFile)) return [];
  try {
    return JSON.parse(fs.readFileSync(ordersFile, "utf8") || "[]");
  } catch {
    return [];
  }
}

function writeOrders(orders) {
  ensureDataDir();
  fs.writeFileSync(ordersFile, JSON.stringify(orders, null, 2), "utf8");
}

function validateCouponForOrder(code, subtotal) {
  const result = validateCoupon(code, subtotal);
  if (!result.valid) return { valid: false, discount: 0 };
  return {
    valid: true,
    discount: result.discount,
    normalizedCode: result.normalizedCode,
  };
}

function resolveLine(productId, variantIds, qty) {
  if (!isSafeId(productId)) return null;
  const products = loadProducts();
  const product = products.get(productId);
  if (!product) return null;

  const safeVariantIds = (variantIds || []).filter((id) => isSafeId(id));
  const selected = (product.variants || []).filter((v) => safeVariantIds.includes(v.id));
  const variantPrice = selected.find((v) => v.price && v.price.amount)?.price?.amount;
  const unitPrice = variantPrice ?? product.price.amount;
  const sku = selected.find((v) => v.sku)?.sku || product.sku;
  const stock = selected.find((v) => typeof v.stock === "number")?.stock ?? product.stock;
  const safeQty = Math.min(Math.max(Number(qty) || 0, 1), 99);
  if (stock < safeQty || product.stock_status === "out_of_stock") return null;

  const variantLabel = selected.map((v) => `${v.label}: ${v.value}`).join(", ");
  const lineTotal = Math.round(unitPrice * safeQty * 100) / 100;
  const vatRate = Number(product.vat_rate);
  const verified = product.vatChargeable === true && product.vatRateVerified === true && Number.isFinite(vatRate) && vatRate >= 0;
  const vatAmount = verified
    ? Math.round((lineTotal - lineTotal / (1 + vatRate / 100)) * 100) / 100
    : null;

  return {
    productId: product.id,
    name: product.name,
    sku,
    supplierId: product.supplier_id || "SUP-INTERNAL-001",
    shippingClass: product.shipping?.class || "standard",
    variantIds: safeVariantIds,
    variantLabel,
    qty: safeQty,
    unitPrice,
    lineTotal,
    vatRate: verified ? vatRate : null,
    vatAmount,
    chargeable: verified,
    taxCode: verified ? "VERIFIED" : "RATE_WAITING",
    imageKey: product.attributes?.image_key,
  };
}

function attachShipments(order) {
  const clone = sanitizePublicOrder(order);
  clone.shipments = fulfillmentStore
    .listShipmentsForOrder(order.orderNumber)
    .map(fulfillmentStore.sanitizeShipment);
  const tracked = clone.shipments.find((s) => s.trackingNumber);
  if (tracked) {
    clone.trackingNumber = tracked.trackingNumber;
    clone.trackingCarrier = tracked.carrier;
  }
  return clone;
}

function calculateQuote(lines, shippingMethodId, couponCode, country = "DE") {
  const resolved = [];
  for (const line of lines) {
    const priced = resolveLine(line.productId, line.variantIds || [], line.qty);
    if (!priced) return null;
    resolved.push(priced);
  }

  const subtotal = resolved.reduce((sum, line) => sum + line.lineTotal, 0);
  const coupon = validateCouponForOrder(couponCode, subtotal);
  const discount = coupon.valid ? coupon.discount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const products = loadProducts();
  const shippingResult = calculateShipping({
    lines: resolved.map((line) => ({
      productId: line.productId,
      qty: line.qty,
      shippingClass: line.shippingClass,
    })),
    methodId: shippingMethodId,
    country,
    subtotal: discountedSubtotal,
    productsById: products,
  });
  if (shippingResult.errorKey) return { errorKey: shippingResult.errorKey };
  const shipping = shippingResult.shipping ?? 0;
  const chargeable = resolved.every((line) => line.chargeable === true);
  const vatAmount = chargeable
    ? Math.round(resolved.reduce((sum, line) => sum + line.vatAmount, 0) * 100) / 100
    : null;
  const merchandise = Math.round((discountedSubtotal + shipping) * 100) / 100;
  const total = chargeable ? merchandise : null;

  return {
    currency: "EUR",
    lines: resolved,
    subtotal,
    shipping,
    discount,
    vatAmount,
    total,
    payable: total,
    gross: total,
    chargeable,
    taxCode: chargeable ? "VERIFIED" : "RATE_WAITING",
    freeShippingRemaining: shippingResult.freeShippingRemaining ?? 0,
    shippingMethodId,
    couponCode: coupon.valid ? coupon.normalizedCode : undefined,
  };
}

function nextOrderNumber(existing) {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const prefix = `BZ-${today}-`;
  const todayOrders = existing.filter((o) => String(o.orderNumber || "").startsWith(prefix));
  const seq = String(todayOrders.length + 1).padStart(5, "0");
  return `${prefix}${seq}`;
}

function sanitizePublicOrder(order) {
  const clone = { ...order };
  delete clone.internalId;
  delete clone.paymentTransactionId;
  return clone;
}

/**
 * Order numbers count upwards per day, so knowing a number proves nothing.
 * Name, e-mail, phone and addresses are only returned to the customer who
 * placed the order or to a back-office session that may read orders.
 */
function mayReadOrderIdentity(req, order) {
  const adminAuth = require("../lib/auth");
  const { can } = require("../lib/rbac");
  const admin = adminAuth.getSession(adminAuth.extractToken(req));
  if (admin && can(admin.role, "orders.read")) return true;

  const { resolveCustomerSession } = require("../lib/customer/customerAuthBridge");
  const customer = resolveCustomerSession(req);
  if (!customer) return false;
  if (order.customerId && String(customer.customerId) === String(order.customerId)) return true;
  const orderEmail = String(order.customer?.email || "").trim().toLowerCase();
  return Boolean(customer.email && orderEmail && String(customer.email).trim().toLowerCase() === orderEmail);
}

function validateAddress(address) {
  if (!address) return false;
  const required = ["firstName", "lastName", "street", "zip", "city", "country"];
  return required.every((key) => normalizeText(address[key]));
}

function validatePayload(body) {
  if (!body || !Array.isArray(body.lines) || body.lines.length === 0) return "invalid_lines";
  if (!body.customer || !validateAddress(body.shippingAddress)) return "invalid_address";
  if (!body.billingSameAsShipping && !validateAddress(body.billingAddress)) return "invalid_billing";
  if (!VALID_PAYMENTS.has(body.paymentProvider)) return "invalid_payment";
  if (!body.acceptTerms || !body.acceptPrivacy) return "invalid_legal";
  if (!EMAIL_REGEX.test(normalizeText(body.customer.email, 254).toLowerCase())) return "invalid_email";
  if (body.clientPaymentStatus && body.clientPaymentStatus !== "pending") return "invalid_payment_state";
  return null;
}

function buildDuplicateKey(body, quote) {
  const email = normalizeText(body.customer.email, 254).toLowerCase();
  const lineKey = quote.lines.map((line) => `${line.productId}:${line.qty}`).join("|");
  return `${email}:${quote.total}:${lineKey}`;
}

module.exports = {
  register(app) {
    ensureDataDir();

    app.post("/api/orders/dry-rehearsal", async (req, res) => {
      const { assertCommerceCredential } = require("../lib/commerce/commerceGuards");
      const credential = assertCommerceCredential(req);
      if (credential?.blocked) {
        return res.status(credential.status).json({ success: false, errorKey: credential.code, live: false, rehearsal: false });
      }
      const { evaluateSalesGate } = require("../lib/salesSafetyGate");
      const sales = evaluateSalesGate();
      if (sales.allowed) {
        return res.status(403).json({ success: false, code: "SALES_MUST_STAY_LOCKED", errorKey: "sales.locked" });
      }

      const body = req.body || {};
      const bypassCatalog = body.rehearsalCatalogBypass === true;
      if (!bypassCatalog) {
        const validationError = validatePayload(body);
        if (validationError) {
          return res.status(400).json({ success: false, errorKey: "checkout.errorRequired", detail: validationError });
        }
      } else if (!body.customer?.email || !body.acceptTerms || !body.acceptPrivacy) {
        return res.status(400).json({ success: false, errorKey: "checkout.errorRequired" });
      }

      const country = String(body.shippingAddress?.country || "DE").toUpperCase();
      let quote;
      if (bypassCatalog) {
        const lines = Array.isArray(body.lines) ? body.lines : [];
        const subtotal = lines.reduce((sum, line) => sum + (Number(line.unitPrice) || 40) * (Number(line.qty) || 1), 0);
        const taxResult = require("../lib/commerce/taxProvider").calculateTax({ country, subtotal });
        if (taxResult.tax == null) {
          return res.status(400).json({ success: false, errorKey: "tax_rate_unknown", code: "tax_rate_unknown" });
        }
        quote = {
          currency: "EUR",
          lines,
          subtotal,
          shipping: 6,
          discount: 0,
          vatAmount: taxResult.chargeable === true ? taxResult.tax : null,
          payable: null,
          gross: null,
          total: null,
          chargeable: false,
          taxCode: "RATE_WAITING",
          estimate: {
            label: "UNVERIFIED_SNAPSHOT",
            vat: taxResult.tax,
            rate: taxResult.rate,
            chargeable: false,
          },
        };
      } else {
        quote = calculateQuote(body.lines, body.shippingMethodId || "standard", body.couponCode, country);
        if (!quote) {
          return res.status(400).json({ success: false, errorKey: "checkout.stockError" });
        }
        if (quote.errorKey) {
          return res.status(400).json({ success: false, errorKey: quote.errorKey });
        }
      }

      const { rehearseOrderFromCheckout } = require("../lib/commerce/orderManagementOrchestrator");
      try {
        const rehearsal = await rehearseOrderFromCheckout({ body, quote, country });
        logSecurityEvent({
          type: "order_dry_rehearsal",
          success: rehearsal.ok === true,
          ip: getClientIp(req),
          path: "/api/orders/dry-rehearsal",
          detail: { salesLocked: true, ok: rehearsal.ok },
        });
        return res.status(rehearsal.ok ? 200 : 422).json({
          success: rehearsal.ok === true,
          rehearsal: true,
          live: false,
          result: rehearsal,
        });
      } catch (err) {
        console.error("dry rehearsal failed:", err && err.code ? err.code : err && err.name);
        return res.status(500).json({ success: false, errorKey: "security.internalError", live: false, rehearsal: false });
      }
    });

    app.post("/api/checkout/quote", (req, res) => {
      const { lines, shippingMethodId = "standard", couponCode, country = "DE" } = req.body || {};
      if (!Array.isArray(lines) || lines.length === 0) {
        return res.status(400).json({ success: false, errorKey: "checkout.errorRequired" });
      }
      const quote = calculateQuote(lines, shippingMethodId, couponCode, country);
      if (!quote) {
        return res.status(400).json({ success: false, errorKey: "checkout.stockError" });
      }
      if (quote.errorKey) {
        return res.status(400).json({ success: false, errorKey: quote.errorKey });
      }
      return res.json({
        success: true,
        quote: {
          subtotal: quote.subtotal,
          shipping: quote.shipping,
          discount: quote.discount,
          vatAmount: quote.vatAmount,
          total: quote.total,
          freeShippingRemaining: quote.freeShippingRemaining,
          currency: quote.currency,
        },
      });
    });

    app.post("/api/orders", async (req, res) => {
      const { requireSalesEnabled } = require("../lib/salesMode");
      if (!requireSalesEnabled(req, res)) return;

      if (process.env.BUZZARD_DB_ENABLED !== "0") {
        const body = req.body || {};
        const isGuestCheckout = Array.isArray(body.lines) && body.lines.length > 0;
        if (!isGuestCheckout) {
          const { extractToken, verifyToken } = require("../lib/dbAuth");
          const token = extractToken(req);
          if (token) {
            try {
              const user = verifyToken(token);
              const { createOrderFromCartWithPayment } = require("../lib/dbOrders");
              const result = await createOrderFromCartWithPayment(user.sub, {
                countryCode: String(body.countryCode || body.shippingAddress?.country || "DE").toUpperCase(),
                currency: body.currency || "EUR",
                shippingAddress: body.shippingAddress || {},
              });
              if (result.error) {
                return res.status(result.status || 400).json({ success: false, error: result.error });
              }
              return res.status(201).json({
                success: true,
                id: result.orderId,
                orderId: result.orderId,
                orderNumber: result.orderNumber,
                subtotal: result.subtotal,
                shipping: result.shipping,
                tax: result.tax,
                total: result.total,
                status: result.status,
                payment: result.payment,
              });
            } catch {
              return res.status(401).json({ success: false, errorKey: "account.auth.required" });
            }
          }
        }
      }

      if (orderRateLimit(req, { key: getClientIp(req) })) {
        return res.status(429).json({ success: false, errorKey: "security.rateLimited" });
      }

      const body = req.body || {};
      const validationError = validatePayload(body);
      if (validationError) {
        return res.status(400).json({ success: false, errorKey: "checkout.errorRequired" });
      }

      const country = String(body.shippingAddress?.country || "DE").toUpperCase();
      const quote = calculateQuote(
        body.lines,
        body.shippingMethodId || "standard",
        body.couponCode,
        country
      );
      if (!quote) {
        return res.status(400).json({ success: false, errorKey: "checkout.stockError" });
      }
      if (quote.errorKey) {
        return res.status(400).json({ success: false, errorKey: quote.errorKey });
      }

      const duplicateKey = buildDuplicateKey(body, quote);
      if (duplicateGuard(duplicateKey)) {
        return res.status(409).json({ success: false, errorKey: "checkout.duplicateOrder" });
      }

      const orders = readOrders();
      const orderNumber = nextOrderNumber(orders);
      const now = new Date().toISOString();
      const customerSession = getSession(extractToken(req));

      const payment = verifyPaymentIntent({
        provider: body.paymentProvider,
        orderNumber,
        amount: quote.total,
        currency: quote.currency,
      });
      if (!payment.ok) {
        logSecurityEvent({
          type: "payment_verification_failed",
          success: false,
          ip: getClientIp(req),
          path: "/api/orders",
          detail: { provider: body.paymentProvider, orderNumber },
        });
        return res.status(402).json({ success: false, errorKey: payment.errorKey });
      }

      const { recordCanonicalOrder } = require("../lib/commerce/orderService");
      const canonical = recordCanonicalOrder({
        orderType: "COMMERCIAL",
        customerId: customerSession?.customerId || null,
        currency: quote.currency,
        subtotal: quote.subtotal,
        shipping: quote.shipping,
        tax: quote.vatAmount,
        discount: quote.discount,
        total: quote.total,
        items: (quote.lines || []).map((line) => ({
          sku: line.sku || line.productId,
          title: line.title || line.name || "",
          quantity: line.qty,
          unitPrice: line.unitPrice,
        })),
        idempotencyKey: `storefront:${duplicateKey}`,
        channel: "storefront_json",
        payment: { status: "NONE", captured: false, realMoneyMovement: false, reference: payment.transactionId },
        req,
      });
      if (canonical.blocked || canonical.error) {
        return res.status(canonical.status || 403).json({
          success: false,
          error: canonical.message || canonical.error,
          code: canonical.code || "sales_disabled",
        });
      }
      if (canonical.created === false) {
        const existing = orders.find((order) => order.canonicalOrderId === canonical.id);
        if (existing) return res.status(200).json({ success: true, order: existing, duplicate: true, live: false });
      }

      const order = {
        id: crypto.randomUUID(),
        canonicalOrderId: canonical.id,
        orderNumber,
        customerId: customerSession?.customerId || null,
        status: "paid",
        createdAt: now,
        customer: {
          email: normalizeText(body.customer.email, 254).toLowerCase(),
          firstName: normalizeText(body.customer.firstName, 100),
          lastName: normalizeText(body.customer.lastName, 100),
          phone: normalizeText(body.customer.phone, 40),
          guest: body.customer.guest !== false && !customerSession,
        },
        shippingAddress: body.shippingAddress,
        billingAddress: body.billingSameAsShipping ? body.shippingAddress : body.billingAddress,
        shippingMethodId: body.shippingMethodId || "standard",
        paymentProvider: body.paymentProvider,
        paymentStatus: "paid",
        paymentTransactionId: payment.transactionId,
        lines: quote.lines,
        subtotal: quote.subtotal,
        shipping: quote.shipping,
        discount: quote.discount,
        vatAmount: quote.vatAmount,
        total: quote.total,
        currency: quote.currency,
        couponCode: quote.couponCode,
        trackingNumber: null,
        trackingCarrier: null,
      };

      orders.push(order);
      writeOrders(orders);

      fulfillmentPipeline.createFulfillmentsForOrder(order, loadProducts(), req);
      const shipments = fulfillmentStore.listShipmentsForOrder(orderNumber);
      const tracked = shipments.find((s) => s.trackingNumber);
      const orderIdx = orders.length - 1;
      orders[orderIdx].status = shipments.some((s) => s.status !== "pending") ? "processing" : "paid";
      if (tracked) {
        orders[orderIdx].trackingNumber = tracked.trackingNumber;
        orders[orderIdx].trackingCarrier = tracked.carrier;
      }
      writeOrders(orders);
      order.status = orders[orderIdx].status;
      order.trackingNumber = orders[orderIdx].trackingNumber;
      order.trackingCarrier = orders[orderIdx].trackingCarrier;

      logSecurityEvent({
        type: "order_created",
        success: true,
        ip: getClientIp(req),
        userId: customerSession?.customerId || null,
        path: "/api/orders",
        detail: { orderNumber, total: quote.total, demoPayment: Boolean(payment.demo) },
      });

      try {
        const automationEngine = require("../lib/automationEngine");
        const automationPayload = {
          orderNumber,
          email: order.customer.email,
          customerId: order.customerId,
          language: body.language || "de",
          total: quote.total,
        };
        automationEngine.emit("new_order", automationPayload, {
          idempotencyKey: orderNumber,
          transaction: {
            trusted: true,
            verified: true,
            orderNumber,
            source: "orders_plugin",
            status: "created",
          },
        });
        automationEngine.emit("payment_confirmed", automationPayload, { idempotencyKey: `pay:${orderNumber}` });
      } catch {
        /* automation is non-blocking */
      }

      try {
        const orderAutomation = require("../lib/orderAutomation");
        orderAutomation.queueOrderCreated(orderNumber);
      } catch {
        /* non-blocking */
      }

      return res.status(201).json({ success: true, order: attachShipments(order) });
    });

    app.get("/api/orders/:orderNumber", (req, res) => {
      const { assertCommerceCredential } = require("../lib/commerce/commerceGuards");
      const credential = assertCommerceCredential(req);
      if (credential?.blocked) {
        return res.status(401).json({ success: false, errorKey: "auth_required", live: false });
      }
      const orderNumber = decodeURIComponent(req.params.orderNumber || "");
      const order = readOrders().find((o) => o.orderNumber === orderNumber);
      if (!order || !mayReadOrderIdentity(req, order)) {
        return res.status(order ? 403 : 404).json({
          success: false,
          errorKey: order ? "order_forbidden" : "checkout.orderNotFound",
          live: false,
        });
      }
      return res.json({ success: true, order: attachShipments(order) });
    });
  },
};
