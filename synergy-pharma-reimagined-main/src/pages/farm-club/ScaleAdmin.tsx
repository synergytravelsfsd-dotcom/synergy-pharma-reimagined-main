import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { farmClubApi } from "@/lib/farmClub/api";
import { formatPkr } from "@/lib/farmClub/money";
import { STAFF_ROLES } from "@/lib/farmClub/reporting";
import type { FarmProduct, Farmer, ManagementReport } from "@/lib/farmClub/types";

type Territory = { id: string; name: string; active?: number; registeredFarms: number; officers: Array<{ id: string; name: string; mobile?: string | null; territory_id?: string; active?: number }>; districts: Array<{ district: string }> };
type Ambassador = { id: string; code: string; status: string; membership_number: string; farm_name: string };
type Referral = { id: string; status: string; code: string; membership_number: string; farm_name: string };
type Ticket = { id: string; subject: string; body: string; status: string; kind: string; membership_number: string; farm_name: string };
type Staff = { id: string; username: string; role: string; active?: number };

const ScaleAdmin = () => {
  const [report, setReport] = useState<ManagementReport | null>(null);
  const [period, setPeriod] = useState("month");
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [ambassadors, setAmbassadors] = useState<Ambassador[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [analytics, setAnalytics] = useState<Record<string, unknown> | null>(null);
  const [providers, setProviders] = useState<{ notes?: { payments?: string; messaging?: string }; ga4MeasurementId?: string; searchConsoleToken?: string } | null>(null);
  const [directory, setDirectory] = useState<Array<{ membership_number: string; farm_name: string; city: string; district: string }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [city, setCity] = useState("");
  const [products, setProducts] = useState<FarmProduct[]>([]);
  const [editingTerritoryId, setEditingTerritoryId] = useState("");
  const [editingOfficerId, setEditingOfficerId] = useState("");
  const [editingTicketId, setEditingTicketId] = useState("");
  const [editingStaffId, setEditingStaffId] = useState("");

  const load = async (nextPeriod = period) => {
    const [reportResult, regionResult, ambassadorResult, referralResult, ticketResult, staffResult, farmerResult, analyticsResult, providerResult, productResult] = await Promise.all([
      farmClubApi.adminReports(nextPeriod),
      farmClubApi.adminRegions(),
      farmClubApi.adminAmbassadors(),
      farmClubApi.adminReferrals(),
      farmClubApi.adminTickets(),
      farmClubApi.adminStaff(),
      farmClubApi.adminFarmers(),
      farmClubApi.adminAnalytics(),
      farmClubApi.adminProviders(),
      farmClubApi.adminProducts(),
    ]);
    if (reportResult.ok) setReport(reportResult.data as ManagementReport);
    if (regionResult.ok) setTerritories(regionResult.data.territories as Territory[]);
    if (ambassadorResult.ok) setAmbassadors(ambassadorResult.data.ambassadors as Ambassador[]);
    if (referralResult.ok) setReferrals(referralResult.data.referrals as Referral[]);
    if (ticketResult.ok) setTickets(ticketResult.data.tickets as Ticket[]);
    if (staffResult.ok) setStaff(staffResult.data.staff as Staff[]);
    if (farmerResult.ok) setFarmers(farmerResult.data.farmers as Farmer[]);
    if (analyticsResult.ok) setAnalytics(analyticsResult.data as Record<string, unknown>);
    if (providerResult.ok) setProviders(providerResult.data as typeof providers);
    if (productResult.ok) setProducts(productResult.data.products as FarmProduct[]);
  };

  useEffect(() => {
    load();
    // Initial admin load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const exportReport = async () => {
    const result = await farmClubApi.adminReportsExport(period);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "farm-club-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl mb-2">National scaling</h2>
        <p className="text-sm text-muted-foreground">Regional assignment, ambassadors, marketing analytics and management reporting. Customer advances stay liabilities and are excluded from EBITDA.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-secondary font-medium">{notice}</p>}

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <h3 className="font-display text-xl">Management report</h3>
          <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={period} onChange={(e) => { setPeriod(e.target.value); load(e.target.value); }}>
            <option value="month">This month</option>
            <option value="quarter">This quarter</option>
            <option value="year">This year</option>
          </select>
          <Button size="sm" variant="outline" onClick={exportReport}>Export CSV</Button>
          <Button size="sm" variant="outline" onClick={async () => {
            const result = await farmClubApi.adminReportsExcel(period);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            const url = URL.createObjectURL(result.blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "farm-club-report.xls";
            link.click();
            URL.revokeObjectURL(url);
          }}>Export Excel</Button>
        </div>
        {report && (
          <div className="grid md:grid-cols-3 gap-3 text-sm">
            <p>Registered farms: {report.kpis.totalRegisteredFarms}</p>
            <p>Active purchasing farms: {report.kpis.activePurchasingFarms}</p>
            <p>Paid members: {report.kpis.paidMembers}</p>
            <p>Membership revenue: {formatPkr(Number(report.kpis.membershipRevenuePkr || 0))}</p>
            <p>Monthly recurring membership: {formatPkr(Number(report.kpis.monthlyRecurringMembershipPkr || 0))}</p>
            <p>Product sales: {formatPkr(Number(report.kpis.productSalesPkr || 0))}</p>
            <p>Cash received: {formatPkr(Number(report.kpis.cashReceivedPkr || 0))}</p>
            <p>Earned revenue: {formatPkr(Number(report.kpis.earnedRevenuePkr || 0))}</p>
            <p>Advance liabilities: {formatPkr(Number(report.kpis.customerAdvanceLiabilitiesPkr || 0))}</p>
            <p>Promotional credit liabilities: {formatPkr(Number(report.kpis.promotionalCreditLiabilitiesPkr || 0))}</p>
            <p>Refund liabilities: {formatPkr(Number(report.kpis.refundLiabilitiesPkr || 0))}</p>
            <p>Repeat purchase rate: {report.kpis.repeatPurchaseRate}%</p>
            <p>Average order value: {formatPkr(Number(report.kpis.averageOrderValuePkr || 0))}</p>
            <p>Campaign conversion: {report.kpis.campaignConversionRate}%</p>
            <p>Gross profit: {report.kpis.grossProfitPkr == null ? "Unavailable until unit costs are entered" : formatPkr(Number(report.kpis.grossProfitPkr))}</p>
            <p>Operating expenses: {formatPkr(Number(report.kpis.operatingExpensesPkr || 0))}</p>
            <p>EBITDA: {report.kpis.ebitdaPkr == null ? "Unavailable until gross profit can be calculated" : formatPkr(Number(report.kpis.ebitdaPkr))}</p>
            <p>Customer acquisition cost: {report.kpis.customerAcquisitionCostPkr == null ? "Not recorded" : formatPkr(Number(report.kpis.customerAcquisitionCostPkr))}</p>
          </div>
        )}
        {report && <p className="text-xs text-muted-foreground">{report.notes.ebitda} {report.notes.advances}</p>}
        {report?.regions.map((region) => (
          <p key={region.id} className="text-sm">{region.name}: {region.registeredFarms} farms · {region.paidMembers} paid · sales {formatPkr(region.salesRevenuePkr)}</p>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <form
          className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run(farmClubApi.adminCreateRegion({ name: data.get("name") }), "Territory added.");
            event.currentTarget.reset();
          }}
        >
          <h3 className="font-semibold">Add territory</h3>
          <Label>Territory name</Label>
          <Input name="name" required />
          <Button type="submit" size="sm">Save territory</Button>
        </form>
        <form
          className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run(farmClubApi.adminCreateOfficer({ name: data.get("name"), mobile: data.get("mobile"), territoryId: data.get("territoryId") }), "Sales officer added.");
            event.currentTarget.reset();
          }}
        >
          <h3 className="font-semibold">Sales officer</h3>
          <Label>Name</Label>
          <Input name="name" required />
          <Label>Mobile</Label>
          <Input name="mobile" />
          <Label>Territory</Label>
          <select name="territoryId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
            {territories.map((territory) => <option key={territory.id} value={territory.id}>{territory.name}</option>)}
          </select>
          <Button type="submit" size="sm">Save officer</Button>
        </form>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-2">
        <h3 className="font-display text-xl">Regional coverage</h3>
        {territories.map((territory) => (
          <div key={territory.id} className="space-y-2 border-b border-border/70 pb-3">
            <div className="flex flex-wrap gap-2 items-center text-sm">
              <span>{territory.name}: {territory.registeredFarms} farms · {territory.officers.length} officers · {territory.districts.length} districts{territory.active === 0 ? " · inactive" : ""}</span>
              <Button size="sm" variant="outline" onClick={() => setEditingTerritoryId(editingTerritoryId === territory.id ? "" : territory.id)}>{editingTerritoryId === territory.id ? "Close edit" : "Edit"}</Button>
            </div>
            {editingTerritoryId === territory.id && (
              <form
                className="grid md:grid-cols-2 gap-2"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(farmClubApi.adminUpdateRegion(territory.id, { name: data.get("name"), active: data.get("active") === "on" }), "Territory updated.").then(() => setEditingTerritoryId(""));
                }}
              >
                <Input name="name" defaultValue={territory.name} required />
                <label className="text-sm flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={territory.active !== 0} /> Active</label>
                <Button type="submit" size="sm" className="w-fit">Save territory</Button>
              </form>
            )}
            {territory.officers.map((officer) => (
              <div key={officer.id} className="pl-3 space-y-2">
                <div className="flex flex-wrap gap-2 items-center text-sm">
                  <span>{officer.name}{officer.mobile ? ` · ${officer.mobile}` : ""}{officer.active === 0 ? " · inactive" : ""}</span>
                  <Button size="sm" variant="outline" onClick={() => setEditingOfficerId(editingOfficerId === officer.id ? "" : officer.id)}>{editingOfficerId === officer.id ? "Close edit" : "Edit officer"}</Button>
                </div>
                {editingOfficerId === officer.id && (
                  <form
                    className="grid md:grid-cols-2 gap-2"
                    onSubmit={(event: FormEvent<HTMLFormElement>) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      run(farmClubApi.adminUpdateOfficer(officer.id, {
                        name: data.get("name"),
                        mobile: data.get("mobile"),
                        territoryId: data.get("territoryId"),
                        active: data.get("active") === "on",
                      }), "Sales officer updated.").then(() => setEditingOfficerId(""));
                    }}
                  >
                    <Input name="name" defaultValue={officer.name} required />
                    <Input name="mobile" defaultValue={officer.mobile || ""} />
                    <select name="territoryId" defaultValue={officer.territory_id || territory.id} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                      {territories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                    <label className="text-sm flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={officer.active !== 0} /> Active</label>
                    <Button type="submit" size="sm" className="w-fit">Save officer</Button>
                  </form>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      <form
        className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminAssignFarmer({ farmerId: data.get("farmerId"), territoryId: data.get("territoryId"), salesOfficerId: data.get("salesOfficerId") }), "Farm assignment saved.");
        }}
      >
        <h3 className="font-semibold">Assign farm to territory and sales officer</h3>
        <select name="farmerId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
          {farmers.map((farmer) => <option key={farmer.id} value={farmer.id}>{farmer.membership_number} · {farmer.farm_name}</option>)}
        </select>
        <select name="territoryId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
          {territories.map((territory) => <option key={territory.id} value={territory.id}>{territory.name}</option>)}
        </select>
        <select name="salesOfficerId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">No sales officer</option>
          {territories.flatMap((territory) => territory.officers.map((officer) => <option key={officer.id} value={officer.id}>{officer.name} · {territory.name}</option>))}
        </select>
        <Button type="submit" size="sm">Save assignment</Button>
      </form>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
        <h3 className="font-display text-xl">City farm directory</h3>
        <p className="text-sm text-muted-foreground">This directory is visible to staff only. It is not published on the public website.</p>
        <div className="flex gap-2">
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Filter by city" />
          <Button type="button" variant="outline" onClick={async () => {
            const result = await farmClubApi.adminDirectory(city ? `?city=${encodeURIComponent(city)}` : "");
            if (result.ok) setDirectory(result.data.farms as typeof directory);
          }}>Search directory</Button>
        </div>
        {directory.map((farm) => <p key={farm.membership_number} className="text-sm">{farm.membership_number} · {farm.farm_name} · {farm.city}, {farm.district}</p>)}
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-2">
        <h3 className="font-display text-xl">Farm ambassadors</h3>
        {!ambassadors.length && <p className="text-sm text-muted-foreground">No ambassador applications yet.</p>}
        {ambassadors.map((ambassador) => (
          <div key={ambassador.id} className="flex flex-wrap gap-2 items-center text-sm">
            <span>{ambassador.membership_number} · {ambassador.farm_name} · {ambassador.code} · {ambassador.status}</span>
            <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateAmbassador(ambassador.id, { status: "active" }), "Ambassador activated.")}>Activate</Button>
            <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateAmbassador(ambassador.id, { status: "suspended" }), "Ambassador suspended.")}>Suspend</Button>
          </div>
        ))}
        {!referrals.length && <p className="text-sm text-muted-foreground">No referral records yet.</p>}
        {referrals.map((referral) => (
          <div key={referral.id} className="flex flex-wrap gap-2 items-center text-sm">
            <span>{referral.code} referred {referral.membership_number} · {referral.status}</span>
            <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateReferral(referral.id, { status: "verified" }), "Referral verified.")}>Verify referral</Button>
            <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateReferral(referral.id, { status: "pending" }), "Referral set back to pending.")}>Mark pending</Button>
            <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateReferral(referral.id, { status: "rejected" }), "Referral rejected.")}>Reject</Button>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-2">
        <h3 className="font-display text-xl">Marketing analytics</h3>
        {analytics && (
          <div className="grid md:grid-cols-3 gap-2 text-sm">
            <p>Page views: {String(analytics.visitors ?? 0)}</p>
            <p>WhatsApp clicks: {String(analytics.whatsappClicks ?? 0)}</p>
            <p>Registrations: {String(analytics.registrations ?? 0)}</p>
            <p>Paid memberships: {String(analytics.membershipConversions ?? 0)}</p>
            <p>Pre-book submissions: {String(analytics.prebookSubmissions ?? 0)}</p>
            <p>Confirmed reservations: {String(analytics.confirmedReservations ?? 0)}</p>
            <p>Campaign revenue: {formatPkr(Number(analytics.campaignRevenuePkr || 0))}</p>
          </div>
        )}
      </div>

      <form
        className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminUpdateProviders({ ga4MeasurementId: data.get("ga4"), searchConsoleToken: data.get("gsc") }), "Analytics settings saved. Online payments and WhatsApp Business API stay disconnected until approved credentials exist.");
        }}
      >
        <h3 className="font-semibold">Approved integrations</h3>
        <p className="text-sm text-muted-foreground">{providers?.notes?.payments}</p>
        <p className="text-sm text-muted-foreground">{providers?.notes?.messaging}</p>
        <Label>GA4 measurement ID</Label>
        <Input name="ga4" defaultValue={providers?.ga4MeasurementId || ""} placeholder="Leave blank until Synergy authorises GA4" />
        <Label>Search Console verification token</Label>
        <Input name="gsc" defaultValue={providers?.searchConsoleToken || ""} />
        <Button type="submit" size="sm">Save analytics settings</Button>
      </form>

      <form
        className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateExpense({ period: data.get("period"), amountPkr: Number(data.get("amount")), notes: data.get("notes") }), "Operating expense recorded.");
          event.currentTarget.reset();
        }}
      >
        <h3 className="font-semibold">Operating expense</h3>
        <Label>Month (YYYY-MM)</Label>
        <Input name="period" placeholder="2027-01" required />
        <Label>Amount PKR</Label>
        <Input name="amount" type="number" min={1} required />
        <Label>Notes</Label>
        <Input name="notes" />
        <Button type="submit" size="sm">Record expense</Button>
      </form>

      <form
        className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateMarketingSpend({ period: data.get("period"), amountPkr: Number(data.get("amount")), notes: data.get("notes") }), "Marketing spend recorded.");
          event.currentTarget.reset();
        }}
      >
        <h3 className="font-semibold">Marketing spend</h3>
        <p className="text-xs text-muted-foreground">Customer acquisition cost stays blank until spend is recorded. No figure is invented.</p>
        <Label>Month (YYYY-MM)</Label>
        <Input name="period" placeholder="2027-01" required />
        <Label>Amount PKR</Label>
        <Input name="amount" type="number" min={1} required />
        <Label>Notes</Label>
        <Input name="notes" />
        <Button type="submit" size="sm">Record marketing spend</Button>
      </form>

      <form
        className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminSetCost({ productId: data.get("productId"), unitCostPkr: Number(data.get("unitCostPkr")) }), "Unit cost saved.");
        }}
      >
        <h3 className="font-semibold">Product unit cost</h3>
        <p className="text-xs text-muted-foreground">Gross profit and EBITDA stay unavailable until every confirmed product in the period has a unit cost.</p>
        <select name="productId" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
          {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select>
        <Input name="unitCostPkr" type="number" min={0} placeholder="Unit cost PKR" required />
        <Button type="submit" size="sm">Save unit cost</Button>
      </form>

      {report?.targets.map((target) => (
        <form
          key={target.year}
          className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run(farmClubApi.adminUpdateTargets({
              year: target.year,
              registeredFarms: Number(data.get("registeredFarms")),
              paidMembers: Number(data.get("paidMembers")),
              activePurchasingFarms: Number(data.get("activePurchasingFarms")),
              annualProductSalesPkr: Number(data.get("annualProductSalesPkr")),
            }), "Planning targets updated.");
          }}
        >
          <h3 className="font-semibold">{target.year} planning targets</h3>
          <p className="text-xs text-muted-foreground">These are planning targets, not guaranteed outcomes.</p>
          <Input name="registeredFarms" type="number" defaultValue={target.registered_farms} />
          <Input name="paidMembers" type="number" defaultValue={target.paid_members} />
          <Input name="activePurchasingFarms" type="number" defaultValue={target.active_purchasing_farms} />
          <Input name="annualProductSalesPkr" type="number" defaultValue={target.annual_product_sales_pkr} />
          <Button type="submit" size="sm">Save targets</Button>
        </form>
      ))}

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-2">
        <h3 className="font-display text-xl">Support tickets</h3>
        {!tickets.length && <p className="text-sm text-muted-foreground">No support tickets yet.</p>}
        {tickets.map((ticket) => (
          <div key={ticket.id} className="space-y-2 border-b border-border/70 pb-3">
            <div className="flex flex-wrap gap-2 items-center text-sm">
              <span>{ticket.membership_number} · {ticket.kind} · {ticket.subject} · {ticket.status}</span>
              <Button size="sm" variant="outline" onClick={() => setEditingTicketId(editingTicketId === ticket.id ? "" : ticket.id)}>{editingTicketId === ticket.id ? "Close edit" : "Edit"}</Button>
              <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateTicket(ticket.id, { status: "in_progress" }), "Ticket marked in progress.")}>In progress</Button>
              <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateTicket(ticket.id, { status: "closed" }), "Ticket closed.")}>Close</Button>
            </div>
            {editingTicketId === ticket.id && (
              <form
                className="space-y-2"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(farmClubApi.adminUpdateTicket(ticket.id, {
                    kind: data.get("kind"),
                    subject: data.get("subject"),
                    body: data.get("body"),
                    status: data.get("status"),
                  }), "Ticket updated.").then(() => setEditingTicketId(""));
                }}
              >
                <select name="kind" defaultValue={ticket.kind} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="technical">Technical</option>
                  <option value="commercial">Commercial</option>
                  <option value="order">Order</option>
                  <option value="account">Account</option>
                </select>
                <Input name="subject" defaultValue={ticket.subject} required />
                <Textarea name="body" defaultValue={ticket.body} required />
                <select name="status" defaultValue={ticket.status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="closed">Closed</option>
                </select>
                <Button type="submit" size="sm">Save ticket</Button>
              </form>
            )}
          </div>
        ))}
      </div>

      <form
        className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateStaff({ username: data.get("username"), password: data.get("password"), role: data.get("role") }), "Staff account created.");
          event.currentTarget.reset();
        }}
      >
        <h3 className="font-semibold">Staff account</h3>
        <Input name="username" placeholder="Username" required />
        <Input name="password" type="password" placeholder="Password" minLength={8} required />
        <select name="role" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          {STAFF_ROLES.map((role) => <option key={role} value={role}>{role.replace(/_/g, " ")}</option>)}
        </select>
        <Button type="submit" size="sm">Create staff user</Button>
        {staff.map((user) => (
          <div key={user.id} className="space-y-2">
            <div className="flex flex-wrap gap-2 items-center text-sm">
              <span>{user.username} · {user.role}{user.active === 0 ? " · inactive" : ""}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditingStaffId(editingStaffId === user.id ? "" : user.id)}>{editingStaffId === user.id ? "Close edit" : "Edit"}</Button>
            </div>
            {editingStaffId === user.id && (
              <div className="grid md:grid-cols-2 gap-2">
                <Input id={`staff-username-${user.id}`} defaultValue={user.username} />
                <select id={`staff-role-${user.id}`} defaultValue={user.role} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  {STAFF_ROLES.map((role) => <option key={role} value={role}>{role.replace(/_/g, " ")}</option>)}
                </select>
                <Input id={`staff-password-${user.id}`} type="password" placeholder="New password, leave blank to keep" />
                <label className="text-sm flex items-center gap-2"><input id={`staff-active-${user.id}`} type="checkbox" defaultChecked={user.active !== 0} /> Active</label>
                <Button
                  type="button"
                  size="sm"
                  className="w-fit"
                  onClick={() => {
                    const username = (document.getElementById(`staff-username-${user.id}`) as HTMLInputElement | null)?.value;
                    const role = (document.getElementById(`staff-role-${user.id}`) as HTMLSelectElement | null)?.value;
                    const password = (document.getElementById(`staff-password-${user.id}`) as HTMLInputElement | null)?.value;
                    const active = (document.getElementById(`staff-active-${user.id}`) as HTMLInputElement | null)?.checked;
                    run(farmClubApi.adminUpdateStaff(user.id, { username, role, password, active }), "Staff account updated.").then(() => setEditingStaffId(""));
                  }}
                >
                  Save staff changes
                </Button>
              </div>
            )}
          </div>
        ))}
      </form>
    </div>
  );
};

export default ScaleAdmin;
