import { FormEvent, useEffect, useState } from "react";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";
import { farmClubApi } from "@/lib/farmClub/api";
import type { MembershipPlan } from "@/lib/farmClub/constants";
import type { Farmer } from "@/lib/farmClub/types";
import CommercialAdmin from "./CommercialAdmin";
import RetentionAdmin from "./RetentionAdmin";
import ScaleAdmin from "./ScaleAdmin";
import ContentAdmin from "./ContentAdmin";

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
      <FarmClubHero eyebrow="Administration" title="Farm Club admin" description="Verify farms, assign memberships and update proposed plan pricing. Paid plans activate only after payment confirmation." />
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
              <div className="flex flex-wrap gap-3">
                <Input placeholder="Search mobile, city, farm or membership number" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-sm" />
                <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  <option value="poultry">Poultry</option>
                  <option value="dairy_livestock">Dairy / livestock</option>
                </select>
                <Button variant="outline" onClick={() => load()}>Search</Button>
                <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
              </div>
              <div className="overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
                <table className="w-full text-sm">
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
                        <td className="p-3 space-y-2">
                          <Button size="sm" variant="outline" onClick={() => updateFarmer(farmer.id, { verificationStatus: "verified" })}>Verify farm</Button>
                          <Button size="sm" variant="outline" onClick={() => updateFarmer(farmer.id, { membershipPlanId: farmer.requested_plan_id, confirmPayment: true })}>Confirm payment</Button>
                          <Button size="sm" variant="outline" onClick={() => updateFarmer(farmer.id, { membershipStatus: "suspended" })}>Suspend</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
                        pricePkr: price === "" ? null : Number(price),
                        summary: String(data.get("summary") || plan.summary),
                      });
                      await load();
                    }}
                  >
                    <h3 className="font-display text-xl">{plan.name}</h3>
                    <Label>Annual price (PKR, blank if negotiated)</Label>
                    <Input name="price" defaultValue={plan.pricePkr ?? ""} />
                    <Label>Summary</Label>
                    <Input name="summary" defaultValue={plan.summary} />
                    <Button type="submit" size="sm">Save plan</Button>
                  </form>
                ))}
              </div>
              <CommercialAdmin />
              <RetentionAdmin />
              <ScaleAdmin />
              <ContentAdmin />
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default Admin;
