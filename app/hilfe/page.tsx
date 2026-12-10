import type { Metadata } from "next";
import HelpPage from "@/components/help/HelpPage";
import { DEFAULT_LOCALE } from "@/lib/categories";
import { translate } from "@/lib/i18n/translations";

export const metadata: Metadata = {
  title: translate(DEFAULT_LOCALE, "help.metaTitle"),
  description: translate(DEFAULT_LOCALE, "help.metaDescription"),
};

export default function HilfePage() {
  return <HelpPage />;
}
