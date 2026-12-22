# Farm Club Phase 2 — Commercial operations

Phase 2 adds the product catalogue, pre-book campaigns, reservation management, collective purchasing, payment verification and the customer advance ledger.

## What is live

- Public catalogue of regulatorily approved products only
- Pre-book and import-drop campaigns published only after product and import approval
- Member reservations that stay `submitted` until finance verification
- Supplier confirmation as a separate admin action
- Collective campaigns whose public progress counts verified reservations only
- Purchasing advances that remain pending until finance verification
- Promotional purchasing credit applied only after admin approval
- Admin tools for products, campaigns, bookings, collective reservations, advances and bank instructions

## Commercial rules

- Money is stored and calculated in whole Pakistani rupees
- A submitted booking is not a confirmed order
- Remaining allocation is published allocation minus non-cancelled bookings
- Advances are purchasing liabilities, not wallets or investments
- No sample campaigns, stock figures or financial records are seeded
- Bank details are administrator-managed instructions; no IBAN is invented

## Local test flow

1. Sign in at `/farm-club/admin` with the local development admin
2. Add a product and approve it
3. Create a campaign as draft, then open it only after regulatory approval
4. Verify a farm in admin
5. Sign in as that farmer and submit a reservation
6. Submit a bank reference, then verify payment and confirm supplier separately

## Remaining after Phase 2

- Phase 3: renewals, loyalty, purchase history and notifications
- Phase 4: national scaling
- Production deploy still requires Synergy approval
