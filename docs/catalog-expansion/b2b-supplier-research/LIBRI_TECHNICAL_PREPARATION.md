# Libri technical preparation

Research date: 3 December 2026 (Europe/Berlin). Candidate `sup-041`. This is not an adapter. No file was downloaded. Approval stays `PENDING HUMAN APPROVAL`. The German draft stays unsent.

## Channels

These stay separate. One channel is not evidence for another.

| Channel | Named by Libri | Not the same as |
| --- | --- | --- |
| ONIX catalogue | Daily, FTP or web service, after an initial load | The hourly inventory feed |
| Inventory feed | Hourly FTP. German page: TXT. English page: CSV | ONIX, orders, ASR |
| XML orders | Libri XML by FTP or web service | The inventory file |
| ASR | Dispatch receipt after carrier handover. XML and EANCOM by FTP, readable email | A stock file and an order acknowledgement |
| EANCOM | Named for Direktversand and for ASR | A catalogue |
| Libri.Direkt | Fulfillment to the end customer | Mein.Libri, which is a portal |

The TXT versus CSV discrepancy is unchanged. The 6 May 2025 FAQ shows `IVF` as a directory name beside `Order` and `ASR`. It does not say the file is TXT, CSV, or both.

## Fields that can be mapped, and only those

| Named field | Where it was named | Sandbox target | Rule |
| --- | --- | --- | --- |
| EAN | Both IVF pages | Match key | Same EAN from another supplier is another offer. ONIX text says EAN is not always unique, so EAN alone is not proof inside ONIX. |
| Selling price | German IVF page | `recommended_amount` | Not the shelf `price`. |
| Purchase price | German IVF page | `purchase_amount` | Not the shelf `price`. |
| Price | English IVF page | Unmapped | One word covers what the German page splits into two prices. |
| Currency units | English IVF page | Unmapped | The phrase is not a column name. |
| Stock | Both IVF pages | Unmapped | Unit, class, or range was not stated. Do not store 0. |
| Weight | Both IVF pages | Unmapped | Unit was not stated. |

Price basis stays `UNKNOWN`. VAT status stays `UNKNOWN`. No element name from ONIX, Libri XML, or EANCOM is invented here.

## Gaps that block a parser

- Encoding, delimiter, quoting, and decimal mark.
- Whether the German and English pages describe one hourly file.
- VAT treatment of either price.
- Stock semantics.
- Order acknowledgement, as distinct from ASR.
- ASR field list held as a sample. The 10 July 2024 article was not re-fetched as a file on 3 December 2026.
- A Libri idempotency key. None is documented, so none is assumed.
- Retry behavior. None is documented.

Until those lines are filled from a Libri document, no Libri fixture parser should be written.
