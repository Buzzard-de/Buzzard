# B2B supplier research methodology

Research date: 2 December 2026 (Europe/Berlin). Catalog baseline: commit `e912bf7b` on `cursor/mega-category-catalog-c293`, pull request #520. This workspace does not change `data/buzzard_categories.json`, category ids, or the production database.

## What this batch is

A first candidate registry for direct manufacturers, brand owners, authorized distributors, and wholesale B2B suppliers. It uses the mega catalog only as a classification reference. It does not assign a supplier to each of the 7,849 nodes.

## Source rule

A field is recorded only when an official company page, a company filing, or a regulator filing states it. Pages used for this batch are linked on each supplier. Consumer marketplaces are not used as product sources.

## Verification labels

- `VERIFIED`: the statement is supported by the cited source.
- `PARTIALLY_VERIFIED`: identity and some commercial facts are supported, and other required fields were not found.
- `UNVERIFIED`: the point was not found in a reliable source. It is not a negative finding.
- `NOT_AVAILABLE`: the cited source explicitly says the capability is not offered.

Every supplier in this batch is `PARTIALLY_VERIFIED`. Company name, country, supplier type, and the cited product scope are supported. Dropshipping, feed method, stock and price feeds, and minimum order quantity were not stated on the pages reviewed, so those fields stay `UNVERIFIED`. None is marked `NOT_AVAILABLE`.

## Supplier types

Allowed values match the catalog template: `MANUFACTURER`, `BRAND_OWNER`, `AUTHORIZED_DISTRIBUTOR`, `WHOLESALE_B2B`, `IMPORTER_EXPORTER`, `PRIVATE_LABEL`. A company can have more than one type when the source supports each type. Private-label or OEM/ODM capability is not assumed.

## Category mapping

Mappings point at main category ids in the proposal catalog. They do not mean every subcategory or level-4 variant is stocked. `cat-41` is merchandising and is not a sourcing category.

Batch 2, also dated 2 December 2026, adds apparel, home textiles, footwear, bags, lighting, and sanitary manufacturers. Those new records include separate fields for a dealer program, a product catalog, and a reseller file. The first 23 records were not rewritten. A PDF catalog or an ordering portal is not treated as an API, XML, CSV, or EDI feed unless the source names that protocol.

## Safety

No supplier account was opened. No credential, feed, or order was used. Sales stay closed. A later integration still needs commercial approval and a separate technical change.
