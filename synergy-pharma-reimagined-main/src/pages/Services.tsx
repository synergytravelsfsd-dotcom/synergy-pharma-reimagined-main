import { Link } from "react-router-dom";
import { ArrowRight, Globe2, Factory, Truck, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import tollManufacturing from "@/assets/toll-manufacturing.jpg";
import biosecurityImg from "@/assets/biosecurity-products.jpg";
import feedImg from "@/assets/feed-additives.jpg";
import euSourcing from "@/assets/eu-sourcing.jpg";
import Seo from "@/components/Seo";

const services = [
  {
    icon: Truck,
    title: "Import & Distribution",
    description: "We import and distribute nutritional supplements, biosecurity products, feed additives, and phytobiotics sourced from certified EU manufacturers across Pakistan.",
    highlights: ["EU-sourced products", "Nationwide distribution", "Cold chain logistics", "Quality assurance at every stage"],
    image: feedImg,
    color: "text-teal",
    bgColor: "bg-teal/10",
    accentColor: "from-teal to-teal-light",
  },
  {
    icon: Factory,
    title: "Toll Manufacturing",
    description: "Our local toll manufacturing capabilities for antibiotics provide pharmaceutical companies with cost-effective, GMP-compliant production services in Pakistan.",
    highlights: ["GMP-compliant facilities", "Antibiotic specialization", "End-to-end production", "Competitive pricing"],
    image: tollManufacturing,
    color: "text-violet",
    bgColor: "bg-violet/10",
    accentColor: "from-violet to-violet-light",
  },
  {
    icon: Globe2,
    title: "Export Agency Services",
    description: "In partnership with Elenco Louvavel (Portugal), we serve as an outsourcing and export agent — connecting South Asian markets to European supply chains.",
    highlights: ["Partnership with Elenco Louvavel", "Access to EU markets", "Export documentation", "Quality compliance"],
    image: euSourcing,
    color: "text-accent",
    bgColor: "bg-accent/10",
    accentColor: "from-accent to-gold-light",
  },
  {
    icon: Shield,
    title: "Official Representation",
    description: "As official representatives of Optifarm UK and AHC Netherlands, we bring world-class animal health products and technologies to the Pakistani market.",
    highlights: ["Optifarm UK portfolio", "AHC Netherlands range", "Technical support", "Market development"],
    image: biosecurityImg,
    color: "text-coral",
    bgColor: "bg-coral/10",
    accentColor: "from-coral to-coral-light",
  },
];

const Services = () => {
  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Business Lines | Synergy Pharma Pakistan"
        description="Import and distribution, toll manufacturing, export agency and official representation services from Synergy Pharma in Pakistan."
        path="/services"
      />
      <section className="relative py-16 md:py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent/5 rounded-full blur-[120px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Business Lines</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">Four Pillars of Pharmaceutical Excellence</h1>
            <p className="text-primary-foreground/70 text-lg">
              Comprehensive solutions spanning import, manufacturing, export, and representation in the animal health sector.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8 space-y-20">
          {services.map((service, i) => (
            <div key={service.title} className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className={i % 2 === 1 ? "lg:order-2" : ""}>
                <div className={`w-14 h-14 rounded-xl ${service.bgColor} flex items-center justify-center mb-5`}>
                  <service.icon className={`w-7 h-7 ${service.color}`} />
                </div>
                <h2 className="font-display text-2xl md:text-3xl text-foreground mb-3">{service.title}</h2>
                <p className="text-muted-foreground leading-relaxed mb-6">{service.description}</p>
                <ul className="grid grid-cols-2 gap-3">
                  {service.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2 text-sm text-foreground">
                      <div className={`w-2 h-2 rounded-full bg-gradient-to-r ${service.accentColor} shrink-0`} />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`relative ${i % 2 === 1 ? "lg:order-1" : ""}`}>
                <div className={`absolute -inset-3 bg-gradient-to-r ${service.accentColor} opacity-15 rounded-2xl blur-xl`} />
                <div className="relative rounded-2xl overflow-hidden shadow-elevated">
                  <div className={`h-1.5 bg-gradient-to-r ${service.accentColor}`} />
                  <img src={service.image} alt={service.title} className="w-full h-72 object-cover" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-16 md:py-20 bg-gradient-vibrant animate-gradient relative overflow-hidden">
        <div className="container mx-auto px-4 lg:px-8 text-center relative">
          <h2 className="font-display text-3xl md:text-4xl text-primary-foreground mb-4">Need a Pharmaceutical Partner?</h2>
          <p className="text-primary-foreground/80 mb-8 max-w-lg mx-auto">Let's discuss how Synergy Pharma can support your business needs.</p>
          <Link to="/contact">
            <Button size="lg" className="bg-accent text-accent-foreground hover:bg-gold-light font-bold shadow-glow-gold">
              Get in Touch <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Services;
