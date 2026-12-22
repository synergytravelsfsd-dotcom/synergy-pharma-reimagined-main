import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { farmClubApi } from "@/lib/farmClub/api";
import { formatPkr } from "@/lib/farmClub/money";
import type { LoyaltyRule, LoyaltyTransaction, MembershipRenewal, PreBooking } from "@/lib/farmClub/types";

const RetentionAdmin = () => {
  const [rules, setRules] = useState<LoyaltyRule[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [renewals, setRenewals] = useState<MembershipRenewal[]>([]);
  const [bookings, setBookings] = useState<PreBooking[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editingRewardId, setEditingRewardId] = useState("");
  const [editingRenewalId, setEditingRenewalId] = useState("");

  const load = async () => {
    const [loyaltyResult, renewalResult, bookingResult] = await Promise.all([
      farmClubApi.adminLoyalty(),
      farmClubApi.adminRenewals(),
      farmClubApi.adminBookings(),
    ]);
    if (!loyaltyResult.ok) {
      setError(loyaltyResult.error);
      return;
    }
    setRules(loyaltyResult.data.rules as LoyaltyRule[]);
    setTransactions(loyaltyResult.data.transactions as LoyaltyTransaction[]);
    if (renewalResult.ok) setRenewals(renewalResult.data.renewals as MembershipRenewal[]);
    if (bookingResult.ok) setBookings(bookingResult.data.bookings as PreBooking[]);
  };

  useEffect(() => {
    load();
  }, []);

  const run = async (action: Promise<{ ok: boolean; error?: string }>, success: string) => {
    setError("");
    setNotice("");
    const result = await action;
    if (!result.ok) {
      setError(result.error || "Request failed.");
      return;
    }
    setNotice(success);
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl mb-2">Retention</h2>
        <p className="text-sm text-muted-foreground">Renewals, reward rules and notifications. Reward credits stay pending until you approve them, and they are purchasing credits rather than cash.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-secondary font-medium">{notice}</p>}

      <div className="grid md:grid-cols-2 gap-4">
        {rules.map((rule) => (
          <form
            key={rule.id}
            className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              run(farmClubApi.adminUpdateLoyaltyRule(rule.id, {
                percent: Number(data.get("percent")),
                fixedPkr: Number(data.get("fixedPkr")),
                enabled: data.get("enabled") === "on",
                notes: data.get("notes"),
              }), "Reward rule saved.");
            }}
          >
            <h3 className="font-semibold">{rule.label}</h3>
            <Label>Percent</Label>
            <Input name="percent" type="number" min={0} max={100} step="0.1" defaultValue={rule.percent} />
            <Label>Fixed credit PKR</Label>
            <Input name="fixedPkr" type="number" min={0} defaultValue={rule.fixedPkr} />
            <Label>Notes</Label>
            <Input name="notes" defaultValue={rule.notes || ""} />
            <label className="text-sm flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={Boolean(rule.enabled)} /> Publish this rule</label>
            <Button type="submit" size="sm">Save rule</Button>
          </form>
        ))}
      </div>

      <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left"><th className="p-3">Reward</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {transactions.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No reward transactions yet.</td></tr>}
            {transactions.map((tx) => (
              <>
              <tr key={tx.id} className="border-b align-top">
                <td className="p-3">{tx.public_ref || tx.id}<div className="text-muted-foreground">{tx.kind}</div></td>
                <td className="p-3">{formatPkr(tx.amount_pkr)}</td>
                <td className="p-3">{tx.status}</td>
                <td className="p-3 space-x-2">
                  {tx.status === "pending" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setEditingRewardId(editingRewardId === tx.id ? "" : tx.id)}>{editingRewardId === tx.id ? "Close edit" : "Edit"}</Button>
                      <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateLoyaltyTx(tx.id, { approve: true }), "Reward transaction approved.")}>Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateLoyaltyTx(tx.id, { reject: true }), "Reward transaction declined.")}>Decline</Button>
                    </>
                  )}
                </td>
              </tr>
              {editingRewardId === tx.id && (
                <tr key={`${tx.id}-edit`} className="border-b">
                  <td className="p-3" colSpan={4}>
                    <form
                      className="grid md:grid-cols-2 gap-3"
                      onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        run(farmClubApi.adminUpdateLoyaltyTx(tx.id, { amountPkr: data.get("amountPkr"), notes: data.get("notes") }), "Pending reward updated.").then(() => setEditingRewardId(""));
                      }}
                    >
                      <div><Label>Amount PKR</Label><Input name="amountPkr" type="number" min={1} defaultValue={tx.amount_pkr} required /></div>
                      <div><Label>Notes</Label><Input name="notes" defaultValue={tx.notes || ""} /></div>
                      <Button type="submit" size="sm" className="w-fit">Save reward changes</Button>
                    </form>
                  </td>
                </tr>
              )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left"><th className="p-3">Renewal</th><th className="p-3">Plan</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {renewals.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No renewal requests yet.</td></tr>}
            {renewals.map((renewal) => (
              <>
              <tr key={renewal.id} className="border-b align-top">
                <td className="p-3">{renewal.farmer_id}<div className="text-muted-foreground">{renewal.payment_reference || "No bank reference"}</div></td>
                <td className="p-3">{renewal.plan_id}</td>
                <td className="p-3">{renewal.status.replace(/_/g, " ")}</td>
                <td className="p-3 space-x-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingRenewalId(editingRenewalId === renewal.id ? "" : renewal.id)}>{editingRenewalId === renewal.id ? "Close edit" : "Edit"}</Button>
                  {renewal.status !== "confirmed" && renewal.status !== "rejected" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateRenewal(renewal.id, { confirm: true }), "Renewal confirmed.")}>Confirm</Button>
                      <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateRenewal(renewal.id, { reject: true }), "Renewal declined.")}>Decline</Button>
                    </>
                  )}
                </td>
              </tr>
              {editingRenewalId === renewal.id && (
                <tr key={`${renewal.id}-edit`} className="border-b">
                  <td className="p-3" colSpan={4}>
                    <form
                      className="grid md:grid-cols-3 gap-3"
                      onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        run(farmClubApi.adminUpdateRenewal(renewal.id, {
                          planId: data.get("planId"),
                          paymentReference: data.get("paymentReference"),
                          status: data.get("status"),
                        }), "Renewal updated.").then(() => setEditingRenewalId(""));
                      }}
                    >
                      <div>
                        <Label>Plan</Label>
                        <select name="planId" defaultValue={renewal.plan_id} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                          <option value="basic">basic</option>
                          <option value="plus">plus</option>
                          <option value="professional">professional</option>
                          <option value="strategic">strategic</option>
                        </select>
                      </div>
                      <div><Label>Bank reference</Label><Input name="paymentReference" defaultValue={renewal.payment_reference || ""} /></div>
                      <div>
                        <Label>Status</Label>
                        <select name="status" defaultValue={renewal.status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                          <option value="pending_payment">Pending payment</option>
                          <option value="pending_confirmation">Pending confirmation</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <Button type="submit" size="sm" className="w-fit">Save renewal changes</Button>
                    </form>
                  </td>
                </tr>
              )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3">
        {bookings.filter((booking) => booking.bookingStatus === "confirmed").map((booking) => (
          <div key={booking.id} className="bg-card border border-border rounded-xl p-4 shadow-card flex flex-wrap justify-between gap-3">
            <div>
              <p className="font-semibold">{booking.reference} · {booking.productName}</p>
              <p className="text-sm text-muted-foreground">Delivery: {(booking.deliveryStatus || "not_dispatched").replace(/_/g, " ")}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateDelivery(booking.id, "not_dispatched"), "Marked not dispatched.")}>Not dispatched</Button>
              <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateDelivery(booking.id, "dispatched"), "Marked dispatched.")}>Dispatched</Button>
              <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateDelivery(booking.id, "delivered"), "Marked delivered.")}>Delivered</Button>
            </div>
          </div>
        ))}
      </div>

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          run(farmClubApi.adminSendNotification({ title, body }), "Notification sent to all members.");
        }}
      >
        <h3 className="font-display text-xl">Send an in-app notice</h3>
        <Label htmlFor="notice-title">Title</Label>
        <Input id="notice-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <Label htmlFor="notice-body">Message</Label>
        <Input id="notice-body" value={body} onChange={(e) => setBody(e.target.value)} required />
        <Button type="submit" size="sm">Send to all members</Button>
      </form>
    </div>
  );
};

export default RetentionAdmin;
