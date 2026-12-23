# Farm Club legal counsel pack

**Status:** Draft for lawyer review. Not approved legal wording.  
**Prepared:** 22 December 2026  
**Live pages (still marked as drafts):**  
- https://www.synergypharma.com.pk/farm-club/terms  
- https://www.synergypharma.com.pk/farm-club/privacy  

This pack is a factual brief and proposed draft text for Synergy Pharma’s legal and regulatory advisers. It is not legal advice. The live website pages must stay marked as drafts until counsel approves final wording.

---

## 1. What counsel is asked to decide

1. Confirm the contracting party’s exact legal name, form, NTN, and registered address.
2. Approve or rewrite the draft Farm Club terms in section 5.
3. Approve or rewrite the draft privacy notice in section 6.
4. Confirm whether Pakistan’s current data-protection, e-commerce, consumer, veterinary, and advertising rules require extra clauses, consents, or registrations.
5. Confirm retention periods for membership, booking, payment, tax, and support records.
6. Confirm governing law and dispute forum.
7. Confirm whether the main website also needs a site-wide privacy notice, because the contact form and GA4 run outside Farm Club as well.
8. Confirm whether registration may continue to rely on the current short draft pages until the approved text is published.

---

## 2. Business facts

| Item | Current fact |
| --- | --- |
| Trading name used on the site | Synergy Pharma |
| Programme name | Synergy Farm Club |
| Website | https://www.synergypharma.com.pk |
| Office shown on the site | B-6, Jinnah Avenue, Eden Valley, Faisalabad |
| Established year shown on the site | 2008 |
| Public phone | +92 300 8562221 |
| Public WhatsApp | +92 300 7672221 |
| Public email | info@synergypharma.com.pk |
| Other email shown | synergypharmafsd@gmail.com |
| Hosting | Hostnext / cPanel static site with PHP API |
| Farm Club database | SQLite on the production server |
| Legal entity name, NTN, SECP number | **To be confirmed by Synergy / counsel** |

Farm Club is a membership and procurement programme for poultry, dairy, and livestock farms. It is not described as a bank, e-money issuer, or investment product.

---

## 3. How Farm Club currently operates

### Membership

- A farm registers at `/farm-club/register`.
- Farm Basic is free and is activated on registration.
- Paid plans currently shown as proposed commercial terms:
  - Farm Plus: Rs 5,000 / year
  - Farm Professional: Rs 15,000 / year
  - Strategic Farm Partner: negotiated
- A requested paid plan stays pending until Synergy confirms payment.
- Login uses Pakistani mobile number and password.
- Staff verify farms after registration. Mobile OTP is not live.
- Admin can suspend a membership.

### Payments

- Online card payments are not connected.
- Payment is by manual bank transfer using instructions published by Synergy.
- The farmer submits a bank reference.
- Finance verifies the transfer before a paid membership, renewal, or reservation is confirmed.
- Card details are not collected on the website.

### Reservations and advances

- A pre-book or collective reservation is not confirmed merely because a form is submitted.
- Confirmation requires payment verification and, where relevant, supplier confirmation.
- Import campaigns are intended to be published only after authorised regulatory review.
- Customer purchasing advances are treated as liabilities for future purchases, not bank deposits, e-money, investments, or interest-bearing balances.
- Cash withdrawal of advances is not offered.
- Each campaign can carry its own campaign terms and refund terms.

### Rewards and referrals

- Reward rules are not yet published.
- Credits, if later issued, are intended as purchasing credits, not cash.
- Ambassador referral codes can be entered at registration. Referral credit is created only after Synergy verifies the referral.

### Communications

- Public WhatsApp is click-to-chat to +92 300 7672221. WhatsApp Business API is not connected.
- Optional registration checkbox: “I agree to receive Farm Club product and membership communications.”
- Transactional account messages may still be needed to operate membership and reservations.
- The website contact form emails info@synergypharma.com.pk and stores a copy of the enquiry on the server.

