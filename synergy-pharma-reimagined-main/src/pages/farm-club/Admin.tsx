import { FormEvent, useEffect, useState } from "react";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";
import { Textarea } from "@/components/ui/textarea";
import { farmClubApi } from "@/lib/farmClub/api";
import type { MembershipPlan } from "@/lib/farmClub/constants";
import type { Farmer } from "@/lib/farmClub/types";
import CommercialAdmin from "./CommercialAdmin";
import RetentionAdmin from "./RetentionAdmin";
import ScaleAdmin from "./ScaleAdmin";
import ContentAdmin from "./ContentAdmin";
import CreditAdmin from "./CreditAdmin";

const ADMIN_SECTIONS = [
  { id: "farmers", label: "Farmers" },
  { id: "plans", label: "Plans" },
  { id: "commercial", label: "Products" },
  { id: "retention", label: "Retention" },
  { id: "scale", label: "Reports" },
  { id: "content", label: "Content" },
  { id: "credit", label: "Credit" },
] as const;

type AdminSection = (typeof ADMIN_SECTIONS)[number]["id"];

const Admin = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingFarmerId, setEditingFarmerId] = useState("");
  const [section, setSection] = useState<AdminSection>("farmers");

  const load = async (q = query, cat = category) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (cat) params.set("category", cat);
    const suffix = params.toString() ? `?${params.toString()}` : "";
    const [farmerResult, planResult] = await Promise.all([farmClubApi.adminFarmers(suffix), farmClubApi.adminPlans()]);
    if (!farmerResult.ok) {
      setAuthed(false);
      setError(farmerResult.error);
      return;
    }
    setAuthed(true);
    setFarmers(farmerResult.data.farmers as Farmer[]);
    if (planResult.ok) setPlans(planResult.data.plans as MembershipPlan[]);
  };

  useEffect(() => {
    farmClubApi.adminMe().then(async (result) => {
      setLoading(false);
      if (result.ok) {
        setAuthed(true);
        await load("", "");
      }
    });
    // Initial session check only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const result = await farmClubApi.adminLogin(username, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAuthed(true);
    await load("", "");
  };

  const updateFarmer = async (id: string, payload: Record<string, unknown>) => {
    const result = await farmClubApi.adminUpdateFarmer(id, payload);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await load();
  };

  const exportCsv = async () => {
    const result = await farmClubApi.adminExport();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "farm-club-farmers.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pt-24 min-h-screen">
      <Seo title="Farm Club Administration | Synergy Pharma" description="Protected Farm Club administration." path="/farm-club/admin" noIndex />
      <FarmClubSubnav />
      <FarmClubHero eyebrow="Administration" title="Farm Club admin" description="Edit farm records, memberships, products and other Farm Club entries whenever needed. Paid plans activate only after payment confirmation." />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8 space-y-8">
          {loading && <p>Checking administrator session...</p>}
          {!loading && !authed && (
            <form onSubmit={login} className="max-w-md bg-card border border-border rounded-2xl p-6 shadow-card space-y-4">
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div>
                <Label htmlFor="username">Username</Label>
                <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <Button type="submit" className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">Sign in</Button>
            </form>
          )}
          {authed && (
            <>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="relative">
                <div className="flex gap-2 overflow-x-auto overscroll-x-contain pb-1 [-webkit-overflow-scrolling:touch]">
                  {ADMIN_SECTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        section === item.id ? "bg-secondary text-secondary-foreground" : "bg-muted text-foreground/80 hover:bg-secondary/15"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              {section === "farmers" && (
              <>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Input placeholder="Search farms" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full sm:max-w-sm" />
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  <option value="poultry">Poultry</option>
                  <option value="dairy_livestock">Dairy / livestock</option>
                </select>
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => load()}>Search</Button>
                <Button variant="secondary" className="w-full sm:w-auto" onClick={exportCsv}>Export CSV</Button>
              </div>
              <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3">Member</th>
                      <th className="p-3">Farm</th>
                      <th className="p-3">Location</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {farmers.length === 0 && (
                      <tr><td className="p-4 text-muted-foreground" colSpan={5}>No registered farms yet.</td></tr>
                    )}
                    {farmers.map((farmer) => (
                      <tr key={farmer.id} className="border-b border-border/70 align-top">
                        <td className="p-3">
                          <div className="font-semibold">{farmer.membership_number}</div>
                          <div>{farmer.full_name}</div>
                          <div className="text-muted-foreground">{farmer.mobile}</div>
                        </td>
                        <td className="p-3">
                          <div>{farmer.farm_name}</div>
                          <div className="text-muted-foreground">{farmer.farm_category}</div>
                        </td>
                        <td className="p-3">{farmer.city}, {farmer.district}</td>
                        <td className="p-3">
                          <div>{farmer.membership_plan_id} / {farmer.membership_status}</div>
                          <div className="text-muted-foreground">Requested {farmer.requested_plan_id}</div>
                          <div className="text-muted-foreground">{farmer.verification_status}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => setEditingFarmerId(editingFarmerId === farmer.id ? "" : farmer.id)}>{editingFarmerId === farmer.id ? "Close edit" : "Edit"}</Button>
                          <Button size="sm" variant="outline" onClick={() => updateFarmer(farmer.id, { verificationStatus: "verified" })}>Verify farm</Button>
                          <Button size="sm" variant="outline" onClick={() => updateFarmer(farmer.id, { membershipPlanId: farmer.requested_plan_id, confirmPayment: true })}>Confirm payment</Button>
                          <Button size="sm" variant="outline" onClick={() => updateFarmer(farmer.id, { membershipStatus: "suspended" })}>Suspend</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {farmers.filter((farmer) => farmer.id === editingFarmerId).map((farmer) => (
                      <tr key={`${farmer.id}-edit`} className="border-b border-border/70">
                        <td className="p-3" colSpan={5}>
                          <form
                            className="grid md:grid-cols-2 gap-3"
                            onSubmit={async (event) => {
                              event.preventDefault();
                              const data = new FormData(event.currentTarget);
                              await updateFarmer(farmer.id, {
                                fullName: data.get("fullName"),
                                farmName: data.get("farmName"),
                                mobile: data.get("mobile"),
                                whatsapp: data.get("whatsapp"),
                                email: data.get("email"),
                                province: data.get("province"),
                                district: data.get("district"),
                                city: data.get("city"),
                                farmAddress: data.get("farmAddress"),
                                farmCategory: data.get("farmCategory"),
                                farmCapacity: data.get("farmCapacity"),
                                purchasingRequirements: data.get("purchasingRequirements"),
                                preferredContact: data.get("preferredContact"),
                                requestedPlanId: data.get("requestedPlanId"),
                                membershipPlanId: data.get("membershipPlanId"),
                                membershipStatus: data.get("membershipStatus"),
                                verificationStatus: data.get("verificationStatus"),
                                membershipExpiresAt: data.get("membershipExpiresAt") || null,
                              });
                              setEditingFarmerId("");
                            }}
                          >
                            <div><Label>Farmer name</Label><Input name="fullName" defaultValue={farmer.full_name} required /></div>
                            <div><Label>Farm name</Label><Input name="farmName" defaultValue={farmer.farm_name} required /></div>
                            <div><Label>Mobile</Label><Input name="mobile" defaultValue={farmer.mobile} required /></div>
                            <div><Label>WhatsApp</Label><Input name="whatsapp" defaultValue={farmer.whatsapp} required /></div>
                            <div><Label>Email</Label><Input name="email" type="email" defaultValue={farmer.email} required /></div>
                            <div><Label>Province</Label><Input name="province" defaultValue={farmer.province} required /></div>
                            <div><Label>District</Label><Input name="district" defaultValue={farmer.district} required /></div>
                            <div><Label>City</Label><Input name="city" defaultValue={farmer.city} required /></div>
                            <div className="md:col-span-2"><Label>Farm address</Label><Textarea name="farmAddress" defaultValue={farmer.farm_address} required /></div>
                            <div>
                              <Label>Farm category</Label>
                              <select name="farmCategory" defaultValue={farmer.farm_category} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                <option value="poultry">Poultry</option>
                                <option value="dairy_livestock">Dairy / livestock</option>
                              </select>
                            </div>
                            <div><Label>Farm capacity</Label><Input name="farmCapacity" defaultValue={farmer.farm_capacity} required /></div>
                            <div className="md:col-span-2"><Label>Purchasing requirements</Label><Textarea name="purchasingRequirements" defaultValue={farmer.purchasing_requirements} required /></div>
                            <div><Label>Preferred contact</Label><Input name="preferredContact" defaultValue={farmer.preferred_contact} required /></div>
                            <div>
                              <Label>Requested plan</Label>
                              <select name="requestedPlanId" defaultValue={farmer.requested_plan_id} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
                              </select>
                            </div>
                            <div>
                              <Label>Membership plan</Label>
                              <select name="membershipPlanId" defaultValue={farmer.membership_plan_id} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
                              </select>
                            </div>
                            <div>
                              <Label>Membership status</Label>
                              <select name="membershipStatus" defaultValue={farmer.membership_status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                <option value="pending_payment">Pending payment</option>
                                <option value="active">Active</option>
                                <option value="expired">Expired</option>
                                <option value="suspended">Suspended</option>
                              </select>
                            </div>
                            <div>
                              <Label>Verification</Label>
                              <select name="verificationStatus" defaultValue={farmer.verification_status} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                <option value="pending">Pending</option>
                                <option value="verified">Verified</option>
                                <option value="rejected">Rejected</option>
                              </select>
                            </div>
                            <div><Label>Membership expiry</Label><Input name="membershipExpiresAt" defaultValue={farmer.membership_expires_at || ""} placeholder="ISO date or blank" /></div>
                            <Button type="submit" className="md:col-span-2 w-fit">Save farm changes</Button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
              )}
              {section === "plans" && (
              <div className="grid md:grid-cols-2 gap-4">
                {plans.map((plan) => (
                  <form
                    key={plan.id}
                    className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      const price = String(data.get("price") || "");
                      await farmClubApi.adminUpdatePlan(plan.id, {
                        name: String(data.get("name") || plan.name),
                        pricePkr: price === "" ? null : Number(price),
                        billing: String(data.get("billing") || plan.billing),
                        summary: String(data.get("summary") || plan.summary),
                      });
                      await load();
                    }}
                  >
                    <h3 className="font-display text-xl">{plan.name}</h3>
                    <Label>Plan name</Label>
                    <Input name="name" defaultValue={plan.name} required />
                    <Label>Annual price (PKR, blank if negotiated)</Label>
                    <Input name="price" defaultValue={plan.pricePkr ?? ""} />
                    <Label>Billing label</Label>
                    <Input name="billing" defaultValue={plan.billing} />
                    <Label>Summary</Label>
                    <Input name="summary" defaultValue={plan.summary} />
                    <Button type="submit" size="sm">Save plan</Button>
                  </form>
                ))}
              </div>
              )}
              {section === "commercial" && <CommercialAdmin />}
              {section === "retention" && <RetentionAdmin />}
              {section === "scale" && <ScaleAdmin />}
              {section === "content" && <ContentAdmin />}
              {section === "credit" && <CreditAdmin />}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default Admin;
