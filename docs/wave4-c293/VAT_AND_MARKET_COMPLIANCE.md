# VAT and market compliance

Date: 21 December 2026, Europe/Berlin  
Groups: G04, G07  
Live: NOT VERIFIED

## Pricing chain

Quotes include supplier cost, shipping, marketplace fee, payment fee, and return reserve in local dry-run form. Client attempts to set `vatVerified` or `chargeable` true are refused as non-writable. Envelope forces `vatVerified: false` and `chargeable: false`.

Independent quote with `vatVerified: true` and `chargeable: true` still returned both flags false.

## VAT sources

- DE local rate can be shown as 0.19 and still `vatVerified: false`
- EE, RO, SK return `LOCAL_SOURCE_CONFLICT`, `vatVerified: false`
- `vatVerifiedCount` remains 0
- official source remains false
- production approval remains withheld

EE/RO/SK is an open risk record. It is not resolved.

## Customs and currency

Customs bridge keeps `customsVerified: false` and `liveCustomsApi: false`. Live FX remains EXTERNAL ACCESS REQUIRED. Fixture FX only.

## Sales effect

Unverified VAT cannot make a quote chargeable while sales are closed. `BUZZARD_SALES_ENABLED=0`.
