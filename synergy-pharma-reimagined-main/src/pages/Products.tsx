import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Pill, ShieldCheck, Wheat, Leaf, Factory, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import biosecurityImg from "@/assets/biosecurity-products.jpg";
import feedImg from "@/assets/feed-additives.jpg";
import tollImg from "@/assets/toll-manufacturing.jpg";
import poultryImg from "@/assets/poultry-farm.jpg";
import Seo from "@/components/Seo";
import { catalogueCategories, categorySupplyNotes, productsInCategory, type CatalogueCategoryId } from "@/lib/productCatalogue";

const categories = [
  {
    id: "nutritional-supplements" as CatalogueCategoryId,
    icon: Pill,
    title: "Nutritional Supplements",
    description: "Vitamins, minerals, electrolytes and specialty nutrients for livestock and poultry.",
    features: ["Vitamin premixes", "Mineral supplements", "Amino acid complexes", "Electrolyte solutions"],
    image: feedImg,
    color: "text-teal",
    bgColor: "bg-teal/10",
    accentColor: "from-teal to-teal-light",
  },
  {
    id: "biosecurity" as CatalogueCategoryId,
    icon: ShieldCheck,
    title: "Biosecurity Products",
    description: "Disinfectants, sanitizers and drinking-water hygiene products for poultry and livestock farms.",
    features: ["Farm disinfectants", "Water sanitizers", "Footbath solutions", "Surface decontaminants"],
    image: biosecurityImg,
    color: "text-sky",
    bgColor: "bg-sky/10",
    accentColor: "from-sky to-sky-light",
  },
  {
    id: "feed-additives" as CatalogueCategoryId,
    icon: Wheat,
    title: "Feed Additives",
    description: "Mycotoxin binders and related feed products used in poultry and livestock nutrition.",
    features: ["Probiotics & prebiotics", "Enzymes", "Organic acids", "Mycotoxin binders"],
    image: poultryImg,
    color: "text-accent",
    bgColor: "bg-accent/10",
    accentColor: "from-accent to-gold-light",
  },
  {
    id: "phytobiotics" as CatalogueCategoryId,
    icon: Leaf,
    title: "Phytobiotics",
    description: "Plant-derived products used as part of poultry and livestock health programmes.",
    features: ["Essential oils", "Plant extracts", "Herbal formulations", "Natural growth promoters"],
    image: feedImg,
    color: "text-teal",
    bgColor: "bg-teal/10",
    accentColor: "from-teal to-sky",
  },
  {
    id: "toll" as const,
    icon: Factory,
    title: "Toll Manufactured Antibiotics",
    description: "Locally manufactured antibiotics produced under GMP conditions for pharmaceutical companies in Pakistan.",
    features: ["Injectable formulations", "Oral preparations", "Custom formulations", "Bulk & retail packaging"],
    image: tollImg,
    color: "text-violet",
    bgColor: "bg-violet/10",
    accentColor: "from-violet to-violet-light",
  },
];

const Products = () => {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
      return;
    }
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash]);

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Animal Health Products | Synergy Pharma Pakistan"
        description="Synergy Pharma poultry and livestock products classified as nutritional supplements, biosecurity products, feed additives, phytobiotics and veterinary medicines."
        path="/products"
      />
      <section className="relative py-16 md:py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-teal/5 rounded-full blur-[100px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Product Portfolio</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">EU-Quality Products for Animal Health</h1>
            <p className="text-primary-foreground/70 text-lg">Products are grouped by the Synergy Pharma classification. Prices and current availability are confirmed on request.</p>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {categories.map((cat) => (
              <a key={cat.title} href={cat.id === "toll" ? "#toll-manufacturing" : `#${cat.id}`} className="bg-card rounded-xl overflow-hidden shadow-card border border-border group hover:shadow-elevated transition-all duration-300">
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
              </a>
            ))}
          </div>
        </div>
      </section>

      {catalogueCategories.map((category) => {
        const products = productsInCategory(category.id);
        return (
          <section key={category.id} id={category.id} className="py-14 border-t border-border bg-background scroll-mt-28">
            <div className="container mx-auto px-4 lg:px-8">
              <div className="flex items-center gap-3 mb-8">
                {category.id === "veterinary-medicines" && <Stethoscope className="w-6 h-6 text-primary" />}
                <div>
                  <h2 className="font-display text-3xl text-foreground">{category.title}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{products.length} {products.length === 1 ? "product" : "products"}. Pack sizes are taken from the supplied labels.</p>
                  <p className="text-sm text-foreground mt-3 max-w-3xl">{categorySupplyNotes[category.id]}</p>
                </div>
              </div>
              {category.id === "veterinary-medicines" && (
                <p className="text-sm text-muted-foreground mb-6 max-w-3xl">These packs are labelled for veterinary use. Use them only as directed by a veterinarian. They are listed separately from the toll-manufacturing service.</p>
              )}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <article key={product.name} className="bg-card border border-border rounded-xl overflow-hidden shadow-card">
                    <div className="bg-muted h-64 flex items-center justify-center p-3">
                      <img src={product.imagePath} alt={product.name} className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="p-5">
                      <h3 className="font-display text-xl text-foreground mb-2">{product.name}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{product.description}</p>
                      <p className="text-sm text-foreground mb-2">{product.supplyStatement}</p>
                      <p className="text-sm">Pack: {product.packSize}</p>
                      <p className="text-sm text-muted-foreground mt-1">Price and availability on request</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );
      })}

      <section id="toll-manufacturing" className="py-14 border-t border-border bg-muted scroll-mt-28">
        <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
          <h2 className="font-display text-3xl text-foreground mb-3">Toll Manufactured Antibiotics</h2>
          <p className="text-muted-foreground">This classification is the toll-manufacturing service for pharmaceutical companies. Marketed veterinary packs are listed under Veterinary Medicines.</p>
        </div>
      </section>

      <section className="py-20 bg-background">
        <div className="container mx-auto px-4 lg:px-8 text-center">
          <h2 className="font-display text-3xl text-foreground mb-4">Looking for Specific Products?</h2>
          <p className="text-muted-foreground mb-8 max-w-lg mx-auto">Contact us for current availability, pricing, and technical specifications.</p>
          <Link to="/contact">
            <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-bold shadow-glow-gold">
              Request Product Catalog <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      <section className="py-10 border-t border-border bg-muted">
        <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
          <h2 className="font-display text-xl text-foreground mb-3">Product picture disclaimer</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The product pictures on this page are AI-generated illustrations intended to give an idea of the packaging. The original product, label, pack size marking, and appearance may differ from these pictures. Please rely on the physical pack, the approved label, and confirmation from Synergy Pharma for the current product. These images are for illustration only and are not a substitute for the registered product artwork or veterinary directions.
          </p>
        </div>
      </section>
    </div>
  );
};

export default Products;
