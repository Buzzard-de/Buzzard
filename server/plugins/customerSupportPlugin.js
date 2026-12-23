const { extractToken, verifyToken } = require("../lib/dbAuth");
const { extractToken: extractAdminToken, getSession } = require("../lib/auth");
const customerSupport = require("../lib/customerSupport");

function requireAnyAdmin(req, res) {
  const bearer = extractToken(req);
  if (bearer) {
    try {
      const user = verifyToken(bearer);
      if (user.role === "admin") {
        req.user = user;
        return user;
      }
    } catch {
      /* fall through */
    }
  }

  const adminToken = extractAdminToken(req);
  const session = getSession(adminToken);
  if (session) {
    req.adminUser = session;
    return session;
  }

  res.status(403).json({ error: "Admin access required" });
  return null;
}

function requireCustomer(req, res) {
  const bearer = extractToken(req);
  if (!bearer) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
  try {
    req.user = verifyToken(bearer);
    return req.user;
  } catch {
    res.status(401).json({ error: "Invalid token" });
    return null;
  }
}

function sendSupportResult(res, result, okStatus = 200) {
  if (!result) return res.status(404).json({ error: "Ticket not found" });
  if (result.error) {
    return res.status(result.status || 400).json({
      error: result.error,
      code: result.code || result.error,
      liveStaff: false,
      responseSla: "UNKNOWN",
    });
  }
  return res.status(okStatus).json(result);
}

function failClosedSupport(res) {
  return res.status(503).json({
    error: "support_unavailable",
    code: "support_unavailable",
    liveStaff: false,
    responseSla: "UNKNOWN",
  });
}

module.exports = {
  register(app) {
    if (!customerSupport.isEnabled()) {
      console.log("Customer support disabled (BUZZARD_CUSTOMER_SUPPORT=0 or BUZZARD_DB_ENABLED=0)");
      const closed = (_req, res) => failClosedSupport(res);
      app.post("/api/customer/support/tickets", closed);
      app.get("/api/customer/support/tickets", closed);
      app.get("/api/customer/support/tickets/:id", closed);
      app.post("/api/customer/support/tickets/:id/messages", closed);
      app.get("/api/customer/orders/:orderNumber/tracking", closed);
      return;
    }

    app.post("/api/customer/support/tickets", (req, res) => {
      if (!requireCustomer(req, res)) return;
      try {
        return sendSupportResult(res, customerSupport.createTicket(req.user.sub, req.body || {}), 201);
      } catch {
        return failClosedSupport(res);
      }
    });

    app.get("/api/customer/support/tickets", (req, res) => {
      if (!requireCustomer(req, res)) return;
      try {
        return sendSupportResult(res, customerSupport.listUserTickets(req.user.sub));
      } catch {
        return failClosedSupport(res);
      }
    });

    app.get("/api/customer/support/tickets/:id", (req, res) => {
      if (!requireCustomer(req, res)) return;
      try {
        return sendSupportResult(res, customerSupport.getUserTicket(req.user.sub, req.params.id));
      } catch {
        return failClosedSupport(res);
      }
    });

    app.post("/api/customer/support/tickets/:id/messages", (req, res) => {
      if (!requireCustomer(req, res)) return;
      try {
        return sendSupportResult(
          res,
          customerSupport.addCustomerMessage(req.user.sub, req.params.id, req.body?.message)
        );
      } catch {
        return failClosedSupport(res);
      }
    });

    app.get("/api/customer/orders/:orderNumber/tracking", (req, res) => {
      if (!requireCustomer(req, res)) return;
      try {
        return sendSupportResult(res, customerSupport.listOrderTracking(req.user.sub, req.params.orderNumber));
      } catch {
        return failClosedSupport(res);
      }
    });

    app.get("/api/admin/customer-support/status", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      return res.json(customerSupport.getCustomerSupportStatus());
    });

    app.get("/api/admin/customer-support/tickets", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      return res.json(customerSupport.listTicketsAdmin());
    });

    app.get("/api/admin/customer-support/tickets/:id", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      const result = customerSupport.getTicketAdmin(req.params.id);
      if (!result) return res.status(404).json({ error: "Ticket not found" });
      return res.json(result);
    });

    app.post("/api/admin/customer-support/tickets/:id/reply", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      const adminId = req.user?.sub || 0;
      const result = customerSupport.replyTicketAdmin(adminId, req.params.id, req.body?.message);
      if (result.error) return res.status(result.status || 400).json({ error: result.error });
      return res.json(result);
    });

    app.patch("/api/admin/customer-support/tickets/:id", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      return res.json(customerSupport.updateTicketAdmin(req.params.id, req.body || {}));
    });

    app.post("/api/admin/customer-support/tracking-event", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      const result = customerSupport.createTrackingEvent(req.body || {});
      if (result.error) return res.status(result.status || 400).json({ error: result.error });
      return res.json(result);
    });

    app.post("/api/admin/customer-support/notifications/email", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      const result = customerSupport.queueEmailNotification(req.body || {});
      if (result.error) return res.status(result.status || 400).json({ error: result.error });
      return res.status(202).json(result);
    });

    app.post("/api/admin/customer-support/notifications/whatsapp", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      const result = customerSupport.queueWhatsAppNotification(req.body || {});
      if (result.error) return res.status(result.status || 400).json({ error: result.error });
      return res.status(202).json(result);
    });

    app.get("/api/admin/customer-support/templates", (req, res) => {
      if (!requireAnyAdmin(req, res)) return;
      return res.json(customerSupport.listSupportTemplates());
    });
  },
};
