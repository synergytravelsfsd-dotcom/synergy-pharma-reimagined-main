import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyCampaignState, FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";
import { farmClubApi } from "@/lib/farmClub/api";
import { depositPkr, formatPkr, orderValuePkr } from "@/lib/farmClub/money";
import type { CollectiveCampaign, ImportCampaign, PreBooking } from "@/lib/farmClub/types";
import { supplyStatementFor } from "@/lib/productCatalogue";

function CampaignShell({
  title,
  description,
  path,
  eyebrow,
  heading,
  intro,
  children,
}: {
  title: string;
  description: string;
  path: string;
  eyebrow: string;
  heading: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="pt-24 min-h-screen">
      <Seo title={title} description={description} path={path} />
      <FarmClubSubnav />
      <FarmClubHero eyebrow={eyebrow} title={heading} description={intro} />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8">{children}</div>
      </section>
    </div>
  );
}

function ImportCampaignList({ type }: { type: "prebook" | "drop" }) {
  const [campaigns, setCampaigns] = useState<ImportCampaign[]>([]);
  const [bank, setBank] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [latest, setLatest] = useState<PreBooking | null>(null);
  const [paymentRef, setPaymentRef] = useState("");

  const load = async () => {
    const [campaignResult, settingsResult, meResult] = await Promise.all([
      farmClubApi.campaigns(type),
      farmClubApi.publicSettings(),
      farmClubApi.me(),
    ]);
    setLoading(false);
    if (!campaignResult.ok) {
      setError(campaignResult.error);
      return;
    }
    setCampaigns(campaignResult.data.campaigns as ImportCampaign[]);
    if (settingsResult.ok) setBank(settingsResult.data.bankInstructions);
    setSignedIn(meResult.ok);
  };

  useEffect(() => {
    load();
    // Initial campaign load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const submitBooking = async (event: FormEvent, campaign: ImportCampaign) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const quantity = Number(quantities[campaign.id] || campaign.minOrderQty);
    const result = await farmClubApi.createBooking(campaign.id, quantity);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const booking = result.data.booking as PreBooking;
    setLatest(booking);
    setNotice(`Reservation ${booking.reference} was submitted. It is not confirmed until finance verifies payment and Synergy confirms the supplier allocation.`);
    await load();
  };

  const submitPayment = async (event: FormEvent) => {
    event.preventDefault();
    if (!latest) return;
    const result = await farmClubApi.submitBookingPayment(latest.id, paymentRef);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setLatest(result.data.booking as PreBooking);
    setNotice("Bank reference submitted. Finance will verify the transfer before the reservation can move forward.");
  };

  if (loading) return <p className="text-muted-foreground">Loading published campaigns...</p>;

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-secondary font-medium">{notice}</p>}
      {!error && campaigns.length === 0 && (
        <div className="max-w-3xl mx-auto">
          <EmptyCampaignState
            title={type === "drop" ? "No import drop is currently scheduled" : "No import campaigns are open for booking"}
            description="Synergy will publish product name, allocation, deposit, booking window and delivery estimate here only after an authorised administrator approves the campaign."
            intent={type === "drop" ? "availability" : "prebook"}
          />
        </div>
      )}
      {campaigns.map((campaign) => {
        const quantity = Number(quantities[campaign.id] || campaign.minOrderQty);
        const value = orderValuePkr(quantity, campaign.bookingPricePkr);
        const deposit = depositPkr(value, campaign.depositPercent);
        return (
          <article key={campaign.id} className="bg-card border border-border rounded-2xl p-6 shadow-card space-y-4">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">{campaign.product?.name || "Approved product"}</h2>
                <p className="text-sm text-muted-foreground">{campaign.product?.manufacturerName} · {campaign.product?.packSize}</p>
                {supplyStatementFor(campaign.product?.name) && <p className="text-sm mt-1">{supplyStatementFor(campaign.product?.name)}</p>}
              </div>
              <span className="text-xs font-semibold uppercase tracking-wide bg-muted rounded-full px-3 py-1 h-fit">{campaign.status.replace(/_/g, " ")}</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <p>Booking price: {formatPkr(campaign.bookingPricePkr)}</p>
              <p>Remaining allocation: {campaign.remainingQty}</p>
              <p>Minimum order: {campaign.minOrderQty}</p>
              <p>Deposit: {campaign.depositPercent}%</p>
              <p>Deadline: {campaign.bookingDeadline ? new Date(campaign.bookingDeadline).toLocaleString("en-PK") : "To be confirmed"}</p>
              <p>Delivery estimate: {campaign.deliveryEstimate || "To be confirmed"}</p>
              <p>{campaign.memberFirst ? "Active members first" : "Verified farms"}</p>
            </div>
            <p className="text-sm text-muted-foreground">{campaign.campaignTerms}</p>
            <p className="text-sm text-muted-foreground">{campaign.refundTerms}</p>
            {campaign.status === "open" && campaign.remainingQty > 0 ? (
              signedIn ? (
                <form onSubmit={(event) => submitBooking(event, campaign)} className="grid sm:grid-cols-[140px_1fr_auto] gap-3 items-end">
                  <div>
                    <Label htmlFor={`qty-${campaign.id}`}>Quantity</Label>
                    <Input
                      id={`qty-${campaign.id}`}
                      type="number"
                      min={campaign.minOrderQty}
                      max={campaign.remainingQty}
                      value={quantities[campaign.id] ?? String(campaign.minOrderQty)}
                      onChange={(e) => setQuantities((current) => ({ ...current, [campaign.id]: e.target.value }))}
                    />
                  </div>
                  <p className="text-sm">Order value {formatPkr(value)}. Deposit due {formatPkr(deposit)}. Balance {formatPkr(value - deposit)}.</p>
                  <Button type="submit" className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">Submit reservation</Button>
                </form>
              ) : (
                <Button asChild>
                  <Link to="/farm-club/login">Sign in to reserve</Link>
                </Button>
              )
            ) : (
              <p className="text-sm text-muted-foreground">This campaign is published, but booking is not currently open.</p>
            )}
          </article>
        );
      })}
      {latest && (
        <form onSubmit={submitPayment} className="bg-muted border border-border rounded-2xl p-6 space-y-3">
          <h3 className="font-display text-xl">Payment instructions for {latest.reference}</h3>
          <p className="text-sm">Deposit due: {formatPkr(latest.depositPkr)}. Status: {latest.bookingStatus.replace(/_/g, " ")}.</p>
          <p className="text-sm text-muted-foreground">{bank}</p>
          <Label htmlFor="payment-ref">Bank transfer reference</Label>
          <Input id="payment-ref" value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} required />
          <Button type="submit">Submit payment reference</Button>
        </form>
      )}
    </div>
  );
}

