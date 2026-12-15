import { describe, it, expect, afterEach } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { validateCsrfForRequest, usesBearerAuth, generateCsrfToken, csrfEnforced } = require("../lib/csrf");

function mockReq(overrides = {}) {
  return {
    method: "POST",
    url: "/api/admin/settings",
    headers: {},
    ...overrides,
  };
}

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe("csrf", () => {
  const prev = process.env.BUZZARD_CSRF_ENFORCE;

  afterEach(() => {
    if (prev === undefined) delete process.env.BUZZARD_CSRF_ENFORCE;
    else process.env.BUZZARD_CSRF_ENFORCE = prev;
  });

  it("GET requests pass without a token", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    const res = mockRes();
    expect(validateCsrfForRequest(mockReq({ method: "GET" }), res)).toBe(true);
    expect(csrfEnforced()).toBe(true);
  });

  it("accepts a non-empty Bearer API call without a session cookie", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    const req = mockReq({ headers: { authorization: "Bearer test-token" } });
    const res = mockRes();
    expect(validateCsrfForRequest(req, res)).toBe(true);
    expect(usesBearerAuth(req)).toBe(true);
  });

  it("rejects an empty Bearer header when a session cookie is present", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    const res = mockRes();
    const ok = validateCsrfForRequest(mockReq({
      headers: { authorization: "Bearer ", cookie: "buzzard_session=abc" },
    }), res);
    expect(ok).toBe(false);
    expect(res.statusCode).toBe(403);
    expect(res.body.errorKey).toBe("security.csrfInvalid");
  });

  it("rejects a credential cookie when the CSRF header does not match", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    const token = generateCsrfToken();
    const res = mockRes();
    const ok = validateCsrfForRequest(mockReq({
      headers: {
        cookie: `buzzard_csrf=${token}`,
        "x-buzzard-csrf-token": "wrong",
      },
    }), res);
    expect(ok).toBe(false);
    expect(res.statusCode).toBe(403);
  });

  it("rejects a login prefix that is not the exact login route", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    const res = mockRes();
    const ok = validateCsrfForRequest(mockReq({
      url: "/api/admin/login-reset",
      headers: { cookie: "buzzard_admin_session=abc" },
    }), res);
    expect(ok).toBe(false);
    expect(res.statusCode).toBe(403);
  });

  it("allows the exact login post and a signature webhook without a CSRF cookie", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    expect(validateCsrfForRequest(mockReq({ url: "/api/admin/login" }), mockRes())).toBe(true);
    expect(validateCsrfForRequest(mockReq({ url: "/api/commerce/webhooks/stripe" }), mockRes())).toBe(true);
  });

  it("allows an anonymous write that carries no credential cookie", () => {
    delete process.env.BUZZARD_CSRF_ENFORCE;
    const res = mockRes();
    expect(validateCsrfForRequest(mockReq({ url: "/api/contact" }), res)).toBe(true);
    expect(res.statusCode).toBe(200);
  });

  it("accepts a matching CSRF token and ignores an explicit disable", () => {
    const token = generateCsrfToken();
    const req = mockReq({
      headers: {
        cookie: `buzzard_csrf=${token}`,
        "x-buzzard-csrf-token": token,
      },
    });
    expect(validateCsrfForRequest(req, mockRes())).toBe(true);

    process.env.BUZZARD_CSRF_ENFORCE = "0";
    const res = mockRes();
    expect(validateCsrfForRequest(mockReq({
      headers: { cookie: "buzzard_session=abc" },
    }), res)).toBe(true);
    expect(csrfEnforced()).toBe(false);
  });
});