### Knowledge and veterinary content

- Farm Club technical articles stay unpublished until a veterinary reviewer is recorded.
- Published Knowledge Centre writings are attributed as writings, not as diagnosis or prescription.
- Product use remains subject to label directions and professional advice.

### Current skipped services

These are not live and should not be described as available:

- Mobile OTP
- Online card / wallet checkout
- WhatsApp Business API automated messaging

---

## 4. Personal data currently processed

### Farm Club registration and account

Collected at registration or later account use:

- Full name, farm name, mobile, WhatsApp, email, password hash
- Province, district, city, farm address
- Farm category and capacity
- Purchasing requirements and preferred contact method
- Existing-customer flag
- Poultry: type, bird count, flock cycles, integration status
- Dairy / livestock: cattle count, lactating count, operation type
- Requested plan, membership number, membership and verification status
- Communications consent and terms acceptance
- Optional UTM source / medium / campaign
- Optional ambassador referral code
- Session cookie `sfc_session` (HTTP-only, about 14 days)

### Commercial and support records

- Booking quantity, price, deposit, balance, bank reference, payment and booking status
- Collective reservations
- Advance balances and transactions
- Renewal requests
- Support tickets
- Notifications
- Territory and sales-officer assignment
- Ambassador and referral records
- Deletion requests

### Website analytics and enquiries

- First-party events: page path, WhatsApp click, UTM tags, timestamp. These events do not store the farmer’s name or mobile.
- Google Analytics 4 measurement ID `G-7275DKJ637` is loaded after the site starts. Google may set its own cookies or collect device and usage data under Google’s terms.
- Search Console ownership is verified by an HTML file. The Search Console token field in admin is currently blank.
- Contact form: name, email, company, phone, subject, message. Stored in `contact-messages.jsonl` on the server and emailed to Synergy.

### Staff access

Authorised Synergy staff roles can access farmer and commercial records according to role. Admin sessions use cookie `sfc_admin`.

### Deletion

A signed-in member can request deletion of personal account details from the dashboard. Approval anonymises name, farm name, email, mobile, WhatsApp, address, and password, then signs the account out. Financial, tax, and booking records may be retained.

### What is not collected

- Payment card numbers
- OTP codes
- WhatsApp Business API message logs

---

## 5. Draft Farm Club terms

*Draft for counsel. Not for publication as final terms.*

### 5.1 Parties and scope

These terms apply to Synergy Farm Club, a membership and procurement programme operated by **[legal name to be confirmed]**, trading as Synergy Pharma, of B-6, Jinnah Avenue, Eden Valley, Faisalabad, Pakistan (“Synergy”, “we”, “us”).

By registering, signing in, or submitting a reservation, the farm representative accepts these terms and the Farm Club privacy notice.

### 5.2 Eligibility

Farm Club is intended for poultry, dairy, and livestock farm operators and authorised farm representatives in Pakistan. The person registering confirms that the information given is accurate and that they are authorised to register the farm.

Synergy may refuse, suspend, or close an account if information is incomplete, inaccurate, or used in breach of these terms.

### 5.3 Membership

Farm Basic may be activated when registration is completed. Paid plans remain pending until Synergy confirms payment. Published plan prices and benefits are commercial terms and may be updated. Synergy will show the current plan details on the membership page.

A membership number identifies the farm account. The member is responsible for keeping login details confidential.

### 5.4 Verification

Synergy may verify farm identity and details after registration. Mobile OTP is not currently used. Access to some commercial features may depend on verification and membership status.

### 5.5 Products and regulatory status

Farm Club will not offer a product that Synergy is not authorised to market. Import or special campaigns may be published only after the required regulatory review. Product information on the website is commercial information. It is not a veterinary diagnosis, prescription, or substitute for label directions and professional advice.

### 5.6 Reservations

