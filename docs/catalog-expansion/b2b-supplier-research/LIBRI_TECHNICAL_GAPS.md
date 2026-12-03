# Libri technical gaps

Research date: 3 December 2026 (Europe/Berlin). Candidate `sup-041`, Libri GmbH. Official pages only. No file was downloaded, no account was opened, and the draft was not sent. The decision in `LIBRI_APPROVAL_DECISION.md` stays `PENDING HUMAN APPROVAL`.

## Channels that must stay separate

| Channel | What the official page says | What it is not |
| --- | --- | --- |
| ONIX catalogue | German and English product-data pages: daily catalogue in ONIX, by FTP download or a web service, after an initial load. Availability and delivery-time text are inside the catalogue. | Not the hourly inventory file. |
| Inventory feed | Both pages name one Libri Inventory Feed (IVF), hourly, by FTP, with the retailer's own access data. | Not ONIX. Not an order. Not ASR. |
| XML order | Earlier Libri trade pages name Libri XML orders by FTP or web service. The 6 May 2025 FTP FAQ lists an `Order` directory apart from `IVF`. | Not the inventory file. |
| ASR | The 6 May 2025 FAQ lists `ASR` with the order directories, not with `IVF`. A Libri.Support FAQ changed on 10 July 2024 describes ASR as the dispatch receipt after handover to the carrier, available as XML and EANCOM by FTP and as a readable email. A direct fetch of that article URL on 3 December 2026 returned the support home shell, so the field list below rests on the retrieved article text and is not treated as a downloaded sample. | Not a stock file. |
| EANCOM | The same 10 July 2024 FAQ says a Direktversand order can be passed in a suitable EDI format and names EANCOM beside XML. | Not a catalogue feed. |
| Direktversand | The company page Libri.Direkt describes fulfillment to the end customer with Deutsche Post / DHL, including customs. The 10 July 2024 FAQ says no extra contract is required when the retailer can use the shipping interfaces or Mein.Libri. Mein.Libri itself is a portal. | The portal is not an API. |

## TXT versus CSV

Rechecked on 3 December 2026.

German page https://www.libri.de/de/fuer-den-handel/ecommerce/produktdaten-fuer-den-online-auftritt/ : the IVF is a TXT file with EAN, selling price, purchase price, stock, and weight.

English page https://www.libri.de/en/for-traders/ecommerce/product-data-for-ecommerce-erp/ : the IVF is a CSV file with EAN, price, stock, weight, and currency units. The page also says individual IVFs can be requested.

Both pages use the name Libri Inventory Feed and the abbreviation IVF. Both say hourly FTP with personal access data. Neither page is dated. Neither page says the two words are one format or two files. The request for an individual IVF does not resolve the format. The discrepancy stays unresolved. Detail remains in `LIBRI_FEED_FORMAT_DISCREPANCY.md`.

The 6 May 2025 FAQ is evidence that `IVF` is one catalogue-side directory name, separate from `Order` and `ASR`. It is not evidence that the file inside that directory is TXT, CSV, or both.

## Unpublished before any implementation

- File encoding.
- Delimiter, quoting, and decimal mark.
- Whether TXT and CSV are the same hourly file.
- Weight unit.
- Currency unit beyond the English phrase "currency units of the respective product group".
- Whether either price includes VAT.
- Whether the German selling price and purchase price are both present in the English "price".
- Whether stock is a unit count, a class, or a range. ONIX stock on the earlier support material is a class, not a unit count, and that statement was not repeated on the IVF pages.
- Order acknowledgement format, as distinct from ASR.
- Authentication beyond "personal access data". No credential was requested.

Libri selling prices must not become the Buzzard shelf price, and the purchase price must stay in `supplier_price`.
