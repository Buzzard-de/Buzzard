"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { adminLogin } from "@/lib/admin/client";
import { isProductionBuild } from "@/lib/api/config";
import { useLocale } from "@/lib/i18n/context";

export default function AdminLoginForm() {
  const router = useRouter();
  const { t } = useLocale();
  const [email, setEmail] = useState("admin@buzzard24.de");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await adminLogin(
        email,
        password,
        challengeToken ? totpCode : undefined,
        challengeToken || undefined
      );
      if (result.requires2FA && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        setTotpCode("");
        return;
      }
      router.push("/admin/");
    } catch (err) {
      if (err instanceof Error && err.message === "admin.apiUnavailable") {
        setError(t("admin.apiDown"));
      } else if (err instanceof Error && err.message === "admin.auth.locked") {
        setError(t("admin.locked"));
      } else if (err instanceof Error && err.message === "admin.auth.rateLimited") {
        setError(t("admin.rateLimited"));
      } else if (challengeToken) {
        setError(t("admin.badCode"));
      } else {
        setError(t("admin.failed"));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-login">
      <form className="admin-login-card" onSubmit={handleSubmit}>
        <h1>Buzzard Admin</h1>
        <p>{challengeToken ? t("admin.twoFactor") : t("admin.loginSubtitle")}</p>

        {!challengeToken ? (
          <>
            <label htmlFor="email">{t("admin.email")}</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label htmlFor="password">{t("admin.password")}</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </>
        ) : (
          <>
            <p className="admin-login-hint">{t("admin.twoFactorHint")}</p>
            <label htmlFor="totp">{t("admin.totp")}</label>
            <input
              id="totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
            />
            <button
              type="button"
              className="shop-btn-secondary"
              onClick={() => {
                setChallengeToken(null);
                setTotpCode("");
                setError("");
              }}
            >
              {t("admin.back")}
            </button>
          </>
        )}

        {error && <p className="shop-modal-error">{error}</p>}
        <button type="submit" className="shop-btn-primary" disabled={loading}>
          {loading ? t("admin.signingIn") : challengeToken ? t("admin.confirmCode") : t("admin.signIn")}
        </button>
        {!isProductionBuild() && !challengeToken ? (
          <p className="admin-login-hint">{t("admin.demoHint")}</p>
        ) : null}
      </form>
    </div>
  );
}
