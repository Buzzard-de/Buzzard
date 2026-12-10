# Batch 7 research report

Research date: 3 December 2026 (Europe/Berlin). Existing ids `sup-001` through `sup-054` were kept. Technical evidence was added to eight of them. Five new candidates, `sup-055` through `sup-059`, cover the five mains that had no candidate. No account was opened, no commercial file was downloaded, and no live category id was changed. Every record stays `PARTIALLY_VERIFIED`. `CONFIRMED` is unused.

## Technical result

Libri is the only candidate with a documented path that could later support automation: ONIX 3.1 daily, an hourly TXT inventory file with EAN and both prices, Libri XML orders, a web-service availability check, and an ASR shipment receipt. ONIX stock is a class, not an exact unit count. The Excel field guide was not downloaded.

BEHNCKE names DATANORM and a trade price list for registered business customers. Stock columns, the DATANORM version, and the refresh interval were not stated. The shop says it does not ship to end customers.

Adam Hall GmbH documents real-time stock and personal prices in its own shop. No German API, XML, CSV, EDI, or DATANORM export was found. North American dealer conditions were not copied onto this company.

Kaemingk documents a resale-only account and GS1- and EDI-compatible article downloads from an order summary. That is not a live stock API. The minimum order exists and the amount was not published. Own manufacture stays unknown.

SPECK documents Open Datacheck product data in unnamed common formats, and acceptance by written confirmation or shipment. BRESSER documents an entrepreneur-only shop and email acceptance. FALLER documents entrepreneur terms dated March 2017 and freight-free shipping in Germany from 150 euro net. VAUDE documents stock display and branch orders for specialist retailers in Germany, Austria, and Switzerland.

The full labels are in `COMMERCIAL_TECHNICAL_VERIFICATION.md`. The rank is in `SUPPLIER_INTEGRATION_READINESS.md`.

## New candidates

| Id | Company | Main | Manufacturer | Direct B2B | Limit |
| --- | --- | --- | --- | --- | --- |
| sup-055 | J. Fischer & Sohn KG | cat-43 | true | unknown | Jeweler locator only. No account terms. |
| sup-056 | W. Söhngen GmbH | cat-45 | true | unknown | First aid and dressings. No drugs, no AED. |
| sup-057 | Gerolsteiner Brunnen GmbH & Co. KG | cat-46 | true | unknown | Mineral water and non-alcoholic soft drinks. No alcohol, no Heilwasser. |
| sup-058 | Montblanc-Simplo GmbH | cat-53 | true | unknown | Writing instruments. Authenticity is not approved. The online seller is Global-e. |
| sup-059 | Reckmann Yacht Equipment GmbH | prop-cat-55 | true | unknown | Furling, rigging, hydraulics, and shading. No life jackets, fuel, or radios. |

A factory or a dealer locator was not recorded as direct B2B supply. None of the five is a new dual-role company.

## Coverage that was already thin

Flowers already have Landgard, `sup-051`, from batch 6. Team-sports apparel has JAKO, `sup-052`, as a dealer supplier. JAKO's own factory is still not stated. VAUDE's cited factory page still covers bags and packs.

## Counts

59 candidates. 0 `VERIFIED` as a whole record. 59 `PARTIALLY_VERIFIED`. 15 dual-role companies, unchanged. 57 of 57 sourcing mains have at least one candidate. `cat-41` stays unmapped because it is merchandising.

## Blockers

No feed is connected. Libri and BEHNCKE still need a person before any file is retrieved. The five new mains still need a person under `HUMAN_APPROVAL.md`. Prescription medicines, weapons, tobacco, alcohol, and the excluded marine items were not added.
