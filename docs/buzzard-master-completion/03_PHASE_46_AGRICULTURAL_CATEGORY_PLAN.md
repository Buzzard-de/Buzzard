# Phase 46 — Agricultural machinery category preparation

Status: PARTIAL. This phase records the decision dependency. It does not change category IDs.

## Decision dependency

The live storefront category `cat-20` was renamed on `main` (commits `eb7ea9ac` and `ca1a34b6`, PRs #516 and #517) from “Tarım Ekipmanları” to “Traktör ve Tarım Makinaları ve Ekipmanları”, with the German display “Traktoren, Landmaschinen und Geräte”. The category id, slug, and `master_code` stayed in place. Livestock level-2 categories were kept. Card photos `cat-20-10` through `cat-20-17` were published.

This completion branch does not contain that live tree as its base. Changing ids, retiring categories, or applying a new nomenclature here would diverge from the approved live catalog.

## Required approval before any further category edit

A human approval must name all of the following before another category change is implemented:

1. The exact category id that may change, or an explicit statement that no id may change.
2. The approved Turkish display name and the approved German display name.
3. Whether any existing level-2 id is retired, and the replacement id if one is.
4. Confirmation that the change is applied on `main`, which is the branch GitHub Pages deploys.

Until that approval exists, category ids on this branch stay as they are. No category file is edited by phases 33–50.
