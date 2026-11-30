# Buzzard country, server and warehouse directory

Researched 30 November 2026 (Europe/Berlin).

## Separation

A server location, an API region, a warehouse, a legal entity and a shipping promise are different facts. This pass verified none of them as a full country network.

| Fact | Count | Result |
| --- | ---: | --- |
| Data-center or server country publicly verified | 0 | Every supplier is marked SERVER_LOCATION_NOT_PUBLICLY_VERIFIED. A hostname such as api.element14.com or onedb.tecalliance.cn is not a data-center country. |
| Operating warehouse address publicly verified | 0 | No street address was confirmed. |
| Warehouse labels in an official sample payload | 2 | Farnell documentation example uses warehouse `LG1` with region label `Liege`, and `GB1` with region label `UK`. These are sample fields, not a directory of current sites. |
| Legal names on opened documents | 2 | ALSO Schweiz AG on the product-data terms. ALSO Nederland B.V. as the title of a Dutch FAQ. |
| API storefront parameters | 47 | Farnell `storeInfo.id` list. The documentation calls each id the region of the data store by country. |

## Farnell storeInfo.id

Source: https://partner.element14.com/docs/Product_Search_API_REST__Description

The page says this is the full list it prints. Mapping below uses only the country code that is already the first label of the id. `cpc`, `cpcireland`, `export`, `onecall`, `il`, `ru` and the Newark and element14 hosts outside that pattern are left unmapped.

| storeInfo.id | Mapped country code | EU-27 |
| --- | --- | --- |
| `bg.farnell.com` | BG | yes |
| `cz.farnell.com` | CZ | yes |
| `dk.farnell.com` | DK | yes |
| `at.farnell.com` | AT | yes |
| `ch.farnell.com` | CH | no |
| `de.farnell.com` | DE | yes |
| `cpc.farnell.com` | UNMAPPED | no |
| `cpcireland.farnell.com` | UNMAPPED | no |
| `export.farnell.com` | UNMAPPED | no |
| `onecall.farnell.com` | UNMAPPED | no |
| `ie.farnell.com` | IE | yes |
| `il.farnell.com` | UNMAPPED | no |
| `uk.farnell.com` | GB | no |
| `es.farnell.com` | ES | yes |
| `ee.farnell.com` | EE | yes |
| `fi.farnell.com` | FI | yes |
| `fr.farnell.com` | FR | yes |
| `hu.farnell.com` | HU | yes |
| `it.farnell.com` | IT | yes |
| `lt.farnell.com` | LT | yes |
| `lv.farnell.com` | LV | yes |
| `be.farnell.com` | BE | yes |
| `nl.farnell.com` | NL | yes |
| `no.farnell.com` | NO | no |
| `pl.farnell.com` | PL | yes |
| `pt.farnell.com` | PT | yes |
| `ro.farnell.com` | RO | yes |
| `ru.farnell.com` | UNMAPPED | no |
| `sk.farnell.com` | SK | yes |
| `si.farnell.com` | SI | yes |
| `se.farnell.com` | SE | yes |
| `tr.farnell.com` | TR | no |
| `canada.newark.com` | UNMAPPED | no |
| `mexico.newark.com` | UNMAPPED | no |
| `www.newark.com` | UNMAPPED | no |
| `cn.element14.com` | UNMAPPED | no |
| `au.element14.com` | UNMAPPED | no |
| `nz.element14.com` | UNMAPPED | no |
| `hk.element14.com` | UNMAPPED | no |
| `sg.element14.com` | UNMAPPED | no |
| `my.element14.com` | UNMAPPED | no |
| `ph.element14.com` | UNMAPPED | no |
| `th.element14.com` | UNMAPPED | no |
| `in.element14.com` | UNMAPPED | no |
| `tw.element14.com` | UNMAPPED | no |
| `kr.element14.com` | UNMAPPED | no |
| `vn.element14.com` | UNMAPPED | no |

EU-27 tax codes with no Farnell storefront id in that list: HR, CY, EL, LU, MT.

Greece is `EL` in `server/lib/commerce/ab27Tax.js` and `GR` in `data/buzzard_europe_countries.json`. Neither appears as a Farnell store id.

## Icecat CDN

The Icecat JSON manual says `live.icecat.biz` is served through a CDN from 18 November 2026, and that `live-origin.icecat.biz` is answered by Icecat servers. No city or country is given. Server location remains SERVER_LOCATION_NOT_PUBLICLY_VERIFIED.

## Inter Cars and TecDoc

Inter Cars documents a password-protected CSV host and a catalogue route. It does not, on the pages opened, list warehouse addresses. A Polish GTU invoice field is not a warehouse.

`onedb.tecalliance.cn` is a documented China OneDB host. It is not recorded here as the European TecDoc server.

