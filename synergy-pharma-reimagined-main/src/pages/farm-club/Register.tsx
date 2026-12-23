import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FarmClubHero, FarmClubSubnav, WhatsAppButton } from "@/components/farm-club/FarmClubLayout";
import { DISTRICTS, PROVINCES } from "@/lib/farmClub/constants";
import { farmClubApi } from "@/lib/farmClub/api";
import { validateRegister } from "@/lib/farmClub/validation";
import type { RegisterPayload } from "@/lib/farmClub/types";

const Register = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialPlan = params.get("plan") || "basic";
  const initialCategory = params.get("category") === "dairy_livestock" ? "dairy_livestock" : "poultry";
  const [form, setForm] = useState<RegisterPayload>({
    fullName: "",
    farmName: "",
    mobile: "",
    whatsapp: "",
    email: "",
    password: "",
    province: "Punjab",
    district: "Faisalabad",
    city: "",
    farmAddress: "",
    farmCategory: initialCategory,
    farmCapacity: "",
    purchasingRequirements: "",
    preferredContact: "whatsapp",
    existingCustomer: false,
    poultryType: "broiler",
    birdCount: "",
    flockCycles: "",
    integrationStatus: "independent",
    cattleCount: "",
    lactatingCount: "",
    dairyOperation: "dairy",
    requestedPlanId: ["basic", "plus", "professional", "strategic"].includes(initialPlan) ? initialPlan : "basic",
    consentCommunications: false,
    acceptedTerms: false,
    website: "",
    utmSource: params.get("utm_source") || undefined,
    utmMedium: params.get("utm_medium") || undefined,
    utmCampaign: params.get("utm_campaign") || undefined,
    referralCode: params.get("ref") || params.get("referral") || undefined,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const districts = useMemo(() => DISTRICTS[form.province] || [], [form.province]);

  const update = (key: keyof RegisterPayload, value: string | boolean) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const clientError = validateRegister(form);
    if (clientError) {
      setError(clientError);
      return;
    }
    setLoading(true);
    setError("");
    const result = await farmClubApi.register(form);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate("/farm-club/dashboard");
  };

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Register Your Farm | Synergy Farm Club"
        description="Register a poultry, dairy or livestock farm with Synergy Farm Club for membership, procurement updates and technical support."
        path="/farm-club/register"
      />
      <FarmClubSubnav />
      <FarmClubHero
        eyebrow="Register Your Farm"
        title="Create your Farm Club membership"
        description="Farm Basic is activated after registration. Paid plans remain pending until Synergy confirms payment. Mobile OTP is not currently available; Synergy verifies farms after registration."
      />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
          <form onSubmit={onSubmit} className="bg-card border border-border rounded-2xl p-6 md:p-8 shadow-card space-y-5">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <input className="hidden" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => update("website", e.target.value)} aria-hidden="true" />

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="fullName">Full name</Label>
                <Input id="fullName" value={form.fullName} onChange={(e) => update("fullName", e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="farmName">Business / farm name</Label>
                <Input id="farmName" value={form.farmName} onChange={(e) => update("farmName", e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="mobile">Mobile number</Label>
                <Input id="mobile" value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="03XXXXXXXXX" required />
              </div>
              <div>
                <Label htmlFor="whatsapp">WhatsApp number</Label>
                <Input id="whatsapp" value={form.whatsapp} onChange={(e) => update("whatsapp", e.target.value)} placeholder="03XXXXXXXXX" required />
              </div>
              <div>
                <Label htmlFor="email">Email address</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={form.password} onChange={(e) => update("password", e.target.value)} minLength={8} required />
              </div>
              <div>
                <Label htmlFor="province">Province</Label>
                <select id="province" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.province} onChange={(e) => { update("province", e.target.value); update("district", (DISTRICTS[e.target.value] || [""])[0]); }}>
                  {PROVINCES.map((province) => <option key={province}>{province}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="district">District</Label>
                <select id="district" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.district} onChange={(e) => update("district", e.target.value)}>
                  {districts.map((district) => <option key={district}>{district}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="city">City</Label>
                <Input id="city" value={form.city} onChange={(e) => update("city", e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="farmCategory">Farm category</Label>
                <select id="farmCategory" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.farmCategory} onChange={(e) => update("farmCategory", e.target.value)}>
                  <option value="poultry">Poultry</option>
                  <option value="dairy_livestock">Dairy / livestock</option>
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="farmAddress">Farm address</Label>
              <Textarea id="farmAddress" value={form.farmAddress} onChange={(e) => update("farmAddress", e.target.value)} required />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="farmCapacity">Farm capacity</Label>
                <Input id="farmCapacity" value={form.farmCapacity} onChange={(e) => update("farmCapacity", e.target.value)} placeholder="Birds or cattle" required />
              </div>
              <div>
                <Label htmlFor="preferredContact">Preferred communication</Label>
                <select id="preferredContact" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.preferredContact} onChange={(e) => update("preferredContact", e.target.value)}>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="phone">Phone</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="purchasingRequirements">Approximate purchasing requirements</Label>
              <Textarea id="purchasingRequirements" value={form.purchasingRequirements} onChange={(e) => update("purchasingRequirements", e.target.value)} required />
            </div>

            {form.farmCategory === "poultry" ? (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="poultryType">Poultry type</Label>
                  <select id="poultryType" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.poultryType} onChange={(e) => update("poultryType", e.target.value)}>
                    <option value="broiler">Broiler</option>
                    <option value="layer">Layer</option>
                    <option value="breeder">Breeder</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="birdCount">Number of birds</Label>
                  <Input id="birdCount" value={form.birdCount} onChange={(e) => update("birdCount", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="flockCycles">Average flock cycles</Label>
                  <Input id="flockCycles" value={form.flockCycles} onChange={(e) => update("flockCycles", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="integrationStatus">Integration status</Label>
                  <select id="integrationStatus" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.integrationStatus} onChange={(e) => update("integrationStatus", e.target.value)}>
                    <option value="independent">Independent</option>
                    <option value="integrated">Integrated</option>
                    <option value="contract">Contract grower</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="cattleCount">Number of cattle</Label>
                  <Input id="cattleCount" value={form.cattleCount} onChange={(e) => update("cattleCount", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="lactatingCount">Lactating animals</Label>
                  <Input id="lactatingCount" value={form.lactatingCount} onChange={(e) => update("lactatingCount", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="dairyOperation">Operation type</Label>
                  <select id="dairyOperation" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.dairyOperation} onChange={(e) => update("dairyOperation", e.target.value)}>
                    <option value="dairy">Dairy</option>
                    <option value="breeding">Breeding</option>
                    <option value="calf_rearing">Calf rearing</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="requestedPlanId">Requested membership</Label>
                <select id="requestedPlanId" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.requestedPlanId} onChange={(e) => update("requestedPlanId", e.target.value)}>
                  <option value="basic">Farm Basic — Free</option>
                  <option value="plus">Farm Plus — proposed Rs 5,000/year</option>
                  <option value="professional">Farm Professional — proposed Rs 15,000/year</option>
                  <option value="strategic">Strategic Farm Partner — negotiated</option>
                </select>
              </div>
              <div>
                <Label htmlFor="existingCustomer">Existing Synergy customer</Label>
                <select id="existingCustomer" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.existingCustomer ? "yes" : "no"} onChange={(e) => update("existingCustomer", e.target.value === "yes")}>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="referralCode">Ambassador referral code (optional)</Label>
              <Input id="referralCode" value={form.referralCode || ""} onChange={(e) => update("referralCode", e.target.value)} placeholder="AMB-XXXXXX" />
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={form.consentCommunications} onChange={(e) => update("consentCommunications", e.target.checked)} />
              I agree to receive Farm Club product and membership communications.
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={form.acceptedTerms} onChange={(e) => update("acceptedTerms", e.target.checked)} />
              I accept the <Link to="/farm-club/terms" className="text-secondary underline">terms</Link> and <Link to="/farm-club/privacy" className="text-secondary underline">privacy notice</Link>. Registration does not approve credit.
            </label>

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={loading} className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
                {loading ? "Registering..." : "Register farm"}
              </Button>
              <WhatsAppButton intent="register" label="Register via WhatsApp" />
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};

export default Register;
