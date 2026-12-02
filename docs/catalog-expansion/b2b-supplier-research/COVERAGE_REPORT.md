# Coverage and research progress

Research date: 2 December 2026 (Europe/Berlin). Catalog baseline: `e912bf7b`, 7,849 nodes, pull request #520.

## Pull request #520

The pull request is open. Head and local branch are `e912bf7bfe562c6ce5f0fffee61630d7f18d3494`. Base is `cursor/pim-catalog-foundation-c293`. It is not merged. Conversation comments, reviews, and inline review comments were empty when checked.

GitHub Actions did not run on this commit. The Checks API returned no check runs. The combined commit status has zero statuses. The quality workflow in `.github/workflows/ci.yml` runs on pull requests whose base is `main`, and on pushes to `main`. Pull request #520 targets `cursor/pim-catalog-foundation-c293`, so the quality job was not scheduled. This report does not call those checks green.

## Supplier batch

| Measure | Count |
| --- | ---: |
| Supplier candidates | 23 |
| VERIFIED | 0 |
| PARTIALLY_VERIFIED | 23 |
| UNVERIFIED candidates | 0 |
| NOT_AVAILABLE candidates | 0 |
| Catalog nodes with a supplier attached | 0 of 7,849 |
| Sourcing mains with at least one candidate | 33 of 57 |
| Sourcing mains with no candidate | 24 |
| Merchandising main left unmapped | 1 (`cat-41`) |

`PARTIALLY_VERIFIED` means the company, country, type, and cited product scope come from an official page or filing. Dropshipping, a stated API/XML/CSV/EDI specification, and minimum order quantity were not found for any candidate. Three companies have a verified business-customer statement: Lyreco, ALSO, and METRO. That does not upgrade the whole record, because the feed and order fields are still unknown.

## Families researched

Automotive, tools, industrial supply, construction, cleaning, appliances, kitchen and HoReCa equipment, office and workplace products, IT and electronics, mobile devices through IT distribution, packaging, agriculture, energy, garden power equipment, pet food, toys, work safety, hair and laundry, food wholesale, protective eyewear, and non-medical laboratory equipment.

## Families with no supplier coverage yet

Textiles and apparel, home textiles, shoes, bags, general household goods, hobby, lighting, sanitary, health, travel, camping, seasonal goods, decoration, photo and video, jewelry, pharmacy, beverages, music, books and media, gifts, crafts, pool and spa, luxury, and marine.

Food, pet food, pharmacy, beverages, and luxury remain limited by `HUMAN_APPROVAL.md` even where a wholesaler is listed.

## Next research batch

1. Apparel and home-textile manufacturers, then footwear and bags.
2. Lighting and sanitary manufacturers.
3. Sports apparel, camping, and travel brands that sell through authorized distributors.
4. Book and music wholesalers, photo equipment, and craft manufacturers.
5. Optical prescription and marine equipment, only with the existing approval limits.
6. For the 23 current candidates, ask each company whether a reseller file exists. Do not guess the protocol.
