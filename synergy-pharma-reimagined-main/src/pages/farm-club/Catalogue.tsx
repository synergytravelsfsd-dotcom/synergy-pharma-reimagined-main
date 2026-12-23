import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { EmptyCampaignState, FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";
import { farmClubApi } from "@/lib/farmClub/api";
import { formatPkr } from "@/lib/farmClub/money";
import type { FarmProduct } from "@/lib/farmClub/types";
import { supplyStatementFor } from "@/lib/productCatalogue";

const Catalogue = () => {
  const [products, setProducts] = useState<FarmProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    farmClubApi.products().then((result) => {
      setLoading(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setProducts(result.data.products as FarmProduct[]);
    });
  }, []);

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Farm Club Product Catalogue | Synergy Pharma"
        description="Approved Farm Club products with published farmer prices. Trader and distributor prices are not shown."
        path="/farm-club/catalogue"
      />
      <FarmClubSubnav />
      <FarmClubHero
        eyebrow="Product Catalogue"
        title="Approved Farm Club products"
        description="This catalogue lists only products that Synergy has marked as regulatorily approved. Published prices are farmer prices from the list effective 15 December 2026. Prices can change without prior notice."
      />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8">
          {loading && <p className="text-muted-foreground">Loading approved products...</p>}
          {error && <p className="text-destructive">{error}</p>}
          {!loading && !error && products.length === 0 && (
            <div className="max-w-3xl mx-auto">
              <EmptyCampaignState
                title="No approved catalogue products are published yet"
                description="Synergy will add products here after regulatory review. Contact the team if you need current product guidance."
                intent="availability"
              />
            </div>
          )}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((product) => (
              <article key={product.id} className="bg-card border border-border rounded-xl p-5 shadow-card">
                {product.imagePath && <img src={product.imagePath} alt={product.name} className="h-48 w-full object-contain rounded-lg mb-3 bg-muted" />}
                <h2 className="font-display text-xl mb-2">{product.name}</h2>
                {product.category && <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">{product.category.replace(/-/g, " ")}</p>}
                <p className="text-sm text-muted-foreground mb-3">{product.description}</p>
                {supplyStatementFor(product.name) && <p className="text-sm mb-2">{supplyStatementFor(product.name)}</p>}
                <p className="text-sm">Manufacturer: {product.manufacturerName || "To be confirmed"}</p>
                <p className="text-sm">Origin: {product.countryOfOrigin || "To be confirmed"}</p>
                <p className="text-sm">Available packs: {product.packSize || "To be confirmed"}</p>
                {product.pricePackSize && product.pricePackSize !== product.packSize && (
                  <p className="text-sm">Priced packing: {product.pricePackSize}</p>
                )}
                <p className="text-sm">Availability: {product.availability === "available" ? "Published as available" : "Not currently listed as available"}</p>
                {product.unitPricePkr != null && (
                  <p className="text-sm font-semibold mt-2">
                    Farmer price{product.pricePackSize ? ` (${product.pricePackSize})` : ""}: {formatPkr(product.unitPricePkr)}
                  </p>
                )}
                <Button asChild variant="outline" size="sm" className="mt-4">
                  <Link to="/farm-club/pre-book">View booking campaigns</Link>
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Catalogue;
