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
| Supplier candidates | 54 |
| VERIFIED as a whole record | 0 |
| PARTIALLY_VERIFIED | 54 |
| UNVERIFIED candidates | 0 |
| NOT_AVAILABLE candidates | 0 |
| Catalog nodes with a supplier attached | 0 of 7,849 |
| Sourcing mains with at least one candidate | 52 of 57 |
| Sourcing mains with no candidate | 5 |
| Merchandising main left unmapped | 1 (`cat-41`) |

`PARTIALLY_VERIFIED` means identity and the cited product scope are supported, while feed, stock, price, dropshipping, or minimum-order fields remain unanswered. No record is `VERIFIED` as a whole.

Batch 2 added 14 candidates: apparel, home textiles, footwear, bags, lighting, and sanitary. The first 23 records were kept.

The dual-role pass reassessed all 37 of those records and added Strauss and MASCOT. Seven companies from that pass are both a manufacturer and a direct B2B supplier: Würth, Hoffmann, FALKE, JAB ANSTOETZ, TRILUX, Strauss, and MASCOT.

Batch 4 added eight candidates for previously empty or thin categories. Adam Hall, BRESSER, and VAUDE are new dual-role companies. Leifheit, STAEDTLER, and RIMOWA are manufacturers whose direct B2B path stays unknown. Libri and Kaemingk are direct B2B wholesalers whose own manufacture stays unknown.

## Confirmed catalogs and portals

- FALKE KGaA, `sup-025`: official B2B portal with dealer registration, ordering, order history, and PDF product catalogues. The catalogues describe colour, size, material, and care. They are not stated to be a price or stock feed. EDI on the supplier-requirements page is for companies delivering to FALKE, not a reseller feed.
- ALSO, `sup-007`: partner webshop. The protocol was not specified.
- Würth, `sup-001`: online shop and e-procurement for trade and industry. The protocol was not named.
- Hoffmann, `sup-002`: more than 120,000 catalogue items, including own GARANT and HOLEX products and more than 500 other brands. A data-file format was not stated.
- Strauss, `sup-038`: catalogues and an online shop with B2B prices. The company states that it does not offer a separate reseller discount.
- MASCOT, `sup-039`: company shop with net prices. A reseller file was not linked.
- Viega, `sup-037`: a public 2025/2026 product catalogue PDF with article numbers. Prices, stock, and a data feed are not in that file.
- Adam Hall, `sup-042`: B2B web shop with real-time stock and personal prices. No protocol was named.
- BRESSER, `sup-045`: business-only online shop. No feed protocol was named.
- VAUDE, `sup-046`: dealer portal that shows which articles are in stock and accepts orders from specialist retailers in Germany, Austria, and Switzerland. No protocol was named.
- Kaemingk, `sup-043`: B2B account and downloadable product data and media. The file type and prices were not stated. A minimum order exists and the amount varies by region.
- Libri documents an hourly TXT Inventory Feed with EAN, selling price, purchase price, stock, and weight, plus ONIX catalog data and Libri XML ordering. The files were not downloaded.
- Kaemingk documents GS1- and EDI-compatible article data from an order summary. Stock and price fields were not named.
- SPECK documents product data through Open Datacheck. The format names and prices were not stated.
- BEHNCKE states a trade price list with article numbers and prices, and DATANORM downloads for registered business customers. The files were not downloaded.
- No candidate is connected to a feed.

## Families researched

Batch 1 covered automotive, tools, industrial supply, construction, cleaning, appliances, kitchen and HoReCa equipment, office products, IT and electronics, packaging, agriculture, energy, garden equipment, pet food, toys, work safety, hair and laundry, food wholesale, protective eyewear, and non-medical laboratory equipment.

Batch 2 covered apparel, home textiles, footwear, bags and luggage, lighting, and sanitary and plumbing products. Deuter sleeping bags also touch camping. ORTLIEB camera bags touch photo only at that leaf. Hansgrohe kitchen faucets touch kitchen fittings. JAB ANSTOETZ upholstered furniture touches furniture.

## Families with no supplier coverage yet

Jewelry, pharmacy, beverages, luxury, and marine. Beurer's medical-device lines are outside the usable health scope. JAKO supplies team-sports apparel to dealers. Its own factory was not stated. VAUDE's cited factory page covers bags and packs.

Food, pet food, pharmacy, beverages, and luxury remain limited by `HUMAN_APPROVAL.md` even where a wholesaler is listed.

## Next research batch

1. Sports apparel whose own factory is stated. JAKO names production partners, not its own plant.
2. Marine equipment only inside the existing approval limits.
3. Pool covers, spas, and chemicals only where an official page states manufacture and trade supply.
4. Jewelry, pharmacy, beverages, and luxury stay behind `HUMAN_APPROVAL.md`.
5. A person can later review Libri's documented ONIX and Inventory Feed, and BEHNCKE's trade price list and DATANORM files. No file is connected.
