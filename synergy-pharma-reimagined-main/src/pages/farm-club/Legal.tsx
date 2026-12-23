import Seo from "@/components/Seo";
import { FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";

export const Terms = () => (
  <div className="pt-24 min-h-screen">
    <Seo
      title="Farm Club Terms | Synergy Pharma"
      description="Draft commercial terms for Synergy Farm Club membership, reservations and purchasing advances. Subject to legal review."
      path="/farm-club/terms"
    />
    <FarmClubSubnav />
    <FarmClubHero
      eyebrow="Legal template"
      title="Farm Club terms and conditions"
      description="This draft is for legal review before commercial launch. It does not replace advice from Synergy’s legal and regulatory advisers."
    />
    <section className="py-16">
      <div className="container mx-auto px-4 lg:px-8 max-w-3xl space-y-6 text-sm text-muted-foreground leading-relaxed">
        <p>Synergy Farm Club is a membership and procurement programme of Synergy Pharma, Faisalabad, Pakistan.</p>
        <p>Farm Basic membership may be activated on registration. Paid memberships remain pending until Synergy confirms payment. Membership prices and benefits may be updated by Synergy.</p>
        <p>A product reservation is not confirmed merely because a form is submitted. Confirmation requires payment verification and, where relevant, supplier confirmation.</p>
        <p>Import campaigns may be published only after authorised regulatory review. Synergy will not offer unregistered products through Farm Club.</p>
        <p>Customer purchasing advances are liabilities for future purchases. They are not deposits with a bank, electronic money, investments, or interest-bearing balances. No cash withdrawal is available.</p>
        <p>Promotional credits and loyalty rewards are separate from cash advances and may be used only according to published redemption rules.</p>
        <p>Cancellation, refund and delivery terms will be stated on each campaign. Refunds and financial adjustments require authorised approval.</p>
        <p>Veterinary products must be used according to label directions and applicable professional advice. Farm Club content is not a substitute for veterinary diagnosis.</p>
        <p>Membership does not approve credit. Credit facilities are available only to farms approved by Synergy Pharma after verification, purchasing assessment and payment-history review.</p>
        <p>Each approved customer receives a written credit limit. For approved poultry customers, the standard credit period may be up to 60 days from product delivery. The delivery date must be stated at the time of supply.</p>
        <p>The customer agrees to settle invoices by the stated due date. Farm performance and flock profitability may be considered when reviewing future credit. They do not automatically cancel or suspend an existing payment obligation.</p>
        <p>Where a customer experiences a documented exceptional flock loss, the customer may submit a written request for a payment extension or restructuring. Any concession requires verification and written approval by authorised Synergy Pharma management.</p>
        <p>Synergy Pharma may suspend further credit supplies where the customer exceeds the approved limit, has overdue invoices, provides materially inaccurate information or breaches agreed credit terms.</p>
        <p>New unsecured supply may also be withheld where the account has an outstanding balance and no collection has been received for 60 days, until the account is brought current or Synergy approves a written exception.</p>
        <p>Payments are applied to the oldest due invoice first. A reduction in the recorded balance is treated as collected only when a matching receipt is recorded.</p>
        <p>Import supply is separate from poultry delivery credit. Overseas supplier credit runs from the Bill of Lading date. An overdue import obligation may delay a further import order.</p>
        <p>These credit terms are a commercial draft for review by Pakistani legal counsel before adoption. They are governed by the laws of Pakistan, subject to final legal review.</p>
      </div>
    </section>
  </div>
);

export const Privacy = () => (
  <div className="pt-24 min-h-screen">
    <Seo
      title="Farm Club Privacy Notice | Synergy Pharma"
      description="Draft privacy notice for Synergy Farm Club farmer registration and membership records. Subject to legal review."
      path="/farm-club/privacy"
    />
    <FarmClubSubnav />
    <FarmClubHero
      eyebrow="Legal template"
      title="Farm Club privacy notice"
      description="This draft explains how Farm Club registration data is intended to be used. It is subject to legal review before launch."
    />
    <section className="py-16">
      <div className="container mx-auto px-4 lg:px-8 max-w-3xl space-y-6 text-sm text-muted-foreground leading-relaxed">
        <p>Synergy Pharma collects farm registration details to operate membership, procurement enquiries, technical support and account administration.</p>
        <p>Data collected may include identity, contact, farm location, farm capacity, purchasing requirements and membership status.</p>
        <p>Communications consent is optional. Transactional messages about registration, membership or reservations may still be sent where needed to operate the account.</p>
        <p>Farm Club records are stored for membership administration and will not be sold. Access is limited to authorised Synergy personnel.</p>
        <p>Members may request correction or deletion of personal data, subject to legal, tax and accounting retention requirements.</p>
        <p>Payment card details are not collected on this website. Bank-transfer references may be recorded for finance verification when commercial modules are activated.</p>
        <p>Questions: info@synergypharma.com.pk or WhatsApp +92 300 7672221.</p>
      </div>
    </section>
  </div>
);