Submitting a pre-book or collective reservation does not confirm an order. A reservation is confirmed only after Synergy verifies payment and, where required, confirms supplier allocation.

If a campaign does not proceed, Synergy will follow the refund or next-step terms published on that campaign.

### 5.7 Prices, deposits, and payment

Current payment is by bank transfer to the account advised by Synergy finance. The farmer must submit the bank reference. Synergy confirms payment only after finance matches the transfer.

Online card payment is not currently available.

Campaign prices, deposit percentages, deadlines, and delivery estimates are those published on the campaign at the time of booking, unless the campaign terms say otherwise.

### 5.8 Purchasing advances

A purchasing advance is a liability for future purchases from Synergy. It is not a bank deposit, electronic money, investment, or interest-bearing balance. Cash withdrawal is not available.

### 5.9 Rewards and referrals

Promotional credits, loyalty rewards, and referral credits, if offered, are purchasing credits only. They are not cash. They may be used only under published rules. No public reward rule is in force until Synergy publishes one.

### 5.10 Cancellation, refund, and delivery

Cancellation, refund, and delivery terms are stated on each campaign. Refunds and financial adjustments require authorised approval by Synergy.

### 5.11 Communications

Farm Club may send transactional messages needed to operate registration, membership, verification, payment, or reservations. Product and membership marketing messages are sent only where the member has agreed to receive them, or as otherwise permitted by law.

Public WhatsApp contact is click-to-chat. Automated WhatsApp Business API messaging is not currently used.

### 5.12 Acceptable use

The member must not misuse the website, attempt unauthorised access, submit false farm or payment information, or use Farm Club content as a substitute for veterinary diagnosis.

### 5.13 Suspension and closure

Synergy may suspend or close an account for non-payment, failed verification, misuse, or legal requirement. A member may ask Synergy to close the account, subject to outstanding orders and lawful record retention.

### 5.14 Liability

**[Counsel to draft limitation, exclusion, and mandatory consumer-law savings.]**

Veterinary products must be used according to label directions and applicable professional advice. Farm Club content is not a substitute for veterinary diagnosis.

### 5.15 Changes

Synergy may update these terms. The version and effective date will be shown on this page. Continued use after an update is subject to counsel’s advice on notice and consent.

### 5.16 Governing law

**[Counsel to confirm: laws of Pakistan, and courts of Faisalabad or other forum.]**

### 5.17 Credit and collections

Membership does not approve credit. Approved poultry credit, where offered, has a written limit and runs for up to 60 days from product delivery.

New unsecured supply may be withheld where an invoice is overdue, the approved limit would be exceeded, or the account has an outstanding balance and no collection has been received for 60 days. An exception requires written approval by authorised management.

Payments are applied to the oldest due invoice first. Farm performance or flock loss does not cancel an existing invoice. A payment extension requires verification and written approval.

Import credit, where used, runs from the Bill of Lading date. An overdue import obligation may delay a further import order.

These credit terms are a commercial draft for counsel. The internal operating policy is in `docs/FARM_CLUB_CREDIT_COLLECTIONS_POLICY.md`.

### 5.18 Contact

Synergy Pharma  
B-6, Jinnah Avenue, Eden Valley, Faisalabad  
Email: info@synergypharma.com.pk  
WhatsApp: +92 300 7672221  
Phone: +92 300 8562221  

---

## 6. Draft Farm Club privacy notice

*Draft for counsel. Not for publication as a final notice.*

### 6.1 Who we are

This notice explains how **[legal name to be confirmed]**, trading as Synergy Pharma, handles personal data for Synergy Farm Club and related website enquiries.

Contact: info@synergypharma.com.pk or WhatsApp +92 300 7672221.

### 6.2 Data we collect

We may collect:

