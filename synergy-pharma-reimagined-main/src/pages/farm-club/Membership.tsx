import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { FarmClubHero, FarmClubSubnav, WhatsAppButton } from "@/components/farm-club/FarmClubLayout";
import { DEFAULT_PLANS, type MembershipPlan } from "@/lib/farmClub/constants";
import { farmClubApi } from "@/lib/farmClub/api";

const comparisonRows: { label: string; included: Record<string, boolean> }[] = [
  { label: "Farm registration", included: { basic: true, plus: true, professional: true, strategic: true } },
  { label: "Product announcements", included: { basic: true, plus: true, professional: true, strategic: true } },
  { label: "Selected group buying campaigns", included: { basic: true, plus: true, professional: true, strategic: true } },
  { label: "Priority imported product reservations", included: { basic: false, plus: true, professional: true, strategic: true } },
  { label: "Quarterly farm consultation", included: { basic: false, plus: true, professional: true, strategic: true } },
  { label: "Annual farm procurement planning", included: { basic: false, plus: false, professional: true, strategic: true } },
  { label: "Dedicated account manager", included: { basic: false, plus: false, professional: true, strategic: true } },
  { label: "Negotiated purchasing arrangements", included: { basic: false, plus: false, professional: false, strategic: true } },
];

const Membership = () => {
  const [plans, setPlans] = useState<MembershipPlan[]>(
    DEFAULT_PLANS.map((plan) => ({ ...plan, benefits: [...plan.benefits] })),
  );
  const [error, setError] = useState("");

  useEffect(() => {
    farmClubApi.plans().then((result) => {
      if (result.ok && Array.isArray(result.data.plans) && result.data.plans.length) {
        setPlans(result.data.plans as MembershipPlan[]);
      } else if (!result.ok) {
        setError("Live membership prices could not be loaded. Showing the current published proposal.");
      }
    });
  }, []);

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Farm Club Membership | Synergy Pharma Pakistan"
        description="Compare Synergy Farm Club membership plans for poultry, dairy and livestock farms in Pakistan."
        path="/farm-club/membership"
      />
      <FarmClubSubnav />
      <FarmClubHero
        eyebrow="Membership"
        title="Choose the Farm Club plan that fits your operation"
        description="Farm Basic is free. Paid plans are activated only after Synergy confirms payment. Prices below are proposed commercial terms and can be updated by management."
      />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8">
          {error && <p className="text-sm text-muted-foreground mb-6">{error}</p>}
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5 mb-12">
            {plans.map((plan) => (
              <div key={plan.id} className="bg-card border border-border rounded-2xl p-6 shadow-card flex flex-col">
                <h2 className="font-display text-2xl mb-1">{plan.name}</h2>
                <p className="text-secondary font-bold mb-3">{plan.billing}</p>
                <p className="text-sm text-muted-foreground mb-4">{plan.summary}</p>
                <ul className="space-y-2 text-sm mb-6 flex-1">
                  {plan.benefits.map((benefit) => (
                    <li key={benefit}>• {benefit}</li>
                  ))}
                </ul>
                <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
                  <Link to={`/farm-club/register?plan=${plan.id}`}>Select {plan.name}</Link>
                </Button>
              </div>
            ))}
          </div>

          <div className="space-y-4 md:hidden">
            {plans.map((plan) => (
              <div key={plan.id} className="bg-card border border-border rounded-2xl p-5 shadow-card">
                <h3 className="font-display text-xl mb-3">{plan.name}</h3>
                <ul className="space-y-2 text-sm">
                  {comparisonRows.map((row) => (
                    <li key={row.label} className="flex items-start justify-between gap-3">
                      <span>{row.label}</span>
                      <span className="text-muted-foreground shrink-0">{row.included[plan.id] ? "Included" : "—"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto bg-card border border-border rounded-2xl shadow-card">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="p-4">Benefit</th>
                  {plans.map((plan) => (
                    <th key={plan.id} className="p-4">{plan.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.label} className="border-b border-border/70">
                    <td className="p-4 font-medium">{row.label}</td>
                    {plans.map((plan) => (
                      <td key={plan.id} className="p-4 text-muted-foreground">
                        {row.included[plan.id] ? "Included" : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground mt-6">
            Paid memberships remain pending until finance confirms payment. Strategic Farm Partner terms are agreed individually. Membership does not approve credit. Any poultry credit facility is assessed separately and, where approved, has a written limit and a repayment date counted from product delivery.
          </p>
          <div className="mt-8">
            <WhatsAppButton intent="membership" label="Ask about membership" />
          </div>
        </div>
      </section>
    </div>
  );
};

export default Membership;
