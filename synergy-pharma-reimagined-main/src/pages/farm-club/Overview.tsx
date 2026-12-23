import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck, Handshake, HeartPulse, Shield, ShoppingCart, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/SectionHeading";
import Seo from "@/components/Seo";
import { FarmClubSubnav, WhatsAppButton } from "@/components/farm-club/FarmClubLayout";
import farmClubHero from "@/assets/farm-club-hero.jpg";
import poultryFarm from "@/assets/poultry-farm.jpg";
import dairyFarm from "@/assets/dairy-farm.jpg";
import { farmClubApi } from "@/lib/farmClub/api";
import type { CollectiveCampaign, ImportCampaign } from "@/lib/farmClub/types";

const benefits = [
  { icon: Shield, title: "Priority access to imported products", text: "Members can request first consideration when confirmed import allocations are released." },
  { icon: CalendarCheck, title: "Advance procurement and reservations", text: "Plan farm purchases against published booking windows, deposits and delivery estimates." },
  { icon: ShoppingCart, title: "Group purchasing opportunities", text: "Join verified collective campaigns when a minimum farm quantity is required." },
  { icon: Handshake, title: "Farm loyalty rewards", text: "Qualifying purchases and renewals can earn approved purchasing credits." },
  { icon: Stethoscope, title: "Technical and veterinary support", text: "Ask Synergy’s team for product guidance and farm-health support." },
  { icon: HeartPulse, title: "Planned farm procurement", text: "Match purchasing to flock or herd cycles instead of last-minute buying." },
];

const steps = [
  { label: "Register", path: "/farm-club/register" },
  { label: "Select Membership", path: "/farm-club/membership" },
  { label: "Explore Offers", path: "/farm-club/catalogue" },
  { label: "Reserve Products", path: "/farm-club/pre-book" },
  { label: "Receive Farm Benefits", path: "/farm-club/rewards" },
];

const faqs = [
  { q: "Is Farm Club a separate website?", a: "No. Synergy Farm Club is part of synergypharma.com.pk and uses the same Synergy Pharma team and contact channels." },
  { q: "Does submitting a booking confirm an order?", a: "No. A reservation is confirmed only after finance verifies payment and Synergy confirms the allocation." },
  { q: "Are membership prices final?", a: "Published prices are proposed commercial terms and can be updated by Synergy. Paid memberships are not activated until payment is confirmed." },
  { q: "Will Farm Club show live stock numbers?", a: "Availability, campaign dates and remaining allocation appear only when Synergy publishes verified figures." },
  { q: "Does membership approve farm credit?", a: "No. Registration and membership do not approve credit. Any deferred payment facility is assessed separately, with a written limit and a stated repayment date." },
];

