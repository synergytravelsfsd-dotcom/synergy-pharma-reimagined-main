# Farm Club architecture

## Principle

Farm Club is part of the existing Synergy Pharma website. Existing pages, URLs, contact form and branding remain in place.

## Phase 1 components

- React pages under `/farm-club/*`
- Shared Farm Club layout, WhatsApp click-to-chat and empty campaign states
- SQLite tables: `plans`, `farmers`, `sessions`, `rate_limits`
- Admin session cookie `sfc_admin`
- Farmer session cookie `sfc_session`

## Registration rules

- Server-side validation and Pakistani mobile normalisation
- Duplicate mobile rejection
- Honeypot field `website`
- Rate limiting
- Password hashing
- Membership number `SFC-YYYY-######`
- Farm Basic activates on registration
- Paid requested plans stay `pending_payment` until an administrator confirms payment
- `membership_plan_id` remains `basic` until payment confirmation

## Later phases

Phase 1 established registration, membership and admin. Later phases added commercial operations, retention, regional reporting and staff roles. Knowledge centre publishing and approved online payment or WhatsApp Business providers remain later work. Public pages show honest empty states rather than invented campaigns, stock or testimonials.

## Credit and working capital

Membership does not approve credit. Credit accounts, invoices, collections, local supplier ledgers and import shipments are stored separately from membership advances. Confirmed commercial terms: Rs 13 million is the original facility from two local manufacturers, not the current outstanding balance; poultry credit of 60 days starts on product delivery; import credit of 120 days starts on the Bill of Lading date, with no advance or pre-arrival charges. A flock loss does not cancel an invoice. Current supplier outstanding balances are recorded on the ledgers. Farmer dashboards show only that farm’s credit records.

The operating draft in `docs/FARM_CLUB_CREDIT_COLLECTIONS_POLICY.md` adds the 23 December 2026 books rules: new unsecured supply is blocked when an account has an outstanding balance and no collection in the last 60 days; a new import order is blocked while an import shipment is overdue; cash received is applied to the oldest due invoice; and no safe farmer-credit ceiling is set until receivable aging exists.

Opening Vyapar party balances are stored separately from Farm Club credit accounts. A transfer entry can move a remaining receivable onto a Farm Club invoice without treating that movement as cash. Collections and supplier payments against opening balances are recorded only when cash actually moves.

## Security notes

- Database files and `config.php` are denied by `.htaccess`
- Customer dashboard reads only the signed-in farmer
- Admin endpoints require an administrator session
- No card data is collected
