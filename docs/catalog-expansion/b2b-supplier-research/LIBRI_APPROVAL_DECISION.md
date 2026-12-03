# Libri approval decision

Decision: **PENDING HUMAN APPROVAL**

Approver: not assigned

Approval date: not assigned

Prepared: 3 December 2026 (Europe/Berlin). Candidate `sup-041`, Libri GmbH. Branch `cursor/b2b-supplier-discovery-c293`.

This record does not select APPROVED or REJECTED. No person has signed it. No message has been sent.

## Scope

One written technical-documentation request only.

Authorized recipient, if a later send permission exists: Libri.

The request may ask only for:

1. The ONIX 3.1 field guide.
2. One synthetic hourly TXT inventory sample, or a column specification if Libri will not provide a sample.
3. The Libri XML order specification.
4. The availability web-service specification.
5. The ASR shipment-receipt specification.
6. The Direktversand specification, limited to address elements and ship types in that specification.

Items 3 to 6 are the split of item 3 in `LIBRI_DOCUMENT_REQUEST_APPROVAL.md`. The split adds no subject.

## Review of the approval package

The package already named these six subjects. Two points were wider than a documentation request and are excluded. They are not added to the draft.

- The image row asked how an access key is issued. That is a credential question. It is out of scope.
- The Direktversand row asked what Libri needs before it will ship to an end customer. That can be read as commercial onboarding. The request may ask only for address-element names and which ship types carry a tracking identity.
- A minimum order and which countries may open an account are unresolved, and they are not part of this request.
- The package said a named person may send the questions after approval. That is narrowed. A signature is not permission to transmit.

No other question was added.

## Explicit exclusions

This decision, even if later marked APPROVED, does not allow:

- Sending the draft, until a separate send permission is recorded.
- Contacting BEHNCKE. `BEHNCKE_DATANORM_QUESTIONS.md` stays unapproved.
- Opening an account, accepting terms, or paying a fee.
- Asking for a quotation, a credit line, or a purchase.
- Asking for live retailer data, end-customer data, FTP credentials, or image keys.
- Downloading a live catalog or connecting a feed.
- Writing the live database, coding an adapter, or changing the sales lock.
- An AI worker purchasing stock.

## Outcomes

A person writes one of these, with their name and the date. Neither is selected here.

### APPROVED

The scope above is accepted. The German draft may be considered for a separate send permission. APPROVED does not send the draft and does not retrieve a file.

### REJECTED

The request is not sent. The draft stays in the repository as an unsent text. No Libri document is requested.

## Evidence required after a future approval

| Step | Evidence |
| --- | --- |
| Signature | Approver name, date, and the word APPROVED or REJECTED in this file, or a signed copy stored outside git. |
| Send permission | A second named permission that quotes this scope and names the sender. |
| Transmission | The exact text sent, the time, and the channel. |
| Response | Libri's reply, or the fact that none arrived. |
| Files | Where a received specification was stored. Not in git. Not in the live database. |

## Audit trail

Record, for each step that actually happens:

- Who acted, and when (Europe/Berlin).
- Which git commit of this file and of the draft was in force.
- The decision word, or the send permission.
- The recipient. Libri only.
- What was sent, matching the draft or a recorded difference.
- What came back.
- A statement that no account was opened and the sales lock was not changed.

Until the decision line at the top changes, the audit trail has one entry: this file was written, the decision is pending, and nothing was sent.

## Process after a future signature

1. Read the signature and confirm the decision word, the name, and the date.
2. Confirm the signed scope is the six documents above and the exclusions in this file.
3. Obtain a separate permission to send. Do not send on the signature alone.
4. Send only `LIBRI_DOCUMENT_REQUEST_DRAFT.md`, unchanged, or record any edit in the audit trail before sending.
5. Record Libri's response.
6. A person reviews any documentation received. Unknown fields stay unknown.
7. A real commercial file, including a live inventory hour or a live catalog, needs a further authorization.
8. Adapter code or a connection needs another approval. The sales lock stays closed unless a separate sales decision changes it.