const Overview = () => {
  const [prebook, setPrebook] = useState<ImportCampaign[]>([]);
  const [drops, setDrops] = useState<ImportCampaign[]>([]);
  const [collective, setCollective] = useState<CollectiveCampaign[]>([]);

  useEffect(() => {
    Promise.all([farmClubApi.campaigns("prebook"), farmClubApi.campaigns("drop"), farmClubApi.collective()]).then(([prebookResult, dropResult, collectiveResult]) => {
      if (prebookResult.ok) setPrebook(prebookResult.data.campaigns as ImportCampaign[]);
      if (dropResult.ok) setDrops(dropResult.data.campaigns as ImportCampaign[]);
      if (collectiveResult.ok) setCollective(collectiveResult.data.campaigns as CollectiveCampaign[]);
    });
  }, []);

  return (
  <div className="pt-24 min-h-screen">
    <Seo
      title="Synergy Farm Club | Farmer Membership & Procurement Pakistan"
      description="Join Synergy Farm Club for farmer membership, advance booking of imported animal-health products, collective buying and technical support across Pakistan."
      path="/farm-club"
    />
    <FarmClubSubnav />

    <section className="relative overflow-hidden bg-gradient-hero">
      <div className="container mx-auto px-4 lg:px-8 py-16 md:py-24 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Synergy Farm Club</p>
          <h1 className="font-display text-4xl md:text-5xl text-primary-foreground leading-tight mb-4">Welcome to Synergy Farm Club</h1>
          <p className="text-xl text-primary-foreground/85 mb-3">A smarter way to manage your farm’s animal-health procurement.</p>
          <p className="text-primary-foreground/70 leading-relaxed mb-8">
            Join Pakistan’s growing farmer purchasing network and access preferential membership benefits, advance booking of imported products, collective buying opportunities and professional technical support. Membership does not automatically approve credit.
          </p>
          <p className="text-sm text-teal-light font-semibold mb-8">Your Farm. Your Benefits. Your Procurement Partner.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
              <Link to="/farm-club/register">Join Farm Club <ArrowRight className="w-4 h-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/farm-club/membership">Explore Membership</Link>
            </Button>
            <WhatsAppButton intent="membership" label="WhatsApp Farm Club" />
          </div>
        </div>
        <div className="rounded-2xl overflow-hidden shadow-elevated border border-primary-foreground/10">
          <img src={farmClubHero} alt="Veterinarian consulting poultry and dairy farmers" className="w-full h-[320px] md:h-[420px] object-cover" />
        </div>
      </div>
    </section>

    <section className="py-16 md:py-20 bg-background">
      <div className="container mx-auto px-4 lg:px-8">
        <SectionHeading subtitle="Member Benefits" title="Better Access. Smarter Procurement. Stronger Farms." description="Farm Club is designed for commercial poultry, dairy and livestock businesses that need reliable supply and technical support." />
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {benefits.map((item) => (
            <div key={item.title} className="bg-card border border-border rounded-xl p-6 shadow-card">
              <item.icon className="w-6 h-6 text-secondary mb-4" />
              <h3 className="font-display text-xl mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="py-16 bg-muted">
      <div className="container mx-auto px-4 lg:px-8">
        <SectionHeading subtitle="How It Works" title="Five steps from registration to farm benefits" />
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {steps.map((step, index) => (
            <Link
              key={step.path}
              to={step.path}
              className="bg-card rounded-xl p-5 border border-border text-center hover:shadow-elevated hover:border-secondary/40 transition-shadow"
            >
              <div className="w-9 h-9 rounded-full bg-secondary text-secondary-foreground font-bold flex items-center justify-center mx-auto mb-3">{index + 1}</div>
              <p className="text-sm font-semibold">{step.label}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>

    <section className="py-16 md:py-20">
      <div className="container mx-auto px-4 lg:px-8 grid md:grid-cols-2 gap-6">
        <Link to="/farm-club/poultry" className="group rounded-2xl overflow-hidden border border-border shadow-card bg-card">
          <img src={poultryFarm} alt="Commercial poultry farm housing" className="h-56 w-full object-cover" />
          <div className="p-6">
            <h2 className="font-display text-2xl mb-2">Poultry Farm Club</h2>
            <p className="text-sm text-muted-foreground mb-4">Broiler, layer, breeder, integrator and commercial poultry businesses.</p>
            <span className="text-sm font-semibold text-secondary">View poultry membership →</span>
          </div>
        </Link>
        <Link to="/farm-club/dairy-livestock" className="group rounded-2xl overflow-hidden border border-border shadow-card bg-card">
          <img src={dairyFarm} alt="Commercial dairy farm barn" className="h-56 w-full object-cover" />
          <div className="p-6">
            <h2 className="font-display text-2xl mb-2">Dairy & Livestock Farm Club</h2>
            <p className="text-sm text-muted-foreground mb-4">Commercial dairy farms, cattle farms, breeders and calf-rearing operations.</p>
            <span className="text-sm font-semibold text-secondary">View dairy membership →</span>
          </div>
        </Link>
      </div>
    </section>

    <section className="py-16 bg-background">
      <div className="container mx-auto px-4 lg:px-8 grid md:grid-cols-3 gap-6">
        {[
          { title: "Pre-Book Imports", path: "/farm-club/pre-book", text: prebook.length ? `${prebook.length} published campaign${prebook.length === 1 ? "" : "s"}: ${prebook.map((item) => item.product?.name).filter(Boolean).join(", ")}` : "Published import campaigns will appear here with verified allocation, deposit and delivery windows." },
          { title: "Collective Buying", path: "/farm-club/collective-buy", text: collective.length ? `${collective.length} published collective campaign${collective.length === 1 ? "" : "s"}. Progress counts verified reservations only.` : "Group campaigns open only when Synergy publishes a verified target quantity and deadline." },
          { title: "Import Drops", path: "/farm-club/product-drops", text: drops.length ? `${drops.length} scheduled drop${drops.length === 1 ? "" : "s"}: ${drops.map((item) => item.product?.name).filter(Boolean).join(", ")}` : "Member reservation windows are shown only for scheduled, approved campaigns." },
        ].map((card) => (
          <Link key={card.path} to={card.path} className="bg-card border border-border rounded-xl p-6 shadow-card hover:shadow-elevated transition-shadow">
            <h3 className="font-display text-xl mb-2">{card.title}</h3>
            <p className="text-sm text-muted-foreground">{card.text}</p>
          </Link>
        ))}
      </div>
    </section>

    <section className="py-16 bg-background">
      <div className="container mx-auto px-4 lg:px-8">
        <SectionHeading subtitle="Knowledge Centre" title="Writings and reviewed farm guidance" description="Published articles by Dr. Masud Sadiq Chaudhary appear in the knowledge centre. Farm Club technical articles appear only after veterinary review." />
        <Link to="/farm-club/knowledge" className="text-sm font-semibold text-secondary">Open the knowledge centre →</Link>
      </div>
    </section>

    <section className="py-16 bg-muted">
      <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
        <SectionHeading subtitle="Questions" title="Farm Club FAQ" />
        <div className="space-y-4">
          {faqs.map((item) => (
            <div key={item.q} className="bg-card border border-border rounded-xl p-5">
              <h3 className="font-semibold mb-2">{item.q}</h3>
              <p className="text-sm text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  </div>
  );
};

export default Overview;
