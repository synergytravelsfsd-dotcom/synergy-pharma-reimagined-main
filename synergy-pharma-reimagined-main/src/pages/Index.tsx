import { Link } from "react-router-dom";
import { ArrowRight, Shield, Leaf, Factory, Globe2, Users, Award, Sparkles, TrendingUp, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/SectionHeading";
import heroPharma from "@/assets/hero-pharma.jpg";
import poultryFarm from "@/assets/poultry-farm.jpg";
import euSourcing from "@/assets/eu-sourcing.jpg";
import farmClubHero from "@/assets/farm-club-hero.jpg";
import Seo from "@/components/Seo";

const businessLines = [
  {
    icon: Globe2,
    title: "Import & Distribution",
    description: "EU-sourced nutritional supplements, biosecurity products, feed additives, and phytobiotics distributed across Pakistan.",
    color: "text-teal",
    bgColor: "bg-teal/10",
    borderHover: "hover:border-teal/40",
  },
  {
    icon: Factory,
    title: "Toll Manufacturing",
    description: "Local antibiotic manufacturing with GMP-compliant processes, serving pharmaceutical companies throughout the region.",
    color: "text-violet",
    bgColor: "bg-violet/10",
    borderHover: "hover:border-violet/40",
  },
  {
    icon: TrendingUp,
    title: "Export Agency",
    description: "Outsourcing and export services in partnership with Elenco Louvavel, Portugal for global market access.",
    color: "text-accent",
    bgColor: "bg-accent/10",
    borderHover: "hover:border-accent/40",
  },
  {
    icon: Shield,
    title: "Official Representatives",
    description: "Authorized representatives for Optifarm UK and AHC Netherlands in the Pakistani market.",
    color: "text-coral",
    bgColor: "bg-coral/10",
    borderHover: "hover:border-coral/40",
  },
];

const stats = [
  { value: "2008", label: "Established", color: "text-teal" },
  { value: "EU", label: "Quality Sourcing", color: "text-accent" },
  { value: "3+", label: "Global Partners", color: "text-violet" },
  { value: "5+", label: "Product Categories", color: "text-coral" },
];

const Index = () => {
  return (
    <div className="min-h-screen">
      <Seo
        title="Synergy Pharma — Pharmaceutical & Animal Health Solutions | Pakistan"
        description="Pakistan's trusted pharmaceutical distributor. EU-sourced nutritional supplements, biosecurity products, feed additives, phytobiotics, and antibiotic toll manufacturing."
        path="/"
      />
      {/* Hero */}
      <section className="relative min-h-screen flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroPharma} alt="Pharmaceutical laboratory" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-hero opacity-90" />
          {/* Decorative elements */}
          <div className="absolute top-1/4 right-10 w-64 h-64 bg-teal/10 rounded-full blur-[100px]" />
          <div className="absolute bottom-1/4 left-10 w-48 h-48 bg-accent/10 rounded-full blur-[80px]" />
        </div>
        <div className="relative container mx-auto px-4 lg:px-8 pt-32 pb-20 md:pt-36 md:pb-32">
          <div className="max-w-2xl">
            <div className="animate-fade-in-up">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-accent mb-6 bg-accent/10 px-4 py-2 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Pharmaceutical Excellence Since 2008
              </span>
              <h1 className="font-display text-4xl md:text-5xl lg:text-[3.5rem] text-primary-foreground leading-[1.1] mb-6">
                Your Trusted Partner in{" "}
                <span className="text-teal-light">Animal Health</span> &{" "}
                <span className="text-accent">Pharma Solutions</span>
              </h1>
              <p className="text-lg text-primary-foreground/75 leading-relaxed mb-10 max-w-xl">
                From EU-sourced feed additives to local antibiotic manufacturing — Synergy Pharma delivers quality pharmaceutical solutions across Pakistan and beyond.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link to="/products">
                  <Button size="lg" className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold shadow-glow-gold text-base px-8">
                    Explore Products <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
                <Link to="/contact">
                  <Button size="lg" className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold shadow-glow-gold text-base px-8">
                    Contact Us
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
        {/* Bottom fade */}
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
      </section>

      {/* Stats */}
      <section className="relative -mt-12 z-10">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="bg-card rounded-2xl shadow-elevated border border-border p-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className={`font-display text-4xl ${stat.color} mb-1`}>{stat.value}</div>
                  <div className="text-sm text-muted-foreground font-semibold uppercase tracking-wider">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Farm Club */}
      <section className="py-16 md:py-20 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-10 items-center bg-card border border-border rounded-2xl overflow-hidden shadow-card">
            <img src={farmClubHero} alt="Veterinarian speaking with poultry and dairy farmers" className="w-full h-72 lg:h-full object-cover" />
            <div className="p-8 lg:p-10">
              <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-secondary mb-3">Synergy Farm Club</span>
              <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">Your Farm Deserves More Than a Supplier.</h2>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Join Synergy Farm Club for smarter procurement, priority product access, group purchasing and exclusive farm benefits.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/farm-club/register">
                  <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">Join Farm Club</Button>
                </Link>
                <Link to="/farm-club">
                  <Button variant="outline" className="border-secondary text-secondary hover:bg-secondary hover:text-secondary-foreground font-semibold">Explore Farm Club</Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Business Lines */}
      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <SectionHeading
            subtitle="What We Do"
            title="Multi-Faceted Pharmaceutical Solutions"
            description="Operating across four core business lines, Synergy Pharma bridges European quality with Pakistani expertise."
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {businessLines.map((line, i) => (
              <div
                key={line.title}
                className={`group bg-card rounded-xl p-8 shadow-card hover:shadow-elevated transition-all duration-300 border border-border ${line.borderHover}`}
                style={{ animationDelay: `${i * 100}ms` }}
              >
                <div className={`w-14 h-14 rounded-xl ${line.bgColor} flex items-center justify-center mb-5`}>
                  <line.icon className={`w-7 h-7 ${line.color}`} />
                </div>
                <h3 className="font-display text-xl text-foreground mb-2">{line.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{line.description}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-12">
            <Link to="/services">
              <Button variant="outline" className="border-secondary text-secondary hover:bg-secondary hover:text-secondary-foreground font-semibold">
                Learn More About Our Services <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* EU Sourcing */}
      <section className="py-16 md:py-24 bg-gradient-navy relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-violet/5 rounded-full blur-[100px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div>
              <SectionHeading
                subtitle="Quality Assurance"
                title="Named Manufacturers, Clear Supply"
                description="Nutricet and biosecurity products are imported from France. DigeMax EE and Eucalypsol are imported from the Netherlands. Elenco Tox is imported from Portugal. Marketed veterinary medicines are manufactured in Pakistan."
                centered={false}
                light
              />
              <ul className="space-y-4">
                {[
                  { icon: Award, text: "Imported products name the manufacturer and the country of origin", color: "text-accent" },
                  { icon: Shield, text: "Rigorous quality control at every supply chain stage", color: "text-teal-light" },
                  { icon: Leaf, text: "Eco-friendly phytobiotic alternatives", color: "text-teal-light" },
                  { icon: Users, text: "Trusted by veterinarians and feed manufacturers", color: "text-accent" },
                ].map((item) => (
                  <li key={item.text} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary-foreground/10 flex items-center justify-center shrink-0">
                      <item.icon className={`w-4 h-4 ${item.color}`} />
                    </div>
                    <span className="text-sm text-primary-foreground/80">{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-cool opacity-20 rounded-2xl blur-xl" />
              <div className="relative rounded-2xl overflow-hidden shadow-elevated border border-primary-foreground/10">
                <img src={euSourcing} alt="EU Quality Sourcing" className="w-full h-80 object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Partners Preview */}
      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <SectionHeading
            subtitle="Our Partners"
            title="Global Partnerships, Local Impact"
            description="We work with leading international animal health and pharmaceutical companies to bring world-class solutions to Pakistan."
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { name: "Elenco Louvavel", location: "Portugal", role: "Exporter of Elenco Tox", url: "https://www.elencolouvavel.com", color: "from-teal to-teal-light" },
              { name: "Optifarm UK", location: "United Kingdom", role: "Official Representatives", url: "https://www.optifarm.co.uk", color: "from-accent to-gold-light" },
              { name: "AHC Netherlands", location: "Netherlands", role: "Manufacturer of DigeMax EE and Eucalypsol", url: "https://www.ahcbv.com/", color: "from-violet to-violet-light" },
              { name: "CEETAL", location: "France", role: "Manufacturer of Nutricet and biosecurity products", url: "https://www.ceetal.com", color: "from-teal to-teal-light", website: "www.ceetal.com" },
              { name: "Majestic Pharma", location: "FIEDMC Area, Faisalabad", role: "Manufacturer of Maji-TM 40, Menthromag-B and Teflor 23", url: "https://majesticpharmapk.com", color: "from-accent to-gold-light" },
              { name: "Inshal Pharmaceuticals", location: "Rawat Industrial Zone, Islamabad", role: "Manufacturer of Teno Flox 50 and Mag Flush", url: "https://inshalpharma.com", color: "from-violet to-violet-light" },
            ].map((partner) => (
              <div key={partner.name} className="group bg-card rounded-xl overflow-hidden shadow-card border border-border hover:shadow-elevated transition-all duration-300">
                <div className={`h-2 bg-gradient-to-r ${partner.color}`} />
                <div className="p-8 text-center">
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                    <Globe2 className="w-6 h-6 text-secondary" />
                  </div>
                  <h3 className="font-display text-lg text-foreground mb-1">{partner.name}</h3>
                  <p className="text-xs text-secondary font-bold uppercase tracking-wider mb-2">{partner.location}</p>
                  <p className="text-sm text-muted-foreground mb-5">{partner.role}</p>
                  <a href={partner.url} target="_blank" rel="noopener noreferrer" className="text-sm text-secondary hover:text-teal-light transition-colors font-semibold">
                    Visit Website →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 md:py-24 bg-gradient-vibrant animate-gradient relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iMSIgZmlsbD0icmdiYSgyNTUsMjU1LDI1NSwwLjA1KSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3QgZmlsbD0idXJsKCNnKSIgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIvPjwvc3ZnPg==')] opacity-50" />
        <div className="container mx-auto px-4 lg:px-8 text-center relative">
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl text-primary-foreground mb-5">
            Ready to Partner with Synergy Pharma?
          </h2>
          <p className="text-primary-foreground/80 mb-10 max-w-lg mx-auto text-lg">
            Whether you need EU-quality animal health products or toll manufacturing services, we're here to help.
          </p>
          <Link to="/contact">
            <Button size="lg" className="bg-accent text-accent-foreground hover:bg-gold-light font-bold shadow-glow-gold text-base px-10">
              Contact Our Team <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Index;
