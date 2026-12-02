# Proposed category id mapping

This plan is separate from the live category source. Nothing here is written to `data/buzzard_categories.json`.

## Preserve

Every current node keeps its id, slug, live label, level, and parent. The audit found 1,867 live nodes: 53 mains, 345 subcategories, and 1,469 level-3 nodes. There are no live level-4 nodes. Those ids stay `cat-*`.

Do not delete, reuse, or renumber an existing id. Do not change a live slug to make a proposed sibling fit. If a proposed slug would collide with a live sibling, the generator skips that proposal.

## Propose

A new node id is `prop-` plus the parent key plus a two-digit index. The parent key is the parent id without a leading `prop-`. A product under live `cat-01-06` is `prop-cat-01-06-01`. A child of new main `prop-cat-54` is `prop-cat-54-01`. A product under that child is `prop-cat-54-01-01`, and a level-4 variant of that product is `prop-cat-54-01-01-01`. New mains that are not in the shop tree use `prop-cat-54` through `prop-cat-58`.

`idStatus` is `EXISTING_PRESERVED` or `PROPOSED_NOT_LIVE`. A proposed id is not a database key and not a storefront route.

## Later assignment

A future approved change may give a proposed node a real `cat-*` id. That assignment needs a named decision, a free id that does not collide with the live tree, and a separate change to the category source. This catalog does not choose those live ids.

The parallel trees stay outside this mapping:

- `data/taxonomy/buzzard_master_kfz_category_tree_v1.json` uses ids such as `01.01`.
- `data/taxonomy/buzzard_master_48_main_categories_de.json` uses `bz.01` through `bz.48`.
- `lib/smartMenu/bridge.ts` is a partial shop-to-`bz` map and is not changed here.

## Supplier fields

Supplier mapping stays on the template: supplier type, brand, country, product range, integration method, dropshipping capability, stock and price feed, minimum order quantity, and shipping. Every value is null. Allowed later values are recorded on the catalog, but no supplier is assigned.
