# Category implementation roadmap

The catalog is a proposal. None of these steps is authorized by this document. Sales stay closed. No supplier is connected.

## 1. Keep the baseline stable

Keep all 1,867 live nodes and their ids. Do not load `prop-*` ids into `data/buzzard_categories.json`. Do not open or rewrite `server/data/buzzard.db` for this work. Attribute schemas stay unverified until a later read of the database is explicitly requested.

## 2. Approve the regulated boundaries

Resolve the items in `HUMAN_APPROVAL.md` before any of those branches is added to navigation. Food, beverages, jewelry, pharmacy, and luxury already have live main ids; their sensitive leaves still need a person.

## 3. Replace generic leaves in the live source only after approval

277 live subcategories currently have only generic children such as standard, premium, sets, and zubehoer. The proposal adds four product-oriented level-3 nodes under each of those parents, then three level-4 variants. The first live-source candidates, after approval, are the mains a buyer already navigates: textiles, cosmetics, cleaning, automotive, pets, garden, tools, home, furniture, and appliances. Copied pet and sport templates (`cat-06`, weak `cat-14` leaves) are in that same pass.

## 4. Add level-4 variants only where the parent is a real product

Live nodes that already name a product can later gain the three proposed variants: form, pack, and spare or refill. Fitment, OEM, and vehicle identity stay in attributes, not in new category ids. The separate KFZ tree is not merged.

## 5. Filters and attributes

Each main has a proposed filter list in the JSON catalog. Creating `pim_core_attribute_schemas` rows is a later, separate change. This roadmap does not claim those rows exist.

## 6. Supplier mapping

Use the null template already stored on the catalog. A later record may name supplier type, brand, country, range, and one of API, XML, CSV, EDI, or manual. It may also record dropshipping, stock and price feeds, minimum order quantity, and fulfillment. Credentials and live feeds are out of scope until a supplier onboarding task says otherwise.

## 7. Localization

After the label-cleanup approval, fill English and Turkish display names for preserved nodes without changing the live German label or slug in the same step. Proposed nodes already carry English, German, and Turkish display names.

## 8. New sectors

Add `prop-cat-54` through `prop-cat-58` only after the approval list is signed. They are optical, marine, HoReCa, retail print, and non-medical laboratory supplies.

## 9. Overlap cleanup

Do not merge `cat-28` with `cat-30`, or the textile, beauty, school, and vehicle overlaps, until the approval list names which id remains the sourcing parent. Until then, both ids stay.

## Integration readiness

Every node in this catalog is `NOT_READY`. Navigation for a live id is not the same as a supplier-ready category.