function CollectiveList() {
  const [campaigns, setCampaigns] = useState<CollectiveCampaign[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});

  useEffect(() => {
    Promise.all([farmClubApi.collective(), farmClubApi.me()]).then(([campaignResult, meResult]) => {
      setLoading(false);
      if (!campaignResult.ok) {
        setError(campaignResult.error);
        return;
      }
      setCampaigns(campaignResult.data.campaigns as CollectiveCampaign[]);
      setSignedIn(meResult.ok);
    });
  }, []);

  const submit = async (event: FormEvent, campaign: CollectiveCampaign) => {
    event.preventDefault();
    setError("");
    const result = await farmClubApi.createCollectiveReservation(campaign.id, Number(quantities[campaign.id] || 1));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice("Collective reservation submitted. Progress on this page counts only verified reservations.");
  };

  if (loading) return <p className="text-muted-foreground">Loading collective campaigns...</p>;

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-secondary font-medium">{notice}</p>}
      {!error && campaigns.length === 0 && (
        <div className="max-w-3xl mx-auto">
          <EmptyCampaignState
            title="No collective buying campaigns are open"
            description="When a campaign is published, this page will show the product, target quantity, verified reservations, deadline and approved next steps if the minimum is not reached."
            intent="collective"
          />
        </div>
      )}
      {campaigns.map((campaign) => (
        <article key={campaign.id} className="bg-card border border-border rounded-2xl p-6 shadow-card space-y-4">
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl">{campaign.product?.name || "Approved product"}</h2>
              <p className="text-sm text-muted-foreground">{campaign.product?.packSize}</p>
              {supplyStatementFor(campaign.product?.name) && <p className="text-sm mt-1">{supplyStatementFor(campaign.product?.name)}</p>}
            </div>
            <span className="text-xs font-semibold uppercase tracking-wide bg-muted rounded-full px-3 py-1 h-fit">{campaign.status}</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <p>Target quantity: {campaign.targetQty}</p>
            <p>Minimum group quantity: {campaign.minGroupQty}</p>
            <p>Verified quantity: {campaign.verifiedQty}</p>
            <p>Verified farms: {campaign.participatingFarms}</p>
            <p>Proposed price: {formatPkr(campaign.proposedPricePkr)}</p>
            <p>Final price: {campaign.finalPricePkr == null ? "Not yet approved" : formatPkr(campaign.finalPricePkr)}</p>
            <p>Deadline: {campaign.bookingDeadline ? new Date(campaign.bookingDeadline).toLocaleString("en-PK") : "To be confirmed"}</p>
          </div>
          <p className="text-sm text-muted-foreground">{campaign.nextSteps}</p>
          <p className="text-sm text-muted-foreground">{campaign.refundTerms}</p>
          {campaign.status === "open" ? (
            signedIn ? (
              <form onSubmit={(event) => submit(event, campaign)} className="flex flex-wrap gap-3 items-end">
                <div>
                  <Label htmlFor={`cqty-${campaign.id}`}>Quantity</Label>
                  <Input id={`cqty-${campaign.id}`} type="number" min={1} value={quantities[campaign.id] ?? "1"} onChange={(e) => setQuantities((current) => ({ ...current, [campaign.id]: e.target.value }))} />
                </div>
                <Button type="submit">Submit collective reservation</Button>
              </form>
            ) : (
              <Button asChild>
                <Link to="/farm-club/login">Sign in to join</Link>
              </Button>
            )
          ) : (
            <p className="text-sm text-muted-foreground">This campaign is published for information. Reservations are accepted only while it is open.</p>
          )}
        </article>
      ))}
    </div>
  );
}

