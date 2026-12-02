# Category decisions that need a person

This catalog does not apply any of the following. Each item stays a proposal until a named approval says otherwise.

## Regulated or sensitive ranges

- `cat-45` Apotheke & Medizinprodukte. Consumer monitors, first aid, supplements, and care aids are listed as product types only. Prescription medicines, diagnostic claims, and pharmacy fulfillment are out of this catalog.
- `cat-46-04` wine, beer, and spirits, including the alcohol-free alternative leaf. Age gates and licensing are not enabled.
- `cat-25` food and `cat-26` pet food, including special diets. Storage, allergen, and feed-law rules are not implemented.
- `cat-53` luxury, collectibles, and antiques. Authenticity, provenance, and payment holds are not implemented.
- Contact lenses, prescription eyewear fulfillment, life jackets, pyrotechnics, marine fuel, and licensed radios are not given proposed nodes.
- Weapons, ammunition, tobacco, nicotine, and live animals are excluded sectors. `cat-50` flowers and pot plants are goods, not live-animal trade.

## New mains

These ids do not exist in the shop tree:

- `prop-cat-54` Optical and eyewear
- `prop-cat-55` Marine and boating
- `prop-cat-56` HoReCa supplies
- `prop-cat-57` Printing, labels, and retail supplies
- `prop-cat-58` Laboratory supplies, non-medical

## Overlaps to resolve before any merge of trees

- `cat-28` and `cat-30` share the live name Industrie & Gewerbebedarf.
- `cat-01-06` Haushaltstextilien overlaps `cat-42` Heimtextilien.
- `cat-02` Kosmetik & Körperpflege overlaps `cat-44` Körperpflege.
- `cat-04` Büro, Schule & Schreibwaren overlaps `cat-47` Kinder & Schule.
- `cat-05` Automotive & Kfz overlaps `cat-39` Fahrzeug & Mobilität.
- `cat-20` is Landwirtschaft & Agrar in the shop tree. The smart-menu bridge also has a `cat-20` entry aimed at a lighting `bz` category. This catalog does not change that bridge and does not rename `cat-20`.

## Labels

Many live level-3 names are Turkish, or broken transliterations, stored in the German name field. Examples include Elbise and h-rka. This catalog preserves them. A translation or slug cleanup needs its own approval.

## Merchandising

`cat-41` Allgemeine Produkte & Marktplatz is a slot tree, not a sourcing tree. Proposed children under it are slot names. Suppliers should be mapped to the real product category.

## What this catalog does not approve

No production database change, no live id change, no storefront behavior change, no sales enablement, no supplier connection, no order, no merge, and no deploy.
