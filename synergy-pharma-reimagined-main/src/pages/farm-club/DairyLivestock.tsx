import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { FarmClubHero, FarmClubSubnav, WhatsAppButton } from "@/components/farm-club/FarmClubLayout";
import dairyFarm from "@/assets/dairy-farm.jpg";

const DairyLivestock = () => (
  <div className="pt-24 min-h-screen">
    <Seo
      title="Dairy & Livestock Farm Membership | Synergy Farm Club"
      description="Synergy Farm Club for commercial dairy farms, cattle farms, livestock breeders and calf-rearing operations in Pakistan."
      path="/farm-club/dairy-livestock"
    />
    <FarmClubSubnav />
    <FarmClubHero
      eyebrow="Dairy & Livestock Farm Club"
      title="Procurement support for dairy and livestock businesses"
      description="Register commercial dairy farms, cattle farms, breeders and calf-rearing operations for membership and planned animal-health purchasing. Membership does not approve credit. Dairy and livestock credit, where offered, starts with shorter controlled limits."
    />
    <section className="py-16">
      <div className="container mx-auto px-4 lg:px-8 grid lg:grid-cols-2 gap-10 items-center">
        <img src={dairyFarm} alt="Commercial dairy farm barn" className="rounded-2xl w-full h-80 object-cover shadow-card" />
        <div>
          <h2 className="font-display text-3xl mb-4">Who this membership is for</h2>
          <ul className="space-y-2 text-muted-foreground mb-6">
            <li>Commercial dairy farms</li>
            <li>Cattle farms</li>
            <li>Livestock breeders</li>
            <li>Calf-rearing operations</li>
            <li>Commercial livestock businesses</li>
          </ul>
          <p className="text-sm text-muted-foreground mb-6">
            Registration captures herd size, lactating animals and whether the farm is a dairy or breeding operation.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
              <Link to="/farm-club/register?category=dairy_livestock">Register a dairy or livestock farm</Link>
            </Button>
            <WhatsAppButton intent="membership" label="Dairy membership enquiry" />
          </div>
        </div>
      </div>
    </section>
  </div>
);

export default DairyLivestock;
