import { Link } from "react-router-dom";
import { ArrowRight, Pill, ShieldCheck, Wheat, Leaf, Factory } from "lucide-react";
import { Button } from "@/components/ui/button";
import biosecurityImg from "@/assets/biosecurity-products.jpg";
import feedImg from "@/assets/feed-additives.jpg";
import tollImg from "@/assets/toll-manufacturing.jpg";
import poultryImg from "@/assets/poultry-farm.jpg";

const categories = [
  {
    icon: Pill,
    title: "Nutritional Supplements",
    description: "Comprehensive range of vitamins, minerals, amino acids, and specialty nutrients for livestock and poultry health optimization.",
    features: ["Vitamin premixes", "Mineral supplements", "Amino acid complexes", "Electrolyte solutions"],
    image: feedImg,
    color: "text-teal",
    bgColor: "bg-teal/10",
    accentColor: "from-teal to-teal-light",
  },
  {
    icon: ShieldCheck,
    title: "Biosecurity Products",
    description: "Professional-grade disinfectants, sanitizers, and biosecurity solutions for modern poultry and livestock operations.",
    features: ["Farm disinfectants", "Water sanitizers", "Footbath solutions", "Surface decontaminants"],
    image: biosecurityImg,
    color: "text-sky",
    bgColor: "bg-sky/10",
    accentColor: "from-sky to-sky-light",
  },
  {
    icon: Wheat,
    title: "Feed Additives",
    description: "Performance-enhancing feed additives that improve feed conversion and promote gut health without reliance on antibiotics.",
    features: ["Probiotics & prebiotics", "Enzymes", "Organic acids", "Mycotoxin binders"],
    image: poultryImg,
    color: "text-accent",
    bgColor: "bg-accent/10",
    accentColor: "from-accent to-gold-light",
  },
  {
    icon: Leaf,
    title: "Phytobiotics",
    description: "Plant-derived bioactive compounds that serve as natural alternatives to antibiotics, supporting immune function.",
    features: ["Essential oils", "Plant extracts", "Herbal formulations", "Natural growth promoters"],
    image: feedImg,
    color: "text-teal",
    bgColor: "bg-teal/10",
    accentColor: "from-teal to-sky",
  },
  {
    icon: Factory,
    title: "Toll Manufactured Antibiotics",
    description: "Locally manufactured antibiotics produced under strict GMP conditions for pharmaceutical companies in Pakistan.",
    features: ["Injectable formulations", "Oral preparations", "Custom formulations", "Bulk & retail packaging"],
    image: tollImg,
    color: "text-violet",
    bgColor: "bg-violet/10",
    accentColor: "from-violet to-violet-light",
  },
];

const Products = () => {
  return (
    <div className="pt-16 min-h-screen">
      <section className="relative py-16 md:py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-teal/5 rounded-full blur-[100px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Product Portfolio</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">EU-Quality Products for Animal Health</h1>
            <p className="text-primary-foreground/70 text-lg">Five comprehensive product categories for modern livestock and poultry farming.</p>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {categories.map((cat) => (
              <div key={cat.title} className="bg-card rounded-xl overflow-hidden shadow-card border border-border group hover:shadow-elevated transition-all duration-300">
                <div className="relative h-48 overflow-hidden">
                  <img src={cat.image} alt={cat.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className={`absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r ${cat.accentColor}`} />
                </div>
                <div className="p-7">
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`w-10 h-10 rounded-lg ${cat.bgColor} flex items-center justify-center`}>
                      <cat.icon className={`w-5 h-5 ${cat.color}`} />
                    </div>
                    <h3 className="font-display text-lg text-foreground">{cat.title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-5">{cat.description}</p>
                  <ul className="grid grid-cols-2 gap-2">
                    {cat.features.map((f) => (
                      <li key={f} className="text-xs text-foreground/70 flex items-center gap-1.5">
                        <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-r ${cat.accentColor} shrink-0`} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-muted">
        <div className="container mx-auto px-4 lg:px-8 text-center">
          <h2 className="font-display text-3xl text-foreground mb-4">Looking for Specific Products?</h2>
          <p className="text-muted-foreground mb-8 max-w-lg mx-auto">Contact us for detailed product catalogs, pricing, and technical specifications.</p>
          <Link to="/contact">
            <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-bold shadow-glow-gold">
              Request Product Catalog <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Products;
