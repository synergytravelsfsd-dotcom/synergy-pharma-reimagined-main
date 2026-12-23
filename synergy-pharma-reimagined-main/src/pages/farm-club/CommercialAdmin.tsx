import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { farmClubApi } from "@/lib/farmClub/api";
import { formatPkr } from "@/lib/farmClub/money";
import type { AdvanceTransaction, CollectiveCampaign, CollectiveReservation, FarmProduct, ImportCampaign, PreBooking } from "@/lib/farmClub/types";

const CommercialAdmin = () => {
  const [products, setProducts] = useState<FarmProduct[]>([]);
  const [campaigns, setCampaigns] = useState<ImportCampaign[]>([]);
  const [bookings, setBookings] = useState<PreBooking[]>([]);
  const [collective, setCollective] = useState<CollectiveCampaign[]>([]);
  const [reservations, setReservations] = useState<CollectiveReservation[]>([]);
  const [transactions, setTransactions] = useState<AdvanceTransaction[]>([]);
  const [bank, setBank] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingCampaignId, setEditingCampaignId] = useState("");
  const [editingProductId, setEditingProductId] = useState("");
  const [editingBookingId, setEditingBookingId] = useState("");
  const [editingCollectiveId, setEditingCollectiveId] = useState("");
  const [editingReservationId, setEditingReservationId] = useState("");
  const [editingAdvanceId, setEditingAdvanceId] = useState("");

  const load = async () => {
    const [productResult, campaignResult, bookingResult, collectiveResult, advanceResult, settingsResult] = await Promise.all([
      farmClubApi.adminProducts(),
      farmClubApi.adminCampaigns(),
      farmClubApi.adminBookings(),
      farmClubApi.adminCollective(),
      farmClubApi.adminAdvances(),
      farmClubApi.publicSettings(),
    ]);
    setLoading(false);
    if (!productResult.ok) {
      setError(productResult.error);
      return;
    }
    setProducts(productResult.data.products as FarmProduct[]);
    if (campaignResult.ok) setCampaigns(campaignResult.data.campaigns as ImportCampaign[]);
    if (bookingResult.ok) setBookings(bookingResult.data.bookings as PreBooking[]);
    if (collectiveResult.ok) {
      setCollective(collectiveResult.data.campaigns as CollectiveCampaign[]);
      setReservations(collectiveResult.data.reservations as CollectiveReservation[]);
    }
    if (advanceResult.ok) setTransactions(advanceResult.data.transactions as AdvanceTransaction[]);
    if (settingsResult.ok) setBank(settingsResult.data.bankInstructions);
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
      return false;
    }
    setNotice(success);
    await load();
    return true;
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl mb-2">Commercial operations</h2>
        <p className="text-sm text-muted-foreground">Publish products and campaigns only after regulatory approval. Submitted bookings and advances stay unconfirmed until finance verification. Only farmer prices appear on the public catalogue. Trader and distributor prices stay internal for promotional discussion and net-savings checks.</p>
      </div>
      {loading && <p className="text-sm text-muted-foreground">Loading commercial records...</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-secondary font-medium">{notice}</p>}

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateProduct({
            name: data.get("name"),
            manufacturerName: data.get("manufacturerName"),
            countryOfOrigin: data.get("countryOfOrigin"),
            packSize: data.get("packSize"),
            description: data.get("description"),
            category: data.get("category"),
            unitPricePkr: data.get("unitPricePkr"),
            pricePackSize: data.get("pricePackSize"),
            traderPricePkr: data.get("traderPricePkr"),
            distributorPricePkr: data.get("distributorPricePkr"),
            regulatoryStatus: "pending",
            availability: "unavailable",
          }), "Product saved as pending regulatory review.");
          event.currentTarget.reset();
        }}
      >
        <h3 className="font-display text-xl md:col-span-2">Add product</h3>
        <div><Label>Name</Label><Input name="name" required /></div>
        <div><Label>Manufacturer</Label><Input name="manufacturerName" required /></div>
        <div><Label>Country of origin</Label><Input name="countryOfOrigin" required /></div>
        <div><Label>Pack size</Label><Input name="packSize" required /></div>
        <div>
          <Label>Classification</Label>
          <select name="category" required className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="nutritional-supplements">Nutritional Supplements</option>
            <option value="biosecurity">Biosecurity Products</option>
            <option value="feed-additives">Feed Additives</option>
            <option value="phytobiotics">Phytobiotics</option>
            <option value="veterinary-medicines">Veterinary Medicines</option>
          </select>
        </div>
        <div><Label>Farmer price PKR (public)</Label><Input name="unitPricePkr" type="number" min={0} /></div>
        <div><Label>Price packing</Label><Input name="pricePackSize" placeholder="5 Ltr" /></div>
        <div><Label>Trader price PKR (internal)</Label><Input name="traderPricePkr" type="number" min={0} /></div>
        <div><Label>Distributor price PKR (internal)</Label><Input name="distributorPricePkr" type="number" min={0} /></div>
        <div className="md:col-span-2"><Label>Description</Label><Textarea name="description" required /></div>
        <Button type="submit" className="md:col-span-2 w-fit">Save product</Button>
      </form>

      <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b text-left"><th className="p-3">Product</th><th className="p-3">Regulatory</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {products.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={3}>No products yet.</td></tr>}
            {products.map((product) => (
              <>
              <tr key={product.id} className="border-b align-top">
                <td className="p-3">{product.name}<div className="text-muted-foreground">{product.packSize}{product.category ? ` · ${product.category}` : ""}</div><div className="text-muted-foreground">{product.manufacturerName} · {product.countryOfOrigin}</div>{product.unitPricePkr != null && <div className="text-muted-foreground">Farmer {formatPkr(product.unitPricePkr)}{product.pricePackSize ? ` / ${product.pricePackSize}` : ""}</div>}{(product.traderPricePkr != null || product.distributorPricePkr != null) && <div className="text-muted-foreground">Internal trader {product.traderPricePkr != null ? formatPkr(product.traderPricePkr) : "—"} · distributor {product.distributorPricePkr != null ? formatPkr(product.distributorPricePkr) : "—"}</div>}</td>
                <td className="p-3">{product.regulatoryStatus} · {product.availability}</td>
                <td className="p-3 space-x-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingProductId(editingProductId === product.id ? "" : product.id)}>{editingProductId === product.id ? "Close edit" : "Edit"}</Button>
                  <label className="inline-flex items-center gap-2 text-xs">
                    Image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const uploaded = await farmClubApi.adminUpload(file);
                        if (!uploaded.ok) {
                          setError(uploaded.error);
                          return;
                        }
                        await run(farmClubApi.adminUpdateProduct(product.id, { imagePath: uploaded.data.imagePath }), "Product image saved.");
                      }}
                    />
                  </label>
                  <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateProduct(product.id, { regulatoryStatus: "approved", availability: "available" }), "Product approved.")}>Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateProduct(product.id, { regulatoryStatus: "rejected", availability: "unavailable" }), "Product rejected.")}>Reject</Button>
                </td>
              </tr>
              {editingProductId === product.id && (
                <tr key={`${product.id}-edit`} className="border-b">
                  <td className="p-3" colSpan={3}>
                    <form
                      className="grid md:grid-cols-2 gap-3"
                      onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        run(farmClubApi.adminUpdateProduct(product.id, {
                          name: data.get("name"),
                          manufacturerName: data.get("manufacturerName"),
                          countryOfOrigin: data.get("countryOfOrigin"),
                          packSize: data.get("packSize"),
                          description: data.get("description"),
                          category: data.get("category"),
                          unitPricePkr: data.get("unitPricePkr") === "" ? null : data.get("unitPricePkr"),
                          pricePackSize: data.get("pricePackSize"),
                          traderPricePkr: data.get("traderPricePkr") === "" ? null : data.get("traderPricePkr"),
                          distributorPricePkr: data.get("distributorPricePkr") === "" ? null : data.get("distributorPricePkr"),
                          regulatoryStatus: data.get("regulatoryStatus"),
                          availability: data.get("availability"),
                        }), "Product updated.").then((saved) => {
                          if (saved) setEditingProductId("");
                        });
                      }}
                    >
                      <div><Label>Name</Label><Input name="name" defaultValue={product.name} required /></div>
                      <div><Label>Manufacturer</Label><Input name="manufacturerName" defaultValue={product.manufacturerName} required /></div>
                      <div><Label>Country of origin</Label><Input name="countryOfOrigin" defaultValue={product.countryOfOrigin} required /></div>
                      <div><Label>Pack size</Label><Input name="packSize" defaultValue={product.packSize} required /></div>
                      <div>
                        <Label>Classification</Label>
                        <select name="category" defaultValue={product.category || ""} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                          <option value="">Unclassified</option>
                          <option value="nutritional-supplements">Nutritional Supplements</option>
                          <option value="biosecurity">Biosecurity Products</option>
                          <option value="feed-additives">Feed Additives</option>
                          <option value="phytobiotics">Phytobiotics</option>
                          <option value="veterinary-medicines">Veterinary Medicines</option>
                        </select>
                      </div>
                      <div><Label>Farmer price PKR (public)</Label><Input name="unitPricePkr" type="number" min={0} defaultValue={product.unitPricePkr ?? ""} /></div>
                      <div><Label>Price packing</Label><Input name="pricePackSize" defaultValue={product.pricePackSize ?? ""} /></div>
                      <div><Label>Trader price PKR (internal)</Label><Input name="traderPricePkr" type="number" min={0} defaultValue={product.traderPricePkr ?? ""} /></div>
                      <div><Label>Distributor price PKR (internal)</Label><Input name="distributorPricePkr" type="number" min={0} defaultValue={product.distributorPricePkr ?? ""} /></div>
                      <div>
                        <Label>Regulatory status</Label>
                        <select name="regulatoryStatus" defaultValue={product.regulatoryStatus} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <div>
                        <Label>Availability</Label>
                        <select name="availability" defaultValue={product.availability} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                          <option value="unavailable">Unavailable</option>
                          <option value="available">Available</option>
                        </select>
                      </div>
                      <div className="md:col-span-2"><Label>Description</Label><Textarea name="description" defaultValue={product.description} required /></div>
                      <Button type="submit" className="md:col-span-2 w-fit">Save product changes</Button>
                    </form>
                  </td>
                </tr>
              )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateCampaign({
            productId: data.get("productId"),
            campaignType: data.get("campaignType"),
            status: data.get("status"),
            allocationQty: data.get("allocationQty"),
            minOrderQty: data.get("minOrderQty"),
            bookingPricePkr: data.get("bookingPricePkr"),
            depositPercent: data.get("depositPercent"),
            bookingDeadline: data.get("bookingDeadline"),
            deliveryEstimate: data.get("deliveryEstimate"),
            regulatoryApproved: data.get("regulatoryApproved") === "on",
            memberFirst: data.get("memberFirst") === "on",
          }), "Campaign saved.");
        }}
      >
        <h3 className="font-display text-xl md:col-span-2">Create import campaign</h3>
        <div>
          <Label>Product</Label>
          <select name="productId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
            <option value="">Select product</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name} ({product.regulatoryStatus})</option>)}
          </select>
        </div>
        <div>
          <Label>Type</Label>
          <select name="campaignType" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="prebook">Pre-book</option>
            <option value="drop">Import drop</option>
          </select>
        </div>
        <div>
          <Label>Status</Label>
          <select name="status" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="draft">Draft</option>
            <option value="upcoming">Upcoming</option>
            <option value="open">Open</option>
          </select>
        </div>
        <div><Label>Allocation</Label><Input name="allocationQty" type="number" min={1} required /></div>
        <div><Label>Minimum order</Label><Input name="minOrderQty" type="number" min={1} defaultValue={1} required /></div>
        <div><Label>Booking price PKR</Label><Input name="bookingPricePkr" type="number" min={1} required /></div>
        <div><Label>Deposit %</Label><Input name="depositPercent" type="number" min={0} max={100} defaultValue={30} required /></div>
        <div><Label>Booking deadline</Label><Input name="bookingDeadline" type="datetime-local" required /></div>
        <div><Label>Delivery estimate</Label><Input name="deliveryEstimate" required /></div>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" name="regulatoryApproved" /> Import regulatory checks approved</label>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" name="memberFirst" /> Active members first</label>
        <Button type="submit" className="md:col-span-2 w-fit">Save campaign</Button>
      </form>

      <div className="space-y-3">
        {campaigns.map((campaign) => (
          <div key={campaign.id} className="bg-card border border-border rounded-xl p-4 shadow-card space-y-4">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <p className="font-semibold">{campaign.product?.name} · {campaign.campaignType}</p>
                <p className="text-sm text-muted-foreground">{campaign.status} · remaining {campaign.remainingQty}/{campaign.allocationQty} · min {campaign.minOrderQty} · {formatPkr(campaign.bookingPricePkr)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditingCampaignId(editingCampaignId === campaign.id ? "" : campaign.id)}>{editingCampaignId === campaign.id ? "Close edit" : "Edit"}</Button>
                <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateCampaign(campaign.id, { status: "open", regulatoryApproved: true }), "Campaign opened.")}>Open</Button>
                <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateCampaign(campaign.id, { status: "cancelled" }), "Campaign cancelled.")}>Cancel</Button>
              </div>
            </div>
            {editingCampaignId === campaign.id && (
              <form
                className="grid md:grid-cols-2 gap-3 border-t border-border pt-4"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(farmClubApi.adminUpdateCampaign(campaign.id, {
                    campaignType: data.get("campaignType"),
                    status: data.get("status"),
                    allocationQty: data.get("allocationQty"),
                    minOrderQty: data.get("minOrderQty"),
                    bookingPricePkr: data.get("bookingPricePkr"),
                    depositPercent: data.get("depositPercent"),
                    bookingDeadline: data.get("bookingDeadline"),
                    deliveryEstimate: data.get("deliveryEstimate"),
                    campaignTerms: data.get("campaignTerms"),
                    refundTerms: data.get("refundTerms"),
                    regulatoryApproved: data.get("regulatoryApproved") === "on",
                    memberFirst: data.get("memberFirst") === "on",
                  }), "Campaign updated.").then((saved) => {
                    if (saved) setEditingCampaignId("");
                  });
                }}
              >
                <div>
                  <Label>Type</Label>
                  <select name="campaignType" defaultValue={campaign.campaignType} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="prebook">Pre-book</option>
                    <option value="drop">Import drop</option>
                  </select>
                </div>
                <div>
                  <Label>Status</Label>
                  <select name="status" defaultValue={campaign.status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="draft">Draft</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="open">Open</option>
                    <option value="fully_reserved">Fully reserved</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div><Label>Allocation</Label><Input name="allocationQty" type="number" min={1} defaultValue={campaign.allocationQty} required /></div>
                <div><Label>Minimum order</Label><Input name="minOrderQty" type="number" min={1} defaultValue={campaign.minOrderQty} required /></div>
                <div><Label>Booking price PKR</Label><Input name="bookingPricePkr" type="number" min={1} defaultValue={campaign.bookingPricePkr} required /></div>
                <div><Label>Deposit %</Label><Input name="depositPercent" type="number" min={0} max={100} defaultValue={campaign.depositPercent} required /></div>
                <div><Label>Booking deadline</Label><Input name="bookingDeadline" type="datetime-local" defaultValue={campaign.bookingDeadline?.slice(0, 16)} required /></div>
                <div><Label>Delivery estimate</Label><Input name="deliveryEstimate" defaultValue={campaign.deliveryEstimate} required /></div>
                <div className="md:col-span-2"><Label>Campaign terms</Label><Textarea name="campaignTerms" defaultValue={campaign.campaignTerms} rows={2} /></div>
                <div className="md:col-span-2"><Label>Refund terms</Label><Textarea name="refundTerms" defaultValue={campaign.refundTerms} rows={2} /></div>
                <label className="text-sm flex items-center gap-2"><input type="checkbox" name="regulatoryApproved" defaultChecked={campaign.regulatoryApproved} /> Import regulatory checks approved</label>
                <label className="text-sm flex items-center gap-2"><input type="checkbox" name="memberFirst" defaultChecked={campaign.memberFirst} /> Active members first</label>
                <Button type="submit" className="md:col-span-2 w-fit">Save campaign changes</Button>
              </form>
            )}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b text-left"><th className="p-3">Booking</th><th className="p-3">Farm</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {bookings.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No reservations yet.</td></tr>}
            {bookings.map((booking) => (
              <>
              <tr key={booking.id} className="border-b align-top">
                <td className="p-3">{booking.reference}<div>{booking.productName}</div><div className="text-muted-foreground">Qty {booking.quantity} · deposit {formatPkr(booking.depositPkr)}</div></td>
                <td className="p-3">{booking.farmName}<div className="text-muted-foreground">{booking.membershipNumber}</div><div className="text-muted-foreground">{booking.paymentReference || "No bank reference"}</div></td>
                <td className="p-3">{booking.paymentStatus} / {booking.bookingStatus}</td>
                <td className="p-3 space-y-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingBookingId(editingBookingId === booking.id ? "" : booking.id)}>{editingBookingId === booking.id ? "Close edit" : "Edit"}</Button>
                  <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateBooking(booking.id, { verifyPayment: true }), "Payment verified. Supplier confirmation is still required.")}>Verify payment</Button>
                  <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateBooking(booking.id, { confirmSupplier: true }), "Supplier allocation confirmed.")}>Confirm supplier</Button>
                  <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateBooking(booking.id, { cancel: true }), "Booking cancelled.")}>Cancel</Button>
                </td>
              </tr>
              {editingBookingId === booking.id && (
                <tr key={`${booking.id}-edit`} className="border-b">
                  <td className="p-3" colSpan={4}>
                    <form
                      className="grid md:grid-cols-2 gap-3"
                      onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        run(farmClubApi.adminUpdateBooking(booking.id, {
                          quantity: data.get("quantity"),
                          unitPricePkr: data.get("unitPricePkr"),
                          paymentReference: data.get("paymentReference"),
                          paymentStatus: data.get("paymentStatus"),
                          bookingStatus: data.get("bookingStatus"),
                          supplierConfirmed: data.get("supplierConfirmed") === "on",
                        }), "Booking updated.").then((saved) => {
                          if (saved) setEditingBookingId("");
                        });
                      }}
                    >
                      <div><Label>Quantity</Label><Input name="quantity" type="number" min={1} defaultValue={booking.quantity} required /></div>
                      <div><Label>Unit price PKR</Label><Input name="unitPricePkr" type="number" min={1} defaultValue={booking.orderValuePkr / booking.quantity} required /></div>
                      <div><Label>Bank reference</Label><Input name="paymentReference" defaultValue={booking.paymentReference || ""} /></div>
                      <div>
                        <Label>Payment status</Label>
                        <select name="paymentStatus" defaultValue={booking.paymentStatus} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                          <option value="unpaid">Unpaid</option>
                          <option value="submitted">Submitted</option>
                          <option value="verified">Verified</option>
                        </select>
                      </div>
                      <div>
                        <Label>Booking status</Label>
                        <select name="bookingStatus" defaultValue={booking.bookingStatus} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                          <option value="submitted">Submitted</option>
                          <option value="payment_verified">Payment verified</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </div>
                      <label className="text-sm flex items-center gap-2"><input type="checkbox" name="supplierConfirmed" defaultChecked={booking.supplierConfirmed} /> Supplier confirmed</label>
                      <Button type="submit" className="md:col-span-2 w-fit">Save booking changes</Button>
                    </form>
                  </td>
                </tr>
              )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateCollective({
            productId: data.get("productId"),
            status: data.get("status"),
            targetQty: data.get("targetQty"),
            minGroupQty: data.get("minGroupQty"),
            proposedPricePkr: data.get("proposedPricePkr"),
            bookingDeadline: data.get("bookingDeadline"),
            regulatoryApproved: data.get("regulatoryApproved") === "on",
          }), "Collective campaign saved.");
        }}
      >
        <h3 className="font-display text-xl md:col-span-2">Create collective campaign</h3>
        <div>
          <Label>Product</Label>
          <select name="productId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
            <option value="">Select product</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
        </div>
        <div>
          <Label>Status</Label>
          <select name="status" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="draft">Draft</option>
            <option value="open">Open</option>
          </select>
        </div>
        <div><Label>Target quantity</Label><Input name="targetQty" type="number" min={1} required /></div>
        <div><Label>Minimum group quantity</Label><Input name="minGroupQty" type="number" min={1} required /></div>
        <div><Label>Proposed price PKR</Label><Input name="proposedPricePkr" type="number" min={1} required /></div>
        <div><Label>Deadline</Label><Input name="bookingDeadline" type="datetime-local" required /></div>
        <label className="text-sm flex items-center gap-2 md:col-span-2"><input type="checkbox" name="regulatoryApproved" /> Regulatory checks approved</label>
        <Button type="submit" className="w-fit">Save collective campaign</Button>
      </form>

      {collective.map((campaign) => (
        <div key={campaign.id} className="bg-card border border-border rounded-xl p-4 shadow-card space-y-4">
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <p className="font-semibold">{campaign.product?.name}</p>
              <p className="text-sm text-muted-foreground">{campaign.status} · verified {campaign.verifiedQty}/{campaign.targetQty} · farms {campaign.participatingFarms}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setEditingCollectiveId(editingCollectiveId === campaign.id ? "" : campaign.id)}>{editingCollectiveId === campaign.id ? "Close edit" : "Edit"}</Button>
          </div>
          {editingCollectiveId === campaign.id && (
            <form
              className="grid md:grid-cols-2 gap-3 border-t border-border pt-4"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                run(farmClubApi.adminUpdateCollective(campaign.id, {
                  status: data.get("status"),
                  targetQty: data.get("targetQty"),
                  minGroupQty: data.get("minGroupQty"),
                  proposedPricePkr: data.get("proposedPricePkr"),
                  finalPricePkr: data.get("finalPricePkr") === "" ? null : data.get("finalPricePkr"),
                  bookingDeadline: data.get("bookingDeadline"),
                  nextSteps: data.get("nextSteps"),
                  refundTerms: data.get("refundTerms"),
                  regulatoryApproved: data.get("regulatoryApproved") === "on",
                }), "Collective campaign updated.").then((saved) => {
                  if (saved) setEditingCollectiveId("");
                });
              }}
            >
              <div>
                <Label>Status</Label>
                <select name="status" defaultValue={campaign.status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="draft">Draft</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div><Label>Target quantity</Label><Input name="targetQty" type="number" min={1} defaultValue={campaign.targetQty} required /></div>
              <div><Label>Minimum group quantity</Label><Input name="minGroupQty" type="number" min={1} defaultValue={campaign.minGroupQty} required /></div>
              <div><Label>Proposed price PKR</Label><Input name="proposedPricePkr" type="number" min={1} defaultValue={campaign.proposedPricePkr} required /></div>
              <div><Label>Final price PKR</Label><Input name="finalPricePkr" type="number" min={0} defaultValue={campaign.finalPricePkr ?? ""} /></div>
              <div><Label>Deadline</Label><Input name="bookingDeadline" type="datetime-local" defaultValue={campaign.bookingDeadline?.slice(0, 16)} required /></div>
              <div className="md:col-span-2"><Label>Next steps</Label><Textarea name="nextSteps" defaultValue={campaign.nextSteps} rows={2} /></div>
              <div className="md:col-span-2"><Label>Refund terms</Label><Textarea name="refundTerms" defaultValue={campaign.refundTerms} rows={2} /></div>
              <label className="text-sm flex items-center gap-2"><input type="checkbox" name="regulatoryApproved" defaultChecked={campaign.regulatoryApproved} /> Regulatory checks approved</label>
              <Button type="submit" className="md:col-span-2 w-fit">Save collective changes</Button>
            </form>
          )}
        </div>
      ))}

      <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b text-left"><th className="p-3">Collective reservation</th><th className="p-3">Qty</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {reservations.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No collective reservations yet.</td></tr>}
            {reservations.map((reservation) => (
              <>
              <tr key={reservation.id} className="border-b align-top">
                <td className="p-3">{reservation.id}</td>
                <td className="p-3">{reservation.quantity}</td>
                <td className="p-3">{reservation.verified ? "verified" : reservation.status}</td>
                <td className="p-3 space-x-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingReservationId(editingReservationId === reservation.id ? "" : reservation.id)}>{editingReservationId === reservation.id ? "Close edit" : "Edit"}</Button>
                  <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateReservation(reservation.id, { verified: true, status: "verified" }), "Collective reservation verified.")}>Verify</Button>
                </td>
              </tr>
              {editingReservationId === reservation.id && (
                <tr key={`${reservation.id}-edit`} className="border-b">
                  <td className="p-3" colSpan={4}>
                    <form
                      className="grid md:grid-cols-3 gap-3"
                      onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        run(farmClubApi.adminUpdateReservation(reservation.id, {
                          quantity: data.get("quantity"),
                          status: data.get("status"),
                          verified: data.get("verified") === "on",
                        }), "Collective reservation updated.").then((saved) => {
                          if (saved) setEditingReservationId("");
                        });
                      }}
                    >
                      <div><Label>Quantity</Label><Input name="quantity" type="number" min={1} defaultValue={reservation.quantity} required /></div>
                      <div>
                        <Label>Status</Label>
                        <select name="status" defaultValue={reservation.status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                          <option value="submitted">Submitted</option>
                          <option value="verified">Verified</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                      <label className="text-sm flex items-center gap-2"><input type="checkbox" name="verified" defaultChecked={Boolean(reservation.verified)} /> Verified</label>
                      <Button type="submit" className="md:col-span-3 w-fit">Save reservation changes</Button>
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
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b text-left"><th className="p-3">Advance</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {transactions.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No purchasing advances yet.</td></tr>}
            {transactions.map((tx) => (
              <>
              <tr key={tx.id} className="border-b align-top">
                <td className="p-3">{tx.public_ref || tx.id}<div className="text-muted-foreground">{tx.kind} · {tx.reference}</div></td>
                <td className="p-3">{formatPkr(tx.amount_pkr)}</td>
                <td className="p-3">{tx.status}</td>
                <td className="p-3 space-x-2">
                  {tx.status === "pending" && (
                    <Button size="sm" variant="outline" onClick={() => setEditingAdvanceId(editingAdvanceId === tx.id ? "" : tx.id)}>{editingAdvanceId === tx.id ? "Close edit" : "Edit"}</Button>
                  )}
                  {tx.kind === "advance_received" && tx.status === "pending" && (
                    <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateAdvance(tx.id, { verify: true }), "Advance verified. Balance updated as a purchasing liability.")}>Verify advance</Button>
                  )}
                  {tx.kind === "advance_received" && tx.status === "verified" && (
                    <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateAdvance(tx.id, { approveCredit: true }), "Promotional purchasing credit approved.")}>Approve credit</Button>
                  )}
                </td>
              </tr>
              {editingAdvanceId === tx.id && (
                <tr key={`${tx.id}-edit`} className="border-b">
                  <td className="p-3" colSpan={4}>
                    <form
                      className="grid md:grid-cols-3 gap-3"
                      onSubmit={(event: FormEvent<HTMLFormElement>) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        run(farmClubApi.adminUpdateAdvance(tx.id, {
                          amountPkr: data.get("amountPkr"),
                          reference: data.get("reference"),
                          notes: data.get("notes"),
                        }), "Pending advance updated.").then((saved) => {
                          if (saved) setEditingAdvanceId("");
                        });
                      }}
                    >
                      <div><Label>Amount PKR</Label><Input name="amountPkr" type="number" min={1} defaultValue={tx.amount_pkr} required /></div>
                      <div><Label>Reference</Label><Input name="reference" defaultValue={tx.reference || ""} /></div>
                      <div><Label>Notes</Label><Input name="notes" defaultValue={tx.notes || ""} /></div>
                      <Button type="submit" className="md:col-span-3 w-fit">Save advance changes</Button>
                    </form>
                  </td>
                </tr>
              )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminUpdateSettings({ bankInstructions: data.get("bankInstructions") }), "Bank instructions updated.");
        }}
      >
        <h3 className="font-display text-xl">Bank transfer instructions</h3>
        <Textarea name="bankInstructions" defaultValue={bank} rows={4} />
        <Button type="submit" size="sm">Save instructions</Button>
      </form>
    </div>
  );
};

export default CommercialAdmin;
