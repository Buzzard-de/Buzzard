# Batch 12 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. No supplier was contacted. The Libri decision stays `PENDING HUMAN APPROVAL`. The German draft stays unsent. BEHNCKE stays unapproved. The sales lock was not changed. `productValidator.js` was not changed.

## Coverage

The registry now has 74 candidates. `sup-001` through `sup-061` keep their ids. All 74 stay `PARTIALLY_VERIFIED`. None is `VERIFIED`. Dual-role companies are now 22. Main coverage stays 57 of 57. Fifteen mains still have one candidate.

New records:

| Id | Company | Leaf | Class |
| --- | --- | --- | --- |
| sup-062 | Sterntaler GmbH | Baby clothing | Manufacturer and direct B2B |
| sup-063 | ARTDECO cosmetic GmbH | Makeup | Manufacturer and direct B2B |
| sup-064 | Hager & Werken GmbH & Co. KG | Oral care | Manufacturer and direct B2B |
| sup-065 | LIQUI MOLY GmbH | Oils | Manufacturer and direct B2B |
| sup-066 | TMD Friction Services GmbH | Brakes | Manufacturer. Direct B2B unknown |
| sup-067 | Continental Reifen Deutschland GmbH | Tyres | Manufacturer. Direct B2B unknown |
| sup-068 | GARDENA Deutschland GmbH | Irrigation | Manufacturer and direct B2B |
| sup-069 | WATERROWER \| NOHRD GmbH | Fitness equipment | Manufacturer. Direct B2B unknown |
| sup-070 | On AG | Running shoes | Manufacturer of uppers in Zurich. Direct B2B unknown |
| sup-071 | Oase Outdoors ApS | Camping tents | Direct B2B. Manufacture unknown |
| sup-072 | Roland Meinl Musikinstrumente GmbH & Co. KG | Musical instruments | Manufacturer. Direct B2B unknown |
| sup-073 | MOBOTIX AG | Security cameras | Manufacturer and direct B2B |
| sup-074 | Heckert Solar GmbH | Solar modules | Manufacturer. Direct B2B unknown |

Fragrance was not added. Mäurer & Wirtz mentions the specialist trade, and the reviewed official page did not state both a factory and a trade account.

## Single-supplier risk

Books, first aid, beverages, and toys remain the important single-candidate mains. No second official company was added for them. Seasonal decoration and mobile distribution are also single-sourced. Several newly shared mains still do not compete: makeup is not hair care, tents are not sleeping bags, and instruments are not event equipment.

## Deepening

Libri's English trader page calls the hourly inventory feed a CSV with EAN, price, stock, weight, and currency. Earlier pages called it TXT. The file was not downloaded, and the approval was not expanded. Landgard's 3 September 2017 page describes live shop prices, availability, images, and dropshipping. JAKO's EDI sentence belongs to a dealer merchandise system, not to a JAKO catalog feed. ZWILLING, TRIXIE, BEHNCKE, Adam Hall, and SPECK gained no new file format.

## Compatibility

The existing normalizer, price function, safety gate, and blocked order service remain the path. Research ids are not registered as adapters. The VAT validator still stores 19 when a rate is omitted. The safe later approach is to leave an omitted rate unset and block publication. That code was not changed.

## Blockers

- Libri approval is unsigned.
- BEHNCKE questions are unapproved.
- Fifteen mains have one candidate.
- Fragrance, vehicle batteries, vehicle lighting, and portable power stations have no candidate.
- No new feed was approved for download.
- Sales stay closed.
