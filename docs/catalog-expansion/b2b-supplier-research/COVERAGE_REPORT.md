# Coverage and research progress

Research date: 2 December 2026 (Europe/Berlin). Catalog baseline: `e912bf7b`, 7,849 nodes, pull request #520.

## Pull requests #520 and #521

Checked before the batch-2 commit, on 2 December 2026.

Pull request #520 is open at `e912bf7bfe562c6ce5f0fffee61630d7f18d3494`. Its base is `cursor/pim-catalog-foundation-c293`. It is not merged. Conversation comments, reviews, and inline review comments were empty. The Checks API returned no check runs for that commit.

Pull request #521 is open at `7f56c164da3bcbe824d31379a4129f9a23af602f`, stacked on #520. Its base is `cursor/mega-category-catalog-c293`. It is not merged. Conversation comments, reviews, and inline review comments were empty. The Checks API returned no check runs for that commit.

The quality workflow in `.github/workflows/ci.yml` runs on pull requests into `main` and on pushes to `main`. Neither pull request targets `main`, so that job was not scheduled. These checks are not green.

## Supplier registry

| Measure | Count |
| --- | ---: |
| Supplier candidates | 37 |
| VERIFIED as a whole record | 0 |
| PARTIALLY_VERIFIED | 37 |
| UNVERIFIED candidates | 0 |
| NOT_AVAILABLE candidates | 0 |
| Catalog nodes with a supplier attached | 0 of 7,849 |
| Sourcing mains with at least one candidate | 41 of 57 |
| Sourcing mains with no candidate | 16 |
| Merchandising main left unmapped | 1 (`cat-41`) |

`PARTIALLY_VERIFIED` means identity and the cited product scope are supported, while feed, stock, price, dropshipping, or minimum-order fields remain unanswered. No record is `VERIFIED` as a whole.

Batch 2 added 14 candidates: apparel, home textiles, footwear, bags, lighting, and sanitary. The first 23 records were kept.

## Confirmed catalogs and portals

- FALKE KGaA, `sup-025`: official B2B portal with dealer registration, ordering, order history, and PDF product catalogues. The catalogues describe colour, size, material, and care. They are not stated to be a price or stock feed. No API, XML, CSV, or EDI method is named.
- Viega, `sup-037`: a public 2025/2026 product catalogue PDF with article numbers. Prices, stock, and a data feed are not in that file.
- No other candidate in either batch has a confirmed reseller price file or a named product-data protocol. ALSO, from batch 1, still only describes a partner webshop without a protocol.

## Families researched

Batch 1 covered automotive, tools, industrial supply, construction, cleaning, appliances, kitchen and HoReCa equipment, office products, IT and electronics, packaging, agriculture, energy, garden equipment, pet food, toys, work safety, hair and laundry, food wholesale, protective eyewear, and non-medical laboratory equipment.

Batch 2 covered apparel, home textiles, footwear, bags and luggage, lighting, and sanitary and plumbing products. Deuter sleeping bags also touch camping. ORTLIEB camera bags touch photo only at that leaf. Hansgrohe kitchen faucets touch kitchen fittings. JAB ANSTOETZ upholstered furniture touches furniture.

## Families with no supplier coverage yet

Household goods, hobby, health, travel, seasonal goods, decoration, jewelry, pharmacy, beverages, music, books and media, gifts, crafts, pool and spa, luxury, and marine.

Food, pet food, pharmacy, beverages, and luxury remain limited by `HUMAN_APPROVAL.md` even where a wholesaler is listed.

## Next research batch

1. Household goods and small kitchenware manufacturers.
2. Sports apparel and travel luggage beyond backpacks.
3. Book and music wholesalers.
4. Photo equipment beyond camera bags, then crafts and pool equipment.
5. Jewelry, health products, and marine equipment only inside the existing approval limits.
6. Ask FALKE whether the portal download includes prices and stock before any integration work.
