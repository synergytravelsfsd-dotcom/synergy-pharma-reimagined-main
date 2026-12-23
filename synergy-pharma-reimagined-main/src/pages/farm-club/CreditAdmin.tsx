import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { farmClubApi } from "@/lib/farmClub/api";
import { CREDIT_COLLECTIONS_POLICY } from "@/lib/farmClub/credit";
import { formatPkr } from "@/lib/farmClub/money";

type CreditAccount = {
  farmerId: string;
  farmName?: string;
  membershipNumber?: string;
  verificationStatus?: string;
  category: string;
  status: string;
  creditLimitPkr: number;
  availableCreditPkr: number;
  outstandingPkr: number;
  paymentDays: number | null;
  creditStartBasis: string | null;
  notes?: string | null;
};

type CreditInvoice = {
  id: string;
  invoiceNumber: string;
  farmName?: string;
  productName: string;
  amountPkr: number;
  paidPkr: number;
  outstandingPkr: number;
  dueOn: string;
  status: string;
  farmerId: string;
};

type CreditAdminData = {
  dashboard: Record<string, unknown>;
  settings: {
    defaultPoultryDays: number;
    defaultImportDays: number;
    localFacilityPkr: string;
    localFacilityKind: string;
    monthlyRepaymentPkr: string;
    workingCapitalReservePkr: string;
    safeExposureCeilingPkr: string;
    poultryStartBasis: string;
    importStartBasis: string;
    importPrearrivalCharges: string;
    facilityFiguresConfirmed: boolean;
  };
  accounts: CreditAccount[];
  invoices: CreditInvoice[];
  events: Array<{ id: string; farm_name: string; kind: string; status: string; details: string; invoice_id?: string | null }>;
  suppliers: Array<{ id: string; name: string; openingBalancePkr: number; outstandingPkr: number; monthlyRepaymentPkr: number | null; nextPaymentOn: string | null }>;
  booksParties: Array<{ id: string; asOf: string; partyName: string; phone: string | null; receivablePkr: number; payablePkr: number; collectedPkr: number; transferredPkr?: number; paidPkr: number; receivableOutstandingPkr: number; payableOutstandingPkr: number; source: string; notes: string | null }>;
  shipments: Array<{ id: string; supplierName: string; productDetails: string; blDate: string; dueOn: string; creditDays: number; currency?: string; invoiceValue?: number; paidValue?: number; landedCostPkr: number | null; paidPkr: number; remainingLiabilityPkr: number | null; salesPkr: number; collectedPkr: number; collectionGapPkr: number | null; daysToSupplierDue: number; status: string }>;
  pilotGuidance: Array<{ category: string; limit: string; terms: string }>;
  canApproveCredit: boolean;
};

const money = (value: unknown) => (typeof value === "number" ? formatPkr(value) : "—");

