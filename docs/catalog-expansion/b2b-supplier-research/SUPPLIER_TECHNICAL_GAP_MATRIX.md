# Supplier technical gap matrix

Research date: 3 December 2026 (Europe/Berlin). No candidate was added. A portal, a webservice, and a written order are not an API. Implementation status is the Buzzard code, not the supplier's commercial page.

Columns: A commercial eligibility, B named protocol, C public technical documentation, D account or credential, E human approval, F implementation.

| Company | A Commercial | B Protocol | C Public documentation | D Credential | E Approval | F Implementation |
| --- | --- | --- | --- | --- | --- | --- |
| Libri | DOCUMENTED wholesale to retailers | ONIX, hourly IVF with TXT versus CSV unresolved, Libri XML, ASR, EANCOM, Libri.Direkt | Channel names and some fields. Schema, encoding, delimiter, VAT, and stock unit unpublished | Required. Not requested | `PENDING HUMAN APPROVAL` | Not registered. Not implemented |
| BEHNCKE | DOCUMENTED business shop | DATANORM name and a price list. Shop order is not a file | Version, columns, stock, VAT, and refresh unpublished. Dropshipping `NOT_AVAILABLE` | Logged-in business account. Not opened | Question list `NOT A REQUEST` | Not registered. No DATANORM parser |
| Kaemingk | DOCUMENTED resale account | GS1- and EDI-compatible article download from the order overview | File type, fields, and stock unpublished. The overview is a portal | Account required. Not opened | Not requested | Not registered. No EDI parser |
| SPECK | DOCUMENTED wholesaler terms | Open Datacheck | Format names unpublished | Not a self-service account on the cited page | Not requested | Not registered |
| Adam Hall | DOCUMENTED entrepreneur shop | None | Shop stock and price are a display | Shop registration. Not opened | Not requested | Not registered. A shop is not an adapter |
| Landgard | DOCUMENTED reseller cash-and-carry and a 2017 shop text | None | 2017 page describes prices, images, and dropshipping. No file format | Shop not opened | Not requested | Not registered |
| GARDENA | DOCUMENTED dealer-portal terms | None | Portal terms only. Terms not accepted | Portal account. Not opened | Not requested | Not registered |
| KOMSA | DOCUMENTED dealer distribution and a named dropshipping service | None | "Schnittstellenanbindung" names no protocol | Not requested | Not requested | Not registered |
| HELLA | DOCUMENTED aftermarket supply to wholesalers | None | About 70,000 parts and a data-management sentence. No format | Not requested | Not requested | Not registered |
| Holthaus | DOCUMENTED own sales desk | None | One product page shows REF and EAN. That page is not a feed | Not requested | Not requested | Not registered |

None of the ten is software-ready, tested against its own file, or production-ready. All ten are externally blocked.