export const PreBook = () => (
  <CampaignShell
    title="Pre-Book Imported Veterinary Products | Synergy Farm Club"
    description="Advance booking of imported animal-health products for Farm Club members. Campaigns appear only after regulatory and commercial approval."
    path="/farm-club/pre-book"
    eyebrow="Pre-Book Imports"
    heading="Reserve imported products against confirmed campaigns"
    intro="A submitted reservation is not a confirmed order. Payment verification and supplier confirmation are separate steps."
  >
    <ImportCampaignList type="prebook" />
  </CampaignShell>
);

export const CollectiveBuy = () => (
  <CampaignShell
    title="Collective Buying for Poultry and Dairy Farms | Synergy Farm Club"
    description="Group purchasing campaigns for Farm Club members. Progress is shown only from verified reservations."
    path="/farm-club/collective-buy"
    eyebrow="Collective Buying"
    heading="Join verified group purchasing campaigns"
    intro="Campaign progress will reflect genuine verified reservations only. Minimum quantities and final prices are approved by Synergy before a campaign is confirmed."
  >
    <CollectiveList />
  </CampaignShell>
);

export const ProductDrops = () => (
  <CampaignShell
    title="Synergy Import Drops | Farm Club Product Campaigns"
    description="Member reservation windows for scheduled Synergy import selections. Remaining allocation is shown only from verified quantities."
    path="/farm-club/product-drops"
    eyebrow="Synergy Import Drops"
    heading="Scheduled import selections for Farm Club members"
    intro="Countdowns and remaining allocation appear only when they reflect a published campaign and supplier-confirmed or available quantity."
  >
    <ImportCampaignList type="drop" />
  </CampaignShell>
);

export const Rewards = () => {
  const [rules, setRules] = useState<{ id: string; label: string; percent: number; fixedPkr: number; notes?: string | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    farmClubApi.publicRewards().then((result) => {
      setLoading(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setRules(result.data.rules as typeof rules);
    });
  }, []);

  return (
    <CampaignShell
      title="Synergy Farm Rewards | Farm Club Loyalty"
      description="Farm Club loyalty credits for qualifying purchases, renewals and approved campaign participation. Reward rules are managed by Synergy."
      path="/farm-club/rewards"
      eyebrow="Farm Rewards"
      heading="Loyalty credits for qualifying Farm Club activity"
      intro="Rewards are purchasing credits, not cash, interest or investment returns. Credits are issued only under approved commercial rules."
    >
      {loading && <p className="text-muted-foreground">Loading published reward rules...</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!loading && !error && rules.length === 0 && (
        <div className="max-w-3xl mx-auto">
          <EmptyCampaignState
            title="Reward rules have not been published yet"
            description="Synergy will publish eligible activities and credit rates here after commercial approval. Member balances appear in the dashboard only after approved transactions."
            intent="technical"
          />
        </div>
      )}
      <div className="grid md:grid-cols-2 gap-4">
        {rules.map((rule) => (
          <article key={rule.id} className="bg-card border border-border rounded-xl p-5 shadow-card">
            <h2 className="font-display text-xl mb-2">{rule.label}</h2>
            <p className="text-sm">Rate: {rule.percent}% {rule.fixedPkr ? `+ ${rule.fixedPkr.toLocaleString("en-PK")} PKR` : ""}</p>
            {rule.notes && <p className="text-sm text-muted-foreground mt-2">{rule.notes}</p>}
          </article>
        ))}
      </div>
      <p className="text-sm text-muted-foreground mt-6">
        Signed-in members can view earned, redeemed and expired credits on the <Link to="/farm-club/dashboard">dashboard</Link>.
      </p>
    </CampaignShell>
  );
};
