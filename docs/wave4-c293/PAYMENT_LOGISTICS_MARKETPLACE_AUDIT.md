# Payment, logistics, and marketplace audit

Date: 21 December 2026, Europe/Berlin  
Groups: G06, G10  
Live: NOT VERIFIED

## Marketplace

Sandbox adapters keep `published: false` and `live: false`. Real account access remains EXTERNAL ACCESS REQUIRED. Independent host status: marketplace `live: false`, `published: false`. No real listing or order was published.

Product/price/stock payloads stay dry-run. Marketplace fee values used by pricing are local, not live channel invoices.

## Payment and logistics

- PayPal dry-run stays unpaid
- capture is refused
- Deutsche Bank and SEPA stay local
- DHL/DPD/GLS/Hermes/UPS/Amazon labels refused
- independent label POST returned `ok: false`, `labelPurchased: false`, `EXTERNAL_ACCESS_REQUIRED`
- credentials present still block live verification

No real payment, label, or shipment was created.

## External dependencies

PayPal, Deutsche Bank, SEPA, DHL, DPD, GLS, Hermes, UPS, Amazon Logistics, Amazon, eBay, Kaufland, Allegro, bol.com, Cdiscount, OTTO, eMAG, Skroutz.
