import StoreShop from "@/components/store/StoreShop";
import StoreUnavailable from "@/components/store/StoreUnavailable";
import { isSqliteStoreEnabled } from "@/lib/api/config";

export const metadata = {
  title: "Buzzard Store – SQLite REST Shop",
  description: "Live-Produkte aus der Buzzard SQLite-Datenbank mit JWT-Konto und serverseitigem Warenkorb.",
};

export default function StorePage() {
  if (!isSqliteStoreEnabled()) {
    return (
      <StoreUnavailable />
    );
  }

  return <StoreShop />;
}