- Identity and contact details: name, farm name, mobile, WhatsApp, email
- Farm details: address, province, district, city, category, capacity, poultry or livestock figures, purchasing requirements
- Account details: password hash, membership number, plan, verification and membership status, preferred contact method
- Consent records: communications consent and acceptance of terms
- Commercial records: reservations, bank-transfer references, advances, renewals, rewards if later issued
- Support records: tickets and notifications
- Referral details: ambassador code and referral status
- Technical and usage data: session cookies, page path, WhatsApp button clicks, campaign UTM tags
- Website enquiry data: name, email, company, phone, subject, and message
- Analytics data processed by Google Analytics 4, if that service is enabled

We do not collect payment card details on this website.

### 6.3 Why we use the data

We use personal data to:

- Register and administer Farm Club membership
- Verify farms
- Handle reservations, payments, advances, and renewals
- Provide technical and commercial support
- Send transactional account messages
- Send product and membership communications where consent has been given
- Keep accounting, tax, and audit records
- Measure website use and improve Farm Club
- Respond to contact-form enquiries
- Meet legal obligations

### 6.4 Consent and communications

Communications consent is optional. Transactional messages about registration, membership, payment, or reservations may still be sent where needed to operate the account.

### 6.5 Cookies and analytics

Farm Club uses HTTP-only session cookies to keep a member or staff user signed in.

The website also loads Google Analytics 4 to measure visits. Google processes that data under its own terms. First-party Farm Club analytics record page views and WhatsApp clicks without storing the member’s name or mobile in those event rows.

### 6.6 Sharing

Farm Club records are not sold. Access is limited to authorised Synergy personnel and to service providers who host or operate the website, email, analytics, or messaging tools, and only as needed for those services.

WhatsApp messages sent by click-to-chat are also processed by WhatsApp under WhatsApp’s terms.

We may disclose data if required by law or to protect Synergy, members, or the public.

### 6.7 Storage and retention

Farm Club records are stored on Synergy’s website hosting. Retention periods for membership, booking, payment, tax, and support records are **to be confirmed by counsel**.

### 6.8 Correction and deletion

A member may ask Synergy to correct account details. A signed-in member may request deletion of personal account details from the Farm Club dashboard. Synergy reviews the request before anonymising login and identity details. Financial, tax, and booking records may be kept where the law requires it.

### 6.9 Security

Passwords are stored as hashes. Database files and server configuration are not published as public website files. No security measure is perfect. Members should keep login details confidential.

### 6.10 International processing

Google Analytics and WhatsApp may process data outside Pakistan. **Counsel to confirm the wording required for any cross-border transfer.**

### 6.11 Changes

Synergy may update this notice. The version and effective date will be shown on this page.

### 6.12 Questions

Questions about this notice: info@synergypharma.com.pk or WhatsApp +92 300 7672221.

---

## 7. Gaps between the live drafts and actual operations

Counsel should note that the live pages currently omit or understate:

- Exact legal entity details
- Eligibility and account suspension
- GA4
- Session cookies
- Contact-form storage
- WhatsApp as a third-party channel
- Dashboard deletion requests
- First-party analytics events
- Hosting location
- Retention periods
- Governing law
- Version and effective date

The live privacy page also says bank-transfer references may be recorded “when commercial modules are activated.” Those commercial modules are already in use.

---

## 8. Publication rule until approval

Until counsel approves final wording:

- Keep `/farm-club/terms` and `/farm-club/privacy` marked as drafts.
- Do not describe the drafts as lawyer-approved.
- Do not add OTP, card-payment, or WhatsApp Business API clauses as if those services were live.
- After approval, publish the final text, add an effective date, and keep a copy of the approved version.

---

## 9. Information Synergy still needs to give counsel

- Exact legal name and entity type
- NTN and, if applicable, SECP registration number
- Whether Farm Club contracts are with the farm owner, a company, or either
- Bank account name used for transfers
- Desired retention periods
- Whether a separate site-wide privacy notice is required for the main website
- Name of the reviewing lawyer and date of approval
