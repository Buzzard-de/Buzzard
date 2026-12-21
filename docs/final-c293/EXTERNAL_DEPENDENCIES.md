# External dependencies — final completion wave

No paid SaaS or paid API was purchased. No live external call was authorized or sent.

| Dependency | Needed for | Status | Local behavior |
| --- | --- | --- | --- |
| Real supplier APIs and credentials | live catalog, price, stock | EXTERNAL ACCESS REQUIRED | dry-run adapters; purchased false |
| Amazon seller account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox.buzzard.local only |
| eBay account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| Kaufland account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| Allegro account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| bol.com account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| Cdiscount account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| OTTO account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| eMAG account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| Skroutz account | live listing, price, stock, orders | EXTERNAL ACCESS REQUIRED | sandbox only |
| PayPal live credentials | capture and refunds | EXTERNAL ACCESS REQUIRED | unpaid dry-run |
| Deutsche Bank live credentials | transfers | EXTERNAL ACCESS REQUIRED | local dry-run |
| SEPA creditor / IBAN live setup | collection | EXTERNAL ACCESS REQUIRED | local document only |
| DHL credentials | live quotes, labels, tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| DPD credentials | live quotes, labels, tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| GLS credentials | live quotes, labels, tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| Hermes credentials | live quotes, labels, tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| UPS credentials | live quotes, labels, tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| Amazon Logistics credentials | live labels and tracking | EXTERNAL ACCESS REQUIRED | labels refused |
| Official VAT sources, including EE/RO/SK resolution | chargeable tax | EXTERNAL ACCESS REQUIRED | vatVerified false; conflicts unresolved |
| Official customs tariff sources | duty and import VAT | EXTERNAL ACCESS REQUIRED | customs unverified |
| Official sanctions lists | CLEAR decisions | EXTERNAL ACCESS REQUIRED | never CLEAR |
| Live FX provider | non-fixture currency conversion | EXTERNAL ACCESS REQUIRED | fixture FX only; liveFx refused |
| Live identity provider | signed-in human approval | EXTERNAL ACCESS REQUIRED | local token / session double only |
| Hosted LLM / Pusat factory | live AI | EXTERNAL ACCESS REQUIRED | rule-based local runtimes only |
| Production catalog DB | live PIM and WMS | BLOCKED for this wave | isolated SQLite only |

Open-source and local fixtures were used for dry-run verification.
