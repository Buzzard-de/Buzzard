/**
 * Signing key for customer and service JWTs (dbAuth, identitySecurity).
 *
 * JWT_SECRET is the only primary key. AUTH_SECRET is accepted only when
 * JWT_SECRET is absent. Different values are a startup failure. A missing key
 * in production is a startup failure. Development keeps a random process key,
 * so access tokens from that process fail after it exits.
 */
const crypto = require("crypto");
const { isProduction } = require("./runtimeEnv");

function signingKeyIdentity(value) {
  const text = String(value || "");
  if (!text) return null;
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
}

function resolveSigningMaterial() {
  const jwt = typeof process.env.JWT_SECRET === "string" ? process.env.JWT_SECRET : "";
  const auth = typeof process.env.AUTH_SECRET === "string" ? process.env.AUTH_SECRET : "";
  if (jwt && auth && jwt !== auth) {
    const error = new Error("JWT_SECRET and AUTH_SECRET disagree");
    error.code = "SIGNING_KEY_CONFLICT";
    throw error;
  }
  if (jwt) return { secret: jwt, source: "JWT_SECRET", isConfigured: true, ephemeral: false, compatibilityOnly: false };
  if (auth) return { secret: auth, source: "AUTH_SECRET", isConfigured: true, ephemeral: false, compatibilityOnly: true };
  if (isProduction()) {
    const error = new Error("JWT_SECRET must be set in production");
    error.code = "jwt_secret_missing";
    throw error;
  }
  return {
    secret: crypto.randomBytes(48).toString("hex"),
    source: "EPHEMERAL_PROCESS",
    isConfigured: false,
    ephemeral: true,
    compatibilityOnly: false,
  };
}

const material = resolveSigningMaterial();

function signingModuleEvidence() {
  return {
    source: material.source,
    isConfigured: material.isConfigured,
    ephemeral: material.ephemeral,
    compatibilityOnly: material.compatibilityOnly,
    keyIdentity: material.isConfigured ? signingKeyIdentity(material.secret) : null,
    codeIdentity: crypto.createHash("sha256").update(Function.prototype.toString.call(resolveSigningMaterial)).digest("hex").slice(0, 16),
    valueIncluded: false,
    sessionEffect: material.ephemeral
      ? "This process key dies at exit. Access tokens signed here fail in the next process."
      : "A later process with the same key verifies these access tokens. A different key does not.",
  };
}

module.exports = {
  secret: material.secret,
  isConfigured: material.isConfigured,
  source: material.source,
  ephemeral: material.ephemeral,
  signingKeyIdentity,
  signingModuleEvidence,
};