const CreditAdmin = () => {
  const [data, setData] = useState<CreditAdminData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [booksQuery, setBooksQuery] = useState("");

  const load = async () => {
    const result = await farmClubApi.adminCredit();
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setData(result.data as CreditAdminData);
  };

  useEffect(() => {
    load();
  }, []);

  const download = async (type: string) => {
    const result = await farmClubApi.adminCreditExport(type);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `farm-club-${type}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <p className="text-muted-foreground">Loading credit and cash-flow records...</p>;
  if (!data) return error ? <p className="text-destructive">{error}</p> : null;

  const dashboard = data.dashboard;
  const risks = Array.isArray(dashboard.cashFlowRisks) ? dashboard.cashFlowRisks as Array<{ shipmentId: string; message: string; dueOn: string }> : [];
  const capPkr = 1_000_000;
  const overCap = data.accounts
    .filter((account) => account.outstandingPkr > capPkr)
    .sort((a, b) => b.outstandingPkr - a.outstandingPkr);
  const recoverToCap = overCap.reduce((sum, account) => sum + (account.outstandingPkr - capPkr), 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl">Credit, receivables and supplier obligations</h2>
        <p className="text-sm text-muted-foreground mt-2">
          Membership does not approve credit. Supplier credit is a liability. Customer advances are not earned revenue. Figures below come only from recorded invoices, collections, supplier ledgers and shipments.
        </p>
      </div>
      {error && <p className="text-destructive">{error}</p>}
      {notice && <p className="text-secondary font-medium">{notice}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          ["Farmer receivables", dashboard.totalFarmerReceivablesPkr],
          ["Opening Vyapar receivables", dashboard.openingVyaparReceivablesPkr],
          ["Current receivables", dashboard.currentReceivablesPkr],
          ["Overdue receivables", dashboard.overdueReceivablesPkr],
          ["Due in 30 days", dashboard.collectionsDue30Pkr],
          ["Local supplier balance", dashboard.localSupplierBalancePkr],
          ["Other party payables", dashboard.otherPartyPayablesPkr],
          ["Import liabilities", dashboard.importLiabilitiesPkr],
          ["Customer advances", dashboard.customerAdvancesPkr],
          ["Net working-capital exposure", dashboard.netWorkingCapitalExposurePkr],
        ].map(([label, value]) => (
          <div key={String(label)} className="bg-card border border-border rounded-xl p-4 shadow-card">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{String(label)}</p>
            <p className="font-display text-2xl mt-1">{money(value)}</p>
          </div>
        ))}
      </div>

      <div className="bg-muted rounded-xl p-4 text-sm text-muted-foreground">
        {String(dashboard.illustrativeImportBuffer || "")}
      </div>

      {risks.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-2">
          <h3 className="font-display text-xl">Cash-flow risk indicators</h3>
          {risks.map((risk) => (
            <p key={risk.shipmentId} className="text-sm">{risk.dueOn}: {risk.message}</p>
          ))}
        </div>
      )}

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={async (event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await farmClubApi.adminCreditSettings({
            defaultPoultryDays: Number(form.get("defaultPoultryDays") || 60),
            defaultImportDays: Number(form.get("defaultImportDays") || 120),
            localFacilityPkr: String(form.get("localFacilityPkr") || ""),
            monthlyRepaymentPkr: String(form.get("monthlyRepaymentPkr") || ""),
            workingCapitalReservePkr: String(form.get("workingCapitalReservePkr") || ""),
            safeExposureCeilingPkr: String(form.get("safeExposureCeilingPkr") || ""),
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setNotice("Credit settings saved. The Rs 13 million figure is the original local-manufacturer facility, not the current outstanding balance.");
          await load();
        }}
      >
        <h3 className="font-display text-xl md:col-span-2">Configurable facility settings</h3>
        <p className="text-sm text-muted-foreground md:col-span-2">
          Confirmed terms: Rs 13 million is the original facility from the two local manufacturers, not the current outstanding balance. Poultry credit of 60 days starts on product delivery. Import credit of 120 days starts on the Bill of Lading date, with no advance or pre-arrival charges. Current outstanding balances must still be entered on the supplier ledgers.
        </p>
        <div>
          <Label htmlFor="defaultPoultryDays">Default poultry credit days</Label>
          <Input id="defaultPoultryDays" name="defaultPoultryDays" defaultValue={data.settings.defaultPoultryDays} />
        </div>
        <div>
          <Label htmlFor="defaultImportDays">Default import credit days from BL</Label>
          <Input id="defaultImportDays" name="defaultImportDays" defaultValue={data.settings.defaultImportDays} />
        </div>
        <div>
          <Label htmlFor="localFacilityPkr">Original local-manufacturer facility (PKR)</Label>
          <Input id="localFacilityPkr" name="localFacilityPkr" defaultValue={data.settings.localFacilityPkr} />
        </div>
        <div>
          <Label htmlFor="monthlyRepaymentPkr">Combined monthly repayment (PKR)</Label>
          <Input id="monthlyRepaymentPkr" name="monthlyRepaymentPkr" defaultValue={data.settings.monthlyRepaymentPkr} placeholder="Enter the confirmed monthly amount" />
        </div>
        <div>
          <Label htmlFor="workingCapitalReservePkr">Working-capital reserve (PKR)</Label>
          <Input id="workingCapitalReservePkr" name="workingCapitalReservePkr" defaultValue={data.settings.workingCapitalReservePkr} />
        </div>
        <div>
          <Label htmlFor="safeExposureCeilingPkr">Safe farmer-credit ceiling (PKR)</Label>
          <Input id="safeExposureCeilingPkr" name="safeExposureCeilingPkr" defaultValue={data.settings.safeExposureCeilingPkr} />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" size="sm">Save credit settings</Button>
        </div>
      </form>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card">
        <h3 className="font-display text-xl mb-3">Credit and collections policy</h3>
        <p className="text-sm text-muted-foreground mb-3">
          Internal operating draft from the confirmed terms and the books through 23 December 2026. Public credit wording stays a legal draft until counsel approves it.
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
          {CREDIT_COLLECTIONS_POLICY.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-4">
        <h3 className="font-display text-xl">Rs 1 million collection list</h3>
        <p className="text-sm text-muted-foreground">
          Accounts above Rs 1,000,000 are reviewed every week. Collect the excess first. Record a collection only when cash is received. The remaining Rs 1,000,000 stays payable. New unsecured supply stays blocked while the balance is over the written limit or no collection has been recorded.
        </p>
        {overCap.length === 0 ? (
          <p className="text-sm text-muted-foreground">No account is currently above Rs 1,000,000.</p>
        ) : (
          <>
            <p className="text-sm font-medium">Collect {formatPkr(recoverToCap)} from {overCap.length} accounts to reach the cap.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="p-2">Farm</th>
                    <th className="p-2">Outstanding</th>
                    <th className="p-2">Written limit</th>
                    <th className="p-2">Collect to cap</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {overCap.map((account) => (
                    <tr key={account.farmerId} className="border-b border-border/70">
                      <td className="p-2">
                        <p className="font-medium">{account.farmName}</p>
                        <p className="text-xs text-muted-foreground">{account.membershipNumber}</p>
                      </td>
                      <td className="p-2">{formatPkr(account.outstandingPkr)}</td>
                      <td className="p-2">{formatPkr(account.creditLimitPkr)}</td>
                      <td className="p-2">{formatPkr(account.outstandingPkr - capPkr)}</td>
                      <td className="p-2">{account.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card">
        <h3 className="font-display text-xl mb-3">Pilot credit guidance</h3>
        <p className="text-sm text-muted-foreground mb-3">These starting ranges are for pilot testing. They are not automatic entitlements.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left border-b border-border">
                <th className="p-2">Category</th>
                <th className="p-2">Indicative limit</th>
                <th className="p-2">Payment arrangement</th>
              </tr>
            </thead>
            <tbody>
              {data.pilotGuidance.map((row) => (
                <tr key={row.category} className="border-b border-border/70">
                  <td className="p-2">{row.category}</td>
                  <td className="p-2">{row.limit}</td>
                  <td className="p-2">{row.terms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-4">
        <h3 className="font-display text-xl">Opening Vyapar party books</h3>
        <p className="text-sm text-muted-foreground">
          These opening balances come from the party report. Record a collection or payment only when cash actually moves. A transfer moves a remaining receivable onto a Farm Club invoice and is not cash. A balance drop without a receipt stays outstanding.
        </p>
        <Input value={booksQuery} onChange={(event) => setBooksQuery(event.target.value)} placeholder="Search party books" />
        <form
          className="grid md:grid-cols-2 gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await farmClubApi.adminCreditBooksParty({
              partyName: String(form.get("partyName") || ""),
              phone: String(form.get("phone") || ""),
              asOf: String(form.get("asOf") || ""),
              receivablePkr: Number(form.get("receivablePkr") || 0),
              payablePkr: Number(form.get("payablePkr") || 0),
              source: String(form.get("source") || "Vyapar party report"),
              notes: String(form.get("notes") || ""),
            });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setNotice("Opening party balance recorded. Credit is still not approved from this entry.");
            event.currentTarget.reset();
            await load();
          }}
        >
          <Input name="partyName" placeholder="Party name" required />
          <Input name="phone" placeholder="Phone, if printed" />
          <Input name="asOf" type="date" defaultValue="2026-12-23" />
          <Input name="receivablePkr" type="number" min="0" placeholder="Receivable PKR" />
          <Input name="payablePkr" type="number" min="0" placeholder="Payable PKR" />
          <Input name="source" defaultValue="Vyapar All Party Report 23-12-2026" />
          <Input name="notes" placeholder="Notes" />
          <Button type="submit" size="sm">Add opening balance</Button>
        </form>
        {(data.booksParties || []).length === 0 && <p className="text-sm text-muted-foreground">No opening party balances have been recorded.</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left border-b border-border">
                <th className="p-2">Party</th>
                <th className="p-2">Receivable</th>
                <th className="p-2">Payable</th>
                <th className="p-2">As of</th>
                <th className="p-2">Record cash</th>
              </tr>
            </thead>
            <tbody>
              {(data.booksParties || [])
                .filter((party) => party.partyName.toLowerCase().includes(booksQuery.trim().toLowerCase()))
                .map((party) => (
                  <tr key={party.id} className="border-b border-border/70 align-top">
                    <td className="p-2">
                      <p className="font-medium">{party.partyName}</p>
                      <p className="text-xs text-muted-foreground">{party.phone || "No phone on the report"} · {party.source}</p>
                    </td>
                    <td className="p-2">
                      <p>{formatPkr(party.receivableOutstandingPkr)}</p>
                      {(party.transferredPkr || 0) > 0 && <p className="text-xs text-muted-foreground">Transferred {formatPkr(party.transferredPkr || 0)}</p>}
                    </td>
                    <td className="p-2">{formatPkr(party.payableOutstandingPkr)}</td>
                    <td className="p-2">{party.asOf}</td>
                    <td className="p-2">
                      <form
                        className="flex flex-wrap gap-2"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const form = new FormData(event.currentTarget);
                          const result = await farmClubApi.adminCreditBooksEntry(party.id, {
                            kind: String(form.get("kind") || "collection"),
                            amountPkr: Number(form.get("amountPkr") || 0),
                            entryOn: String(form.get("entryOn") || ""),
                            reference: String(form.get("reference") || ""),
                          });
                          if (!result.ok) {
                            setError(result.error);
                            return;
                          }
                          setNotice(String(form.get("kind") || "") === "transfer" ? `Opening balance transferred for ${party.partyName}. This is not a cash collection.` : `Cash recorded against ${party.partyName}.`);
                          event.currentTarget.reset();
                          await load();
                        }}
                      >
                        <select name="kind" defaultValue={party.payableOutstandingPkr > 0 && party.receivableOutstandingPkr === 0 ? "payment" : "collection"} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                          <option value="collection">Collection</option>
                          <option value="payment">Payment</option>
                          <option value="transfer">Transfer to invoice</option>
                        </select>
                        <Input name="amountPkr" type="number" min="1" placeholder="PKR" className="w-28" />
                        <Input name="entryOn" type="date" className="w-40" />
                        <Input name="reference" placeholder="Reference" className="w-32" />
                        <Button type="submit" size="sm">Save</Button>
                      </form>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-4">
        <h3 className="font-display text-xl">Farm credit accounts</h3>
        {data.accounts.length === 0 && <p className="text-sm text-muted-foreground">No farms are registered yet.</p>}
        {data.accounts.map((account) => (
          <form
            key={account.farmerId}
            className="border border-border rounded-lg p-4 grid md:grid-cols-3 gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const result = await farmClubApi.adminCreditAccount(account.farmerId, {
                category: String(form.get("category") || account.category),
                status: String(form.get("status") || account.status),
                creditLimitPkr: Number(form.get("creditLimitPkr") || 0),
                paymentDays: Number(form.get("paymentDays") || data.settings.defaultPoultryDays),
                creditStartBasis: String(form.get("creditStartBasis") || "delivery_date"),
                notes: String(form.get("notes") || ""),
              });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setNotice(`Credit record updated for ${account.farmName}.`);
              await load();
            }}
          >
            <div className="md:col-span-3">
              <p className="font-semibold">{account.farmName}</p>
              <p className="text-xs text-muted-foreground">{account.membershipNumber} · verification {account.verificationStatus} · outstanding {formatPkr(account.outstandingPkr)} · available {formatPkr(account.availableCreditPkr)}</p>
            </div>
            <select name="category" defaultValue={account.category} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="registered_member">Registered Farm Member</option>
              <option value="verified_credit">Verified Credit Farm</option>
              <option value="preferred_partner">Preferred Farm Partner</option>
              <option value="strategic">Strategic Farm Account</option>
            </select>
            <select name="status" defaultValue={account.status} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="not_approved">Not approved</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
            <Input name="creditLimitPkr" defaultValue={account.creditLimitPkr || ""} placeholder="Approved limit PKR" />
            <Input name="paymentDays" defaultValue={account.paymentDays ?? data.settings.defaultPoultryDays} placeholder="Payment days" />
            <select name="creditStartBasis" defaultValue={account.creditStartBasis || "delivery_date"} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="delivery_date">Starts on delivery date</option>
              <option value="invoice_date">Starts on invoice date</option>
            </select>
            <Input name="notes" defaultValue={account.notes || ""} placeholder="Credit notes" />
            {data.canApproveCredit ? <Button type="submit" size="sm">Save credit decision</Button> : <p className="text-xs text-muted-foreground">This role can view credit records and cannot approve limits.</p>}
          </form>
        ))}
      </div>

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await farmClubApi.adminCreditInvoice({
            farmerId: String(form.get("farmerId") || ""),
            productName: String(form.get("productName") || ""),
            amountPkr: Number(form.get("amountPkr") || 0),
            deliveredOn: String(form.get("deliveredOn") || ""),
            issuedOn: String(form.get("issuedOn") || ""),
            shipmentId: String(form.get("shipmentId") || ""),
            startBasis: String(form.get("startBasis") || "delivery_date"),
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setNotice("Credit invoice issued with an explicit due date.");
          event.currentTarget.reset();
          await load();
        }}
      >
        <h3 className="font-display text-xl md:col-span-2">Issue a credit invoice</h3>
        <select name="farmerId" required className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Select approved farm</option>
          {data.accounts.filter((account) => account.status === "approved").map((account) => (
            <option key={account.farmerId} value={account.farmerId}>{account.farmName}</option>
          ))}
        </select>
        <Input name="productName" placeholder="Product or supply" required />
        <Input name="amountPkr" type="number" min="1" placeholder="Invoice amount PKR" required />
        <Input name="issuedOn" type="date" />
        <Input name="deliveredOn" type="date" required />
        <select name="startBasis" defaultValue="delivery_date" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option value="delivery_date">Poultry credit starts on delivery</option>
          <option value="invoice_date">Dairy or livestock invoice date, if agreed</option>
        </select>
        <select name="shipmentId" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">No linked import shipment</option>
          {data.shipments.map((shipment) => (
            <option key={shipment.id} value={shipment.id}>{shipment.supplierName} · BL {shipment.blDate}</option>
          ))}
        </select>
        <Button type="submit" size="sm">Issue invoice</Button>
      </form>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
        <div className="flex flex-wrap gap-2">
          <h3 className="font-display text-xl mr-auto">Receivables</h3>
          <Button type="button" size="sm" variant="outline" onClick={() => download("receivables")}>Export receivables</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => download("overdue")}>Export overdue</Button>
        </div>
        {data.invoices.length === 0 && <p className="text-sm text-muted-foreground">No credit invoices have been recorded.</p>}
        {data.invoices.map((invoice) => (
          <form
            key={invoice.id}
            className="border border-border rounded-lg p-4 grid md:grid-cols-4 gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const result = await farmClubApi.adminCreditPayment({
                invoiceId: invoice.id,
                amountPkr: Number(form.get("amountPkr") || 0),
                paidOn: String(form.get("paidOn") || ""),
                reference: String(form.get("reference") || ""),
              });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setNotice(`Collection recorded against ${invoice.invoiceNumber}.`);
              await load();
            }}
          >
            <div className="md:col-span-4 text-sm">
              <p className="font-semibold">{invoice.invoiceNumber} · {invoice.farmName}</p>
              <p>{invoice.productName} · {formatPkr(invoice.amountPkr)} · paid {formatPkr(invoice.paidPkr)} · outstanding {formatPkr(invoice.outstandingPkr)} · due {invoice.dueOn} · {invoice.status}</p>
            </div>
            <Input name="amountPkr" type="number" min="1" placeholder="Collection PKR" />
            <Input name="paidOn" type="date" />
            <Input name="reference" placeholder="Bank reference" />
            <Button type="submit" size="sm">Record collection</Button>
          </form>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3">
        <h3 className="font-display text-xl">Flock-loss and extension requests</h3>
        {data.events.length === 0 && <p className="text-sm text-muted-foreground">No flock-loss or extension requests have been submitted.</p>}
        {data.events.map((event) => (
          <form
            key={event.id}
            className="border border-border rounded-lg p-4 grid md:grid-cols-3 gap-3"
            onSubmit={async (submitEvent) => {
              submitEvent.preventDefault();
              const form = new FormData(submitEvent.currentTarget);
              const result = await farmClubApi.adminCreditEvent(event.id, {
                status: String(form.get("status") || event.status),
                newDueOn: String(form.get("newDueOn") || ""),
              });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setNotice("Decision recorded. The invoice stays payable unless a written restructuring changes the due date.");
              await load();
            }}
          >
            <div className="md:col-span-3 text-sm">
              <p className="font-semibold">{event.farm_name} · {event.kind.replace(/_/g, " ")}</p>
              <p>{event.details}</p>
              <p className="text-muted-foreground">Status: {event.status}</p>
            </div>
            <select name="status" defaultValue={event.status} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="submitted">Submitted</option>
              <option value="verified">Verified</option>
              <option value="approved">Approved</option>
              <option value="declined">Declined</option>
            </select>
            <Input name="newDueOn" type="date" />
            <Button type="submit" size="sm">Record decision</Button>
          </form>
        ))}
      </div>

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await farmClubApi.adminCreditSupplier({
            name: String(form.get("name") || ""),
            openingBalancePkr: Number(form.get("openingBalancePkr") || 0),
            monthlyRepaymentPkr: String(form.get("monthlyRepaymentPkr") || ""),
            nextPaymentOn: String(form.get("nextPaymentOn") || ""),
            notes: String(form.get("notes") || ""),
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setNotice("Local manufacturer ledger opened.");
          event.currentTarget.reset();
          await load();
        }}
      >
        <div className="md:col-span-2 flex flex-wrap gap-2">
          <h3 className="font-display text-xl mr-auto">Local manufacturer credit</h3>
          <Button type="button" size="sm" variant="outline" onClick={() => download("suppliers")}>Export supplier ledger</Button>
        </div>
        <Input name="name" placeholder="Manufacturer name" required />
        <Input name="openingBalancePkr" type="number" placeholder="Opening outstanding PKR" />
        <Input name="monthlyRepaymentPkr" type="number" placeholder="Monthly repayment PKR" />
        <Input name="nextPaymentOn" type="date" />
        <Textarea name="notes" placeholder="Ledger notes" />
        <Button type="submit" size="sm">Add manufacturer</Button>
      </form>
      {data.suppliers.map((supplier) => (
        <form
          key={supplier.id}
          className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-4 gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await farmClubApi.adminCreditSupplierEntry(supplier.id, {
              kind: String(form.get("kind") || "payment"),
              amountPkr: Number(form.get("amountPkr") || 0),
              entryOn: String(form.get("entryOn") || ""),
              invoiceRef: String(form.get("invoiceRef") || ""),
            });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setNotice(`Ledger entry saved for ${supplier.name}.`);
            await load();
          }}
        >
          <div className="md:col-span-4 text-sm">
            <p className="font-semibold">{supplier.name}</p>
            <p>Outstanding {formatPkr(supplier.outstandingPkr)} · monthly repayment {supplier.monthlyRepaymentPkr == null ? "not set" : formatPkr(supplier.monthlyRepaymentPkr)} · next payment {supplier.nextPaymentOn || "not set"}</p>
          </div>
          <select name="kind" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option value="supply">New supply</option>
            <option value="payment">Payment</option>
            <option value="adjustment">Adjustment</option>
          </select>
          <Input name="amountPkr" type="number" min="1" placeholder="Amount PKR" required />
          <Input name="entryOn" type="date" />
          <Input name="invoiceRef" placeholder="Invoice reference" />
          <Button type="submit" size="sm">Add ledger entry</Button>
        </form>
      ))}

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card grid md:grid-cols-2 gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await farmClubApi.adminCreditShipment({
            supplierName: String(form.get("supplierName") || ""),
            productDetails: String(form.get("productDetails") || ""),
            blDate: String(form.get("blDate") || ""),
            creditDays: String(form.get("creditDays") || ""),
            invoiceValue: Number(form.get("invoiceValue") || 0),
            currency: String(form.get("currency") || "USD"),
            landedCostPkr: String(form.get("landedCostPkr") || ""),
            paidValue: String(form.get("paidValue") || ""),
            paidPkr: String(form.get("paidPkr") || ""),
            expectedArrival: String(form.get("expectedArrival") || ""),
            purchaseOrder: String(form.get("purchaseOrder") || ""),
            invoiceNumber: String(form.get("invoiceNumber") || ""),
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setNotice("Import shipment recorded from the Bill of Lading date.");
          event.currentTarget.reset();
          await load();
        }}
      >
        <div className="md:col-span-2 flex flex-wrap gap-2">
          <h3 className="font-display text-xl mr-auto">Imported shipments</h3>
          <Button type="button" size="sm" variant="outline" onClick={() => download("shipments")}>Export BL liabilities</Button>
        </div>
        <Input name="supplierName" placeholder="Overseas supplier" required />
        <Input name="productDetails" placeholder="Product details" required />
        <Input name="blDate" type="date" required />
        <Input name="creditDays" placeholder={`Credit days, default ${data.settings.defaultImportDays}`} />
        <Input name="invoiceValue" type="number" placeholder="Invoice value" />
        <Input name="currency" defaultValue="USD" />
        <Input name="landedCostPkr" type="number" placeholder="Landed cost PKR" />
        <Input name="paidValue" type="number" placeholder="Amount already paid, invoice currency" />
        <Input name="paidPkr" type="number" placeholder="Amount already paid PKR" />
        <Input name="expectedArrival" type="date" />
        <Input name="purchaseOrder" placeholder="Purchase order" />
        <Input name="invoiceNumber" placeholder="Supplier invoice number" />
        <Button type="submit" size="sm">Record shipment</Button>
      </form>
      {data.shipments.length === 0 && <p className="text-sm text-muted-foreground">No import shipments have been recorded.</p>}
      {data.shipments.map((shipment) => (
        <div key={shipment.id} className="bg-card border border-border rounded-xl p-5 shadow-card text-sm">
          <p className="font-semibold">{shipment.supplierName} · {shipment.productDetails}</p>
          <p>BL {shipment.blDate} · {shipment.creditDays} days · supplier due {shipment.dueOn} · {shipment.daysToSupplierDue} days remaining</p>
          {shipment.invoiceValue != null && (
            <p>
              Invoice {shipment.currency || "EUR"} {Number(shipment.invoiceValue).toLocaleString("en-PK")} · paid {shipment.currency || "EUR"} {Number(shipment.paidValue || 0).toLocaleString("en-PK")} · balance {shipment.currency || "EUR"} {Math.max(0, Number(shipment.invoiceValue) - Number(shipment.paidValue || 0)).toLocaleString("en-PK")}
            </p>
          )}
          <p>Landed cost {shipment.landedCostPkr == null ? "not recorded" : formatPkr(shipment.landedCostPkr)} · paid {formatPkr(shipment.paidPkr || 0)} · remaining {shipment.remainingLiabilityPkr == null ? "—" : formatPkr(shipment.remainingLiabilityPkr)} · sales {formatPkr(shipment.salesPkr)} · collected {formatPkr(shipment.collectedPkr)} · collection gap {shipment.collectionGapPkr == null ? "—" : formatPkr(shipment.collectionGapPkr)}</p>
        </div>
      ))}
    </div>
  );
};

export default CreditAdmin;
