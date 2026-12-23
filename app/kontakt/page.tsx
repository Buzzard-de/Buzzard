import type { Metadata } from "next";
import ContactPage from "@/components/contact/ContactPage";
import { DEFAULT_LOCALE } from "@/lib/categories";
import { translate } from "@/lib/i18n/translations";

export const metadata: Metadata = {
  title: translate(DEFAULT_LOCALE, "help.contact"),
  description: translate(DEFAULT_LOCALE, "help.contactText"),
};

export default function KontaktPage() {
  return <ContactPage />;
}
