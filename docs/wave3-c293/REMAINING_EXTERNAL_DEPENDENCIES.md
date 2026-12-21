# Remaining external dependencies — wave 3

No paid SaaS or paid API was purchased. No live external call was authorized or sent.

| Dependency | Needed for | Status | Local behavior |
| --- | --- | --- | --- |
| Real supplier APIs and credentials | live catalog, price, stock | EXTERNAL ACCESS REQUIRED | unified dry-run store; purchased false |
| Amazon, eBay, Kaufland, Allegro, bol.com, Cdiscount, OTTO, eMAG, Skroutz accounts | live marketplace sync | EXTERNAL ACCESS REQUIRED | sandbox only; published false |
| PayPal, Deutsche Bank, SEPA | live payment | EXTERNAL ACCESS REQUIRED | unpaid dry-run |
| DHL, DPD, GLS, Hermes, UPS, Amazon Logistics | live labels and tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| Official VAT sources; EE, RO, SK conflict resolution | chargeable tax | EXTERNAL ACCESS REQUIRED | vatVerified false; conflicts unresolved |
| Official customs sources | duty and import VAT | EXTERNAL ACCESS REQUIRED | customs unverified |
| Official sanctions lists | CLEAR decisions | EXTERNAL ACCESS REQUIRED | never CLEAR |
| Live FX provider | non-fixture conversion | EXTERNAL ACCESS REQUIRED | fixture FX only |
| Live identity provider | production human approval | EXTERNAL ACCESS REQUIRED | local dry-run session registry only; caller flags ignored |
| Hosted LLM / Pusat factory | live AI | EXTERNAL ACCESS REQUIRED | 31 systems remain NOT LIVE |
| Production catalog DB | live PIM and WMS | BLOCKED for this wave | isolated SQLite only |
| Production `server.js` mount without catalog open | live plugin process | NEEDS HUMAN APPROVAL | isolated host only; `server.js` not started |

Sales stay closed. `STOCK_BUY` stays `BLOCKED`. Human review is required before any merge or lock change.
