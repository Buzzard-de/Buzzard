import Link from "next/link";
import { CategoryName, KfzName, Tx } from "@/components/category/CategoryText";
import {
  getKfzMains,
  kfzMainHref,
  getShopL2Href,
  type KfzMainCategory,
} from "@/lib/categories/kfzTree";

interface KfzPartsBrowseProps {
  compact?: boolean;
}

export default function KfzPartsBrowse({ compact = false }: KfzPartsBrowseProps) {
  const mains = getKfzMains();

  return (
    <section className="subpage-content kfz-parts-browse">
      <div className="kfz-parts-header">
        <h2><Tx k="category.kfzTree" /></h2>
        <p>
          <Tx
            k="category.kfzSummary"
            vars={{
              mains: mains.length,
              subs: mains.reduce((sum, m) => sum + m.subcategory_count, 0),
            }}
          />
          {mains[0]?.l3_count !== undefined && (
            <>
              {" "}
              <Tx
                k="category.kfzSummaryGroups"
                vars={{ groups: mains.reduce((sum, m) => sum + (m.l3_count ?? 0), 0) }}
              />
            </>
          )}{" "}
          <Tx k="category.kfzSummaryTail" />
        </p>
        {!compact && (
          <Link href="/kategorie/automotive/kfz/" className="shop-btn-secondary">
            <Tx k="category.kfzOpen" />
          </Link>
        )}
        <Link href="/kategorie/automotive/" className="shop-btn-secondary">
          <Tx k="category.kfzShopLink" />
        </Link>
      </div>
      <div className="kfz-parts-grid">
        {mains.slice(0, compact ? 12 : mains.length).map((main) => (
          <KfzMainCard key={main.kfz_id} main={main} />
        ))}
      </div>
    </section>
  );
}

function KfzMainCard({ main }: { main: KfzMainCategory }) {
  const shopHref = getShopL2Href(main);

  return (
    <article className="kfz-parts-card">
      <Link href={kfzMainHref(main)} className="kfz-parts-card-title">
        <span className="kfz-parts-id">{main.kfz_id}</span>
        <KfzName name={main.name_de} />
      </Link>
      <p className="kfz-parts-meta">
        <Tx k="category.kfzSubCount" vars={{ count: main.subcategory_count }} />
        {main.l3_count ? (
          <>
            {" · "}
            <Tx k="category.kfzL3Short" vars={{ count: main.l3_count }} />
          </>
        ) : null}
        {shopHref && (
          <>
            {" · "}
            <Link href={shopHref}>
              <Tx k="category.kfzShopPrefix" />:{" "}
              {main.shop_l2_id ? <CategoryName id={main.shop_l2_id} /> : null}
            </Link>
          </>
        )}
      </p>
    </article>
  );
}
