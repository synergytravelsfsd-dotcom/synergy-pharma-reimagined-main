import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FarmClubHero, FarmClubSubnav, WhatsAppButton } from "@/components/farm-club/FarmClubLayout";
import { farmClubApi } from "@/lib/farmClub/api";
import { formatPkr } from "@/lib/farmClub/money";
import { formatPkMobile } from "@/lib/farmClub/phone";
import type { CommercialAccount, Farmer, PreBooking, RetentionAccount, ScaleAccount } from "@/lib/farmClub/types";

const Dashboard = () => {
  const navigate = useNavigate();
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [commercial, setCommercial] = useState<CommercialAccount | null>(null);
  const [retention, setRetention] = useState<RetentionAccount | null>(null);
  const [scale, setScale] = useState<ScaleAccount | null>(null);
  const [credit, setCredit] = useState<{
    account: { status: string; category: string; creditLimitPkr: number; availableCreditPkr: number; outstandingPkr: number; paymentDays: number | null; creditStartBasis: string | null };
    invoices: Array<{ id: string; invoiceNumber: string; productName: string; amountPkr: number; outstandingPkr: number; dueOn: string; status: string }>;
    payments: Array<{ id: string; amountPkr: number; paidOn: string; reference?: string | null }>;
    notice: string;
  } | null>(null);
  const [flockDetails, setFlockDetails] = useState("");
  const [extensionInvoiceId, setExtensionInvoiceId] = useState("");
  const [ticketKind, setTicketKind] = useState("technical");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketBody, setTicketBody] = useState("");
  const [bank, setBank] = useState("");
  const [renewPlan, setRenewPlan] = useState("basic");
  const [renewRef, setRenewRef] = useState("");
  const [redeemAmount, setRedeemAmount] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("");
  const [advanceRef, setAdvanceRef] = useState("");
  const [paymentRefs, setPaymentRefs] = useState<Record<string, string>>({});

  const loadCommercial = async () => {
    const [commercialResult, settingsResult, retentionResult, scaleResult, creditResult] = await Promise.all([farmClubApi.commercial(), farmClubApi.publicSettings(), farmClubApi.retention(), farmClubApi.scale(), farmClubApi.credit()]);
    if (commercialResult.ok) setCommercial(commercialResult.data as CommercialAccount);
    if (settingsResult.ok) setBank(settingsResult.data.bankInstructions);
    if (retentionResult.ok) setRetention(retentionResult.data as RetentionAccount);
    if (scaleResult.ok) setScale(scaleResult.data as ScaleAccount);
    if (creditResult.ok) setCredit(creditResult.data as typeof credit);
  };

  useEffect(() => {
    farmClubApi.me().then(async (result) => {
      setLoading(false);
      if (!result.ok) {
        navigate("/farm-club/login");
        return;
      }
      const nextFarmer = result.data.farmer as Farmer;
      setFarmer(nextFarmer);
      setRenewPlan(nextFarmer.membership_plan_id || "basic");
      await loadCommercial();
    });
  }, [navigate]);

  const logout = async () => {
    await farmClubApi.logout();
    navigate("/farm-club/login");
  };

  const submitPayment = async (event: FormEvent, booking: PreBooking) => {
    event.preventDefault();
    setError("");
    const result = await farmClubApi.submitBookingPayment(booking.id, paymentRefs[booking.id] || "");
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(`Payment reference saved for ${booking.reference}. Finance verification is still required.`);
    await loadCommercial();
  };

  const submitAdvance = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await farmClubApi.submitAdvance(Number(amount), advanceRef);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAmount("");
    setAdvanceRef("");
    setNotice("Purchasing advance submitted. The balance updates only after finance verification. This is not a wallet or investment.");
    await loadCommercial();
  };

  const confirmedOrders = retention?.orders.filter((order) => order.bookingStatus === "confirmed") || [];

  const submitRenewal = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await farmClubApi.requestRenewal(renewPlan, renewRef);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setRenewRef("");
    setNotice("Renewal request submitted. Paid renewals stay pending until finance confirms payment.");
    await loadCommercial();
  };

  const submitRedeem = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await farmClubApi.redeemRewards(Number(redeemAmount));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setRedeemAmount("");
    setNotice("Redemption requested. Credits are purchasing credits, not cash, and stay pending until Synergy approves the request.");
    await loadCommercial();
  };

  return (
    <div className="pt-24 min-h-screen">
      <Seo title="Farm Club Dashboard | Synergy Pharma" description="Private Farm Club membership dashboard." path="/farm-club/dashboard" noIndex />
      <FarmClubSubnav />
      <FarmClubHero eyebrow="Member Dashboard" title="Your Farm Club account" description="You can view only your own membership and farm records." />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8 space-y-6">
          {loading && <p className="text-muted-foreground">Loading your membership...</p>}
          {error && <p className="text-destructive">{error}</p>}
          {notice && <p className="text-secondary font-medium">{notice}</p>}
          {farmer && (
            <>
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <p className="text-sm text-muted-foreground">Membership number</p>
                  <p className="font-display text-3xl">{farmer.membership_number}</p>
                </div>
                <Button variant="outline" onClick={logout}>Sign out</Button>
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="bg-card border border-border rounded-xl p-5 shadow-card">
                  <h2 className="font-display text-xl mb-3">Overview</h2>
                  <p className="text-sm">Plan: {farmer.membership_plan_id}</p>
                  <p className="text-sm">Requested: {farmer.requested_plan_id}</p>
                  <p className="text-sm">Status: {farmer.membership_status.replace("_", " ")}</p>
                  <p className="text-sm">Expiry: {farmer.membership_expires_at ? new Date(farmer.membership_expires_at).toLocaleDateString("en-PK") : "Pending payment confirmation"}</p>
                  <p className="text-sm">Verification: {farmer.verification_status}</p>
                  <form onSubmit={submitRenewal} className="mt-3 space-y-2">
                    <Label htmlFor="renew-plan">Renew membership</Label>
                    <select id="renew-plan" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={renewPlan} onChange={(e) => setRenewPlan(e.target.value)}>
                      <option value="basic">Farm Basic</option>
                      <option value="plus">Farm Plus</option>
                      <option value="professional">Farm Professional</option>
                      <option value="strategic">Strategic Farm Partner</option>
                    </select>
                    {renewPlan !== "basic" && (
                      <>
                        <Label htmlFor="renew-ref">Bank transfer reference</Label>
                        <Input id="renew-ref" value={renewRef} onChange={(e) => setRenewRef(e.target.value)} required />
                      </>
                    )}
                    <Button type="submit" size="sm">Request renewal</Button>
                  </form>
                  {retention?.renewals[0] && <p className="text-xs text-muted-foreground mt-2">Latest renewal: {retention.renewals[0].status.replace(/_/g, " ")}</p>}
                </div>
                <div className="bg-card border border-border rounded-xl p-5 shadow-card">
                  <h2 className="font-display text-xl mb-3">Farm profile</h2>
                  <p className="text-sm">{farmer.farm_name}</p>
                  <p className="text-sm">{farmer.full_name}</p>
                  <p className="text-sm">{formatPkMobile(farmer.mobile)}</p>
                  <p className="text-sm">{farmer.city}, {farmer.district}, {farmer.province}</p>
                  <p className="text-sm">Category: {farmer.farm_category.replace("_", " ")}</p>
                  <p className="text-sm">Capacity: {farmer.farm_capacity}</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-5 shadow-card">
                  <h2 className="font-display text-xl mb-3">Support</h2>
                  <div className="flex flex-col gap-2">
                    <WhatsAppButton intent="technical" label="Technical enquiry" />
                    <WhatsAppButton intent="membership" label="Commercial enquiry" />
                    <WhatsAppButton intent="availability" label="Order / product support" />
                  </div>
                  <form
                    className="mt-3 space-y-2"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setError("");
                      const result = await farmClubApi.createTicket({ kind: ticketKind, subject: ticketSubject, body: ticketBody });
                      if (!result.ok) {
                        setError(result.error);
                        return;
                      }
                      setTicketSubject("");
                      setTicketBody("");
                      setNotice("Support request submitted. Synergy will follow up on this account.");
                      await loadCommercial();
                    }}
                  >
                    <Label htmlFor="ticket-kind">In-app support request</Label>
                    <select id="ticket-kind" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={ticketKind} onChange={(e) => setTicketKind(e.target.value)}>
                      <option value="technical">Technical enquiry</option>
                      <option value="commercial">Commercial enquiry</option>
                      <option value="order">Order complaint</option>
                      <option value="account">Account support</option>
                    </select>
                    <Input value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} placeholder="Subject" required />
                    <Input value={ticketBody} onChange={(e) => setTicketBody(e.target.value)} placeholder="Message" required />
                    <Button type="submit" size="sm">Submit support request</Button>
                  </form>
                  {scale?.tickets.map((ticket) => (
                    <p key={ticket.id} className="text-xs text-muted-foreground">{ticket.subject} · {ticket.status.replace("_", " ")}</p>
                  ))}
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                <h2 className="font-display text-xl">My Pre-Bookings</h2>
                {!commercial?.bookings.length && <p className="text-sm text-muted-foreground">No reservations yet. Published campaigns appear on the pre-book page.</p>}
                {commercial?.bookings.map((booking) => (
                  <div key={booking.id} className="border border-border rounded-lg p-4 space-y-2">
                    <p className="font-semibold">{booking.reference} · {booking.productName}</p>
                    <p className="text-sm">Qty {booking.quantity} · Order {formatPkr(booking.orderValuePkr)} · Deposit {formatPkr(booking.depositPkr)}</p>
                    <p className="text-sm">Payment: {booking.paymentStatus} · Booking: {booking.bookingStatus.replace(/_/g, " ")}</p>
                    <p className="text-sm">Delivery: {(booking.deliveryStatus || "not_dispatched").replace(/_/g, " ")}</p>
                    {booking.bookingStatus !== "confirmed" && booking.bookingStatus !== "cancelled" && (
                      <form onSubmit={(event) => submitPayment(event, booking)} className="flex flex-wrap gap-2 items-end">
                        <div>
                          <Label htmlFor={`pay-${booking.id}`}>Bank reference</Label>
                          <Input id={`pay-${booking.id}`} value={paymentRefs[booking.id] || booking.paymentReference || ""} onChange={(e) => setPaymentRefs((current) => ({ ...current, [booking.id]: e.target.value }))} />
                        </div>
                        <Button type="submit" size="sm">Submit reference</Button>
                      </form>
                    )}
                  </div>
                ))}
                {bank && <p className="text-sm text-muted-foreground">{bank}</p>}
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="bg-card border border-border rounded-xl p-5 shadow-card">
                  <h2 className="font-display text-xl mb-3">My Orders</h2>
                  {!confirmedOrders.length && <p className="text-sm text-muted-foreground">Confirmed orders appear here only after payment verification and supplier confirmation.</p>}
                  {confirmedOrders.map((order) => (
                    <p key={order.id} className="text-sm">{order.reference} · {order.productName} · Qty {order.quantity} · {formatPkr(order.orderValuePkr)} · {order.paymentStatus} · {order.deliveryStatus.replace(/_/g, " ")}</p>
                  ))}
                </div>
                <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                  <h2 className="font-display text-xl">My Farm Advance</h2>
                  <p className="text-sm">Verified purchasing advance: {formatPkr(commercial?.advance.balancePkr || 0)}</p>
                  <p className="text-sm">Approved promotional credit: {formatPkr(commercial?.advance.promoCreditPkr || 0)}</p>
                  <p className="text-sm text-muted-foreground">Advances are purchasing liabilities for future farm procurement. They are not deposits in a wallet and they do not earn interest.</p>
                  <form onSubmit={submitAdvance} className="space-y-2">
                    <Label htmlFor="advance-amount">Advance amount (PKR)</Label>
                    <Input id="advance-amount" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
                    <Label htmlFor="advance-ref">Bank transfer reference</Label>
                    <Input id="advance-ref" value={advanceRef} onChange={(e) => setAdvanceRef(e.target.value)} required />
                    <Button type="submit" size="sm">Submit advance for verification</Button>
                  </form>
                  {commercial?.transactions.map((tx) => (
                    <p key={tx.id} className="text-sm">{tx.public_ref || tx.id} · {tx.kind.replace(/_/g, " ")} · {formatPkr(tx.amount_pkr)} · {tx.status}</p>
                  ))}
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-5 shadow-card">
                <h2 className="font-display text-xl mb-3">Collective reservations</h2>
                {!commercial?.reservations.length && <p className="text-sm text-muted-foreground">No collective reservations yet.</p>}
                {commercial?.reservations.map((reservation) => (
                  <p key={reservation.id} className="text-sm">Qty {reservation.quantity} · {reservation.status} · {reservation.verified ? "Verified" : "Awaiting verification"}</p>
                ))}
              </div>

              <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                <h2 className="font-display text-xl">My Rewards</h2>
                <p className="text-sm">Available purchasing credits: {formatPkr(retention?.loyalty.balancePkr || 0)}</p>
                <p className="text-sm">Earned: {formatPkr(retention?.loyalty.earnedPkr || 0)} · Redeemed: {formatPkr(retention?.loyalty.redeemedPkr || 0)} · Expired: {formatPkr(retention?.loyalty.expiredPkr || 0)}</p>
                <p className="text-sm text-muted-foreground">Rewards are purchasing credits, not cash or interest. Credits appear only after Synergy approves them.</p>
                <form onSubmit={submitRedeem} className="flex flex-wrap gap-2 items-end">
                  <div>
                    <Label htmlFor="redeem-amount">Redeem amount (PKR)</Label>
                    <Input id="redeem-amount" type="number" min={1} value={redeemAmount} onChange={(e) => setRedeemAmount(e.target.value)} />
                  </div>
                  <Button type="submit" size="sm">Request redemption</Button>
                </form>
                {!retention?.loyalty.transactions.length && <p className="text-sm text-muted-foreground">No reward transactions yet.</p>}
                {retention?.loyalty.transactions.map((tx) => (
                  <p key={tx.id} className="text-sm">{tx.public_ref || tx.id} · {tx.kind} · {formatPkr(tx.amount_pkr)} · {tx.status}{tx.expires_at ? ` · expires ${new Date(tx.expires_at).toLocaleDateString("en-PK")}` : ""}</p>
                ))}
              </div>

              <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                <h2 className="font-display text-xl">Notifications {retention?.unreadCount ? `(${retention.unreadCount} unread)` : ""}</h2>
                {!retention?.notifications.length && <p className="text-sm text-muted-foreground">No notifications yet.</p>}
                {retention?.notifications.map((note) => (
                  <div key={note.id} className="border border-border rounded-lg p-3">
                    <p className="font-semibold text-sm">{note.title}</p>
                    <p className="text-sm text-muted-foreground">{note.body}</p>
                    {!note.read_at && (
                      <Button size="sm" variant="outline" className="mt-2" onClick={async () => { await farmClubApi.markNotificationRead(note.id); await loadCommercial(); }}>Mark read</Button>
                    )}
                  </div>
                ))}
              </div>

              {farmer.membership_status === "pending_payment" && (
                <p className="text-sm text-muted-foreground">
                  Your paid membership request is pending. Synergy will activate it only after payment is confirmed. Contact the team on WhatsApp with your membership number.
                </p>
              )}
              {farmer.verification_status !== "verified" && (
                <p className="text-sm text-muted-foreground">
                  Commercial reservations can be submitted after Synergy verifies your farm.
                </p>
              )}
              <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                <h2 className="font-display text-xl">Farm ambassador</h2>
                <p className="text-sm text-muted-foreground">Verified farms can apply to refer other farms. Referral credits stay disabled until Synergy publishes an approved rule, and they remain purchasing credits rather than cash.</p>
                {!scale?.ambassador && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      setError("");
                      const result = await farmClubApi.applyAmbassador();
                      if (!result.ok) {
                        setError(result.error);
                        return;
                      }
                      setNotice("Ambassador application submitted. The referral code becomes usable after Synergy activates it.");
                      await loadCommercial();
                    }}
                  >
                    Apply as farm ambassador
                  </Button>
                )}
                {scale?.ambassador && (
                  <>
                    <p className="text-sm">Status: {scale.ambassador.status}</p>
                    <p className="text-sm">Referral code: {scale.ambassador.status === "active" ? scale.ambassador.code : "Available after activation"}</p>
                    {scale.ambassador.status === "active" && (
                      <p className="text-sm">
                        Share{" "}
                        <Link to={`/farm-club/register?ref=${encodeURIComponent(scale.ambassador.code)}`} className="text-secondary underline">
                          /farm-club/register?ref={scale.ambassador.code}
                        </Link>
                      </p>
                    )}
                    {scale.referrals.map((referral) => (
                      <p key={referral.id} className="text-sm">Referral {referral.status}</p>
                    ))}
                  </>
                )}
              </div>
              <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                <h2 className="font-display text-xl">Privacy request</h2>
                <p className="text-sm text-muted-foreground">You can ask Synergy to delete personal account details. Financial, tax and booking records may be retained where the law requires it. Approval anonymises login details and signs the account out.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    setError("");
                    const result = await farmClubApi.requestDeletion("Member requested deletion of personal account details.");
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setNotice("Deletion request submitted. Synergy will review it before any personal details are removed.");
                  }}
                >
                  Request deletion of personal details
                </Button>
              </div>
              <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
                <h2 className="font-display text-xl">Credit account</h2>
                <p className="text-sm text-muted-foreground">{credit?.notice || "Membership does not approve credit. A flock result does not cancel an invoice."}</p>
                {credit && (
                  <>
                    <p className="text-sm">Status: {credit.account.status.replace(/_/g, " ")}</p>
                    <p className="text-sm">Category: {credit.account.category.replace(/_/g, " ")}</p>
                    <p className="text-sm">Approved limit: {formatPkr(credit.account.creditLimitPkr)}</p>
                    <p className="text-sm">Available credit: {formatPkr(credit.account.availableCreditPkr)}</p>
                    <p className="text-sm">Outstanding: {formatPkr(credit.account.outstandingPkr)}</p>
                    <p className="text-sm">Payment days: {credit.account.paymentDays ?? "Not approved"}</p>
                    <p className="text-sm">Credit start: {credit.account.creditStartBasis ? credit.account.creditStartBasis.replace(/_/g, " ") : "Not approved"}</p>
                    {credit.invoices.length === 0 && <p className="text-sm text-muted-foreground">No credit invoices are recorded on this account.</p>}
                    {credit.invoices.map((invoice) => (
                      <p key={invoice.id} className="text-sm break-words">{invoice.invoiceNumber} · {invoice.productName} · outstanding {formatPkr(invoice.outstandingPkr)} · due {invoice.dueOn} · {invoice.status}</p>
                    ))}
                    {credit.payments.map((payment) => (
                      <p key={payment.id} className="text-sm">Payment {formatPkr(payment.amountPkr)} on {payment.paidOn}{payment.reference ? ` · ${payment.reference}` : ""}</p>
                    ))}
                    <form
                      className="space-y-2"
                      onSubmit={async (event) => {
                        event.preventDefault();
                        setError("");
                        const result = await farmClubApi.reportFlockLoss({ details: flockDetails, invoiceId: extensionInvoiceId });
                        if (!result.ok) {
                          setError(result.error);
                          return;
                        }
                        setFlockDetails("");
                        setNotice(result.data.notice);
                        await loadCommercial();
                      }}
                    >
                      <Label htmlFor="credit-invoice">Invoice for a flock-loss or extension request</Label>
                      <select id="credit-invoice" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={extensionInvoiceId} onChange={(e) => setExtensionInvoiceId(e.target.value)}>
                        <option value="">No specific invoice</option>
                        {credit.invoices.map((invoice) => (
                          <option key={invoice.id} value={invoice.id}>{invoice.invoiceNumber}</option>
                        ))}
                      </select>
                      <Label htmlFor="flock-details">Flock loss or payment-extension request</Label>
                      <Input id="flock-details" value={flockDetails} onChange={(e) => setFlockDetails(e.target.value)} required />
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="sm">Report flock loss</Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            setError("");
                            const result = await farmClubApi.requestCreditExtension({ details: flockDetails, invoiceId: extensionInvoiceId });
                            if (!result.ok) {
                              setError(result.error);
                              return;
                            }
                            setFlockDetails("");
                            setNotice(result.data.notice);
                            await loadCommercial();
                          }}
                        >
                          Request extension
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </div>
              <Link to="/farm-club/membership" className="text-sm text-secondary font-semibold">View membership benefits</Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
