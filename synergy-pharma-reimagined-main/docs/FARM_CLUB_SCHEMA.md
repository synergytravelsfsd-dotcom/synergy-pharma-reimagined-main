# Farm Club Phase 1 schema

SQLite is created automatically by the Node development API and the PHP production API.

## plans

- `id`, `name`, `price_pkr`, `billing`, `summary`, `benefits` (JSON)

## farmers

Identity, contact, farm profile, poultry/dairy fields, requested plan, active plan, membership status, verification status, consent, UTM fields, timestamps.

Unique: `membership_number`, `mobile`

## sessions

- `token`, `farmer_id`, `role` (`farmer` or `admin`), `created_at`

## rate_limits

- `ip`, `action`, `created_at`

## Phase 2 commercial tables

- `products`: catalogue records with classification, regulatory status and optional published price. Supplied Synergy packs are seeded as pending review, without prices or stock.
- `import_campaigns`: pre-book and drop campaigns with allocation, deposit and deadline
- `pre_bookings`: member reservations with payment and supplier-confirmation status
- `collective_campaigns` / `collective_reservations`: group buying with verified progress
- `customer_advances` / `advance_transactions` / `advance_tiers`: purchasing-advance ledger
- `settings`: administrator-managed bank instructions
- `audit_logs`: commercial actions

## Phase 3 retention tables

- `loyalty_rules`: administrator-published reward rates, disabled until enabled
- `loyalty_accounts` / `loyalty_transactions`: purchasing credits, redemptions and expiry
- `membership_renewals`: renewal requests that stay pending until confirmation
- `notifications`: in-app notices for the signed-in farmer

`pre_bookings.delivery_status` and `products.reward_eligible` are added without replacing existing records.

## Phase 4 national scaling tables

- `territories` / `territory_districts`: regional coverage that can grow without schema changes
- `sales_officers`: territory sales allocation
- `farm_ambassadors` / `referral_records`: ambassador codes and verified referrals
- `analytics_events`: first-party page views and WhatsApp clicks
- `growth_targets`: editable planning targets
- `operating_expenses` / `product_costs`: reporting inputs entered by administrators
- `staff_users`: role-based staff accounts
- `support_tickets`: member support requests

`farmers.territory_id`, `farmers.sales_officer_id`, campaign `territory_id` and `sessions.staff_role` are added without replacing existing records.

## Later content and privacy tables

- `knowledge_articles`: drafts stay unpublished until technical review is recorded
- `deletion_requests`: personal-data deletion requests
- `marketing_spend`: recorded acquisition spend used for customer acquisition cost

Product images are stored as files and linked from `products.image_path`.
