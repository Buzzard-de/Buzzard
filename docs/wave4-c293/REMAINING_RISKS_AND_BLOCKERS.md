# Remaining risks and blockers

Date: 21 December 2026, Europe/Berlin

## Merge blockers

1. Human review has not approved any of #559–#562.
2. CI did not run on these bases.
3. #561 depends on #559. Alone, G09 controller load fails.
4. Live verification is absent for every module.
5. Sales and stock-buy locks must stay closed.

## Security risks

- Session failure `reason` is overwritten by live-identity status text.
- Local dry-run session issuer can mint a session without a live identity provider. It is not on the HTTP plugin, but it is not production authentication.
- G09 branch still contains Wave-2 flag-trusting `sessionApproval.js`.
- Production API mount was not started, so production authn/authz was not observed.

## Data integrity risks

- G01/G02 fallback when G03 has no matching record.
- Non-fixture supplier SKUs may lack `product_id`.
- Legacy G05 credit-entry migration forces `EUR`.

## Compliance risks

- EE/RO/SK VAT source conflict remains open.
- All VAT rates remain unverified.
- Sanctions never CLEAR; official lists are missing.
- Customs unverified.

## Live systems still required

Identity, suppliers, marketplaces, payments, carriers, official VAT/customs/sanctions, live FX.

## Not done in Wave 4

No feature work. No workflow edit. No merge. No push. No sales unlock.
