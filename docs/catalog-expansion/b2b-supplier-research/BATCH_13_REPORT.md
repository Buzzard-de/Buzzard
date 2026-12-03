# Batch 13 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. No supplier was contacted. The Libri decision stays `PENDING HUMAN APPROVAL`. BEHNCKE stays unapproved. The sales lock was not changed. `productValidator.js` was not changed.

## Coverage

The registry now has 82 candidates. `sup-001` through `sup-074` keep their ids. All 82 stay `PARTIALLY_VERIFIED`. Dual-role companies are now 27. Main coverage stays 57 of 57. Nine mains still have one candidate.

New records: Holthaus Medical, Adelholzener, BOLTZE, KOMSA, PLAYMOBIL, HELLA, Mäurer & Wirtz, and Instagrid.

## Automated data

Named product files or messages remain Libri, Kaemingk, SPECK, and BEHNCKE. KOMSA names dropshipping and does not name a protocol. Portals at GARDENA and BOLTZE are not APIs. JAKO's EDI sentence belongs to a dealer till and is not a JAKO feed.

## Backups

First aid, beverages, seasonal decoration, mobile distribution, and toys now have a second candidate. Fragrance, vehicle lighting, and portable power stations now have a named company. Books stay with Libri because the Zeitfracht pages split the business across more than one legal entity. Vehicle starter batteries stay open.

## Libri TXT and CSV

The German trader page calls the hourly Inventory Feed a TXT file with EAN, selling price, purchase price, stock, and weight. The English page calls the same named feed a CSV file with EAN, price, stock, weight, and currency units. Neither page is dated. Whether they are one file or two is unresolved. No file was downloaded and the approval text was not changed.

## VAT

The validator still stores 19 when `vat_rate` is omitted. The proposal is to leave a missing rate unset, block publication, resolve the country explicitly, keep purchase and selling prices apart, and audit a human override. That code was not written.

## Blockers

- Libri approval is unsigned.
- BEHNCKE questions are unapproved.
- The inventory-file format conflict is unresolved.
- Books and vehicle batteries have no second confirmed source.
- Instagrid's own factory is unconfirmed.
- No account was opened and no commercial file was downloaded.
- Sales stay closed.
