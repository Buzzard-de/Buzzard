import type { Metadata } from "next";
import Link from "next/link";
import { CatalogModeNotice, LegalPageShell } from "@/components/LegalPageShell";
import WiderrufFormTemplate from "@/components/legal/WiderrufFormTemplate";
import { CONTACT_EMAIL } from "@/lib/site/contact";
import { getCountryConsumerLawStatus } from "@/lib/market/consumerLaw";

export const metadata: Metadata = {
  title: "Widerrufsrecht",
  description: "Widerrufsbelehrung für Buzzard24 — Informationen für Verbraucher.",
};

export default function WiderrufPage() {
  const law = getCountryConsumerLawStatus("DE");
  return (
    <LegalPageShell
      title="Widerrufsrecht"
      description="Informationen zum Widerruf bei Fernabsatzverträgen"
      breadcrumb="Widerruf"
      binding
    >
      <CatalogModeNotice />

      <section>
        <h2>Aktueller Status</h2>
        <p>
          Buzzard24 befindet sich im <strong>Katalogmodus</strong>. Es werden derzeit keine Waren oder
          Dienstleistungen im Fernabsatz verkauft. Ein Widerrufsrecht nach § 312g BGB entsteht erst mit
          Abschluss eines Kaufvertrags im Online-Shop.
        </p>
      </section>

      <section>
        <h2>Widerrufsrecht für Verbraucher (bei Verkaufsstart)</h2>
        <p>
          Sobald der Online-Verkauf aktiv ist, informieren wir Verbraucher über das gesetzliche
          Widerrufsrecht. Dokumentierte EU-Grundlage: {law.euWithdrawalDays} Tage Widerruf und mindestens{" "}
          {law.euMinimumWarrantyYears} Jahre gesetzliche Gewährleistung. Nationale Zusatzregeln für das
          jeweilige Land: {law.nationalWithdrawalExtra} / {law.nationalWarrantyExtra}. Eine nationale
          Bestätigung liegt nicht vor ({law.nationalConfirmation}); rechtliche Freigabe:{" "}
          {law.legalApproval ? "ja" : "nein"}. Die vollständige Widerrufsbelehrung wird vor dem
          Verkaufsstart ergänzt. Nationale Regeln werden ohne Bestätigung nicht als geprüft dargestellt.
        </p>
      </section>

      <WiderrufFormTemplate />

      <section>
        <h2>Kontakt bei Fragen</h2>
        <p>
          Bei Fragen erreichen Sie uns unter <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> oder
          über das <Link href="/hilfe/#kontakt">Kontaktformular</Link>.
        </p>
      </section>
    </LegalPageShell>
  );
}
