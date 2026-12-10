# First supplier candidate assessment

Research date: 3 December 2026 (Europe/Berlin).

No supplier is ready for live integration. No supplier is ready for a parser. The four named-file companies were scored only on evidence already recorded.

| Criterion | Libri | Kaemingk | SPECK | BEHNCKE |
| --- | --- | --- | --- | --- |
| Public technical documentation | Separate channels are named | A standard family is named, not a file type | A portal and a data service are named, not formats | A standard name and a price list are named, not a version |
| Catalogue format clarity | ONIX is named. Elements are unpublished | File type unpublished | Formats unpublished | Version unpublished |
| Inventory format clarity | Fields are named. TXT versus CSV is open. Stock unit is unpublished | No stock feed named | No stock feed named | No stock column named |
| Order protocol clarity | Libri XML is named. Elements and acknowledgement are unpublished | Portal only | Written confirmation only | Shop only |
| Shipment protocol clarity | ASR is named as XML and EANCOM. The field list is not a held sample | Unpublished | Unpublished | Unpublished |
| Product identifier quality | EAN is named. ONIX text says EAN is not always unique | EAN in the file was not named | EAN was not named | Article number is named. EAN was not named |
| Commercial approval | Pending | Absent | Absent | Absent |
| Authorized test data | None | None | None | None |
| Fit to the existing architecture | Purchase and recommended amounts have named German fields. They still cannot be read from a file | No amount to store | No amount to store | An amount exists only inside an unpublished list |

Libri is the first candidate for technical preparation because it is the only one that names a catalogue, an inventory file, an order message, and a shipment notice as separate channels. Preparation means the mapping in `LIBRI_TECHNICAL_PREPARATION.md`. It does not mean an adapter, a download, or a live connection. Approval stays `PENDING HUMAN APPROVAL`.
