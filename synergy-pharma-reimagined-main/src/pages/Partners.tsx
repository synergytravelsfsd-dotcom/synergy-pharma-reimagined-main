import { ExternalLink, Globe2, Handshake } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";
import euSourcing from "@/assets/eu-sourcing.jpg";
import Seo from "@/components/Seo";

const partners = [
  {
    name: "Elenco Louvavel",
    location: "Portugal",
    website: "www.elencolouvavel.com",
    url: "https://www.elencolouvavel.com",
    relationship: "Export & Outsourcing Partner",
    description: "Elenco Louvavel, Portugal exports Elenco Tox. Synergy Pharma imports and markets Elenco Tox in Pakistan. Synergy Pharma also works with Elenco Louvavel as an outsourcing and export agent.",
    capabilities: ["Elenco Tox export", "Outsourcing and export agency", "Export documentation", "Quality compliance"],
    color: "from-teal to-teal-light",
    iconBg: "bg-teal/10",
    iconColor: "text-teal",
  },
  {
    name: "CEETAL",
    location: "France",
    website: "www.ceetal.com",
    url: "https://www.ceetal.com",
    relationship: "Import & Outsourcing Partner",
    description: "Ceetal Laboratoires CMPC, France manufactures all Nutricet products and all biosecurity products. These products are imported from France and imported and marketed by Synergy Pharma.",
    capabilities: ["Nutricet nutritional supplements", "Biosecurity products", "Manufacture in France", "Import and marketing by Synergy Pharma"],
    color: "from-teal to-teal-light",
    iconBg: "bg-teal/10",
    iconColor: "text-teal",
  },
  {
    name: "Optifarm UK",
    location: "United Kingdom",
    website: "www.optifarm.co.uk",
    url: "https://www.optifarm.co.uk",
    relationship: "Official Representative",
    description: "As the official representatives of Optifarm UK in Pakistan, we bring their cutting-edge animal health technologies and solutions to the local market.",
    capabilities: ["Farm management technology", "Animal health solutions", "Technical advisory", "Product distribution"],
    color: "from-accent to-gold-light",
    iconBg: "bg-accent/10",
    iconColor: "text-accent",
  },
  {
    name: "Majestic Pharma",
    location: "FIEDMC Area, Faisalabad",
    website: "www.majesticpharmapk.com",
    url: "https://majesticpharmapk.com",
    relationship: "Toll Manufacturer",
    description: "Majestic Pharma, Pakistan manufactures Maji-TM 40, Menthromag-B and Teflor 23 Liquid. These products are marketed by Synergy Pharma, Pakistan. Majestic Pharma also provides toll manufacturing for veterinary antibiotics.",
    capabilities: ["Maji-TM 40", "Menthromag-B", "Teflor 23 Liquid", "Toll manufacturing"],
    color: "from-accent to-gold-light",
    iconBg: "bg-accent/10",
    iconColor: "text-accent",
  },
  {
    name: "Inshal Pharmaceuticals",
    location: "Rawat Industrial Zone, Islamabad",
    website: "www.inshalpharma.com",
    url: "https://inshalpharma.com",
    relationship: "Manufacturer",
    description: "Inshal Pharmaceuticals, Pakistan manufactures Teno Flox 50 Liquid and Mag Flush Powder. These products are marketed by Synergy Pharma. Inshal Pharmaceuticals also provides toll manufacturing for veterinary pharmaceuticals.",
    capabilities: ["Teno Flox 50 Liquid", "Mag Flush Powder", "Veterinary pharmaceuticals", "Toll manufacturing"],
    color: "from-violet to-violet-light",
    iconBg: "bg-violet/10",
    iconColor: "text-violet",
  },
  {
    name: "AHC Netherlands",
    location: "Netherlands",
    website: "www.ahcbv.com",
    url: "https://www.ahcbv.com/",
    relationship: "Official Representative",
    description: "Animal Health Concepts (AHC), Netherlands manufactures DigeMax EE and Eucalypsol. Synergy Pharma imports and distributes both products in Pakistan.",
    capabilities: ["DigeMax EE", "Eucalypsol", "Manufacture in the Netherlands", "Import and distribution by Synergy Pharma"],
    color: "from-violet to-violet-light",
    iconBg: "bg-violet/10",
    iconColor: "text-violet",
  },
];

const Partners = () => {
  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Partners | Synergy Pharma Pakistan"
        description="Synergy Pharma partners with European animal-health companies and Pakistani manufacturers for import, export and toll manufacturing."
        path="/partners"
      />
      <section className="relative py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute top-1/2 right-10 w-72 h-72 bg-accent/5 rounded-full blur-[100px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Strategic Alliances</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">Global Partnerships, Local Excellence</h1>
            <p className="text-primary-foreground/70 text-lg">
              Our partnerships with leading European animal health companies ensure access to world-class products and technologies.
            </p>
          </div>
        </div>
      </section>

      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8 space-y-10">
          {partners.map((partner) => (
            <div key={partner.name} className="bg-card rounded-2xl shadow-card border border-border overflow-hidden hover:shadow-elevated transition-all duration-300">
              <div className={`h-2 bg-gradient-to-r ${partner.color}`} />
              <div className="grid grid-cols-1 lg:grid-cols-3">
                <div className="bg-muted/50 p-10 flex flex-col justify-center items-center text-center">
                  <div className={`w-16 h-16 rounded-2xl ${partner.iconBg} flex items-center justify-center mb-5`}>
                    <Handshake className={`w-8 h-8 ${partner.iconColor}`} />
                  </div>
                  <h2 className="font-display text-2xl text-foreground mb-1">{partner.name}</h2>
                  <p className="text-sm text-secondary font-bold uppercase tracking-wider mb-3">{partner.location}</p>
                  <span className="inline-block bg-secondary/10 text-secondary text-xs font-semibold px-4 py-1.5 rounded-full">{partner.relationship}</span>
                  <a
                    href={partner.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 flex items-center gap-1.5 text-sm text-secondary hover:text-teal-light transition-colors font-semibold"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {partner.website}
                  </a>
                </div>
                <div className="lg:col-span-2 p-10">
                  <p className="text-muted-foreground leading-relaxed mb-6">{partner.description}</p>
                  <h4 className="text-sm font-bold text-foreground mb-4 uppercase tracking-wider">Key Capabilities</h4>
                  <ul className="grid grid-cols-2 gap-3">
                    {partner.capabilities.map((c) => (
                      <li key={c} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                        <div className={`w-2 h-2 rounded-full bg-gradient-to-r ${partner.color} shrink-0`} />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-24 bg-muted">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div>
              <SectionHeading
                subtitle="EU Sourcing"
                title="Why European Quality Matters"
                description="European pharmaceutical and animal health products are manufactured under the strictest quality and safety regulations globally. By partnering with EU-based companies, Synergy Pharma ensures every product meets the highest international standards."
                centered={false}
              />
            </div>
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-cool opacity-15 rounded-2xl blur-xl" />
              <div className="relative rounded-2xl overflow-hidden shadow-elevated">
                <img src={euSourcing} alt="European quality standards" className="w-full h-72 object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Partners;
