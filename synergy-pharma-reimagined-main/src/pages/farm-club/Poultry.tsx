import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { FarmClubHero, FarmClubSubnav, WhatsAppButton } from "@/components/farm-club/FarmClubLayout";
import poultryFarm from "@/assets/poultry-farm.jpg";

const Poultry = () => (
  <div className="pt-24 min-h-screen">
    <Seo
      title="Poultry Farm Membership | Synergy Farm Club Pakistan"
      description="Synergy Farm Club for broiler, layer, breeder farms and poultry integrators seeking imported animal-health products and technical support in Pakistan."
      path="/farm-club/poultry"
    />
    <FarmClubSubnav />
    <FarmClubHero
      eyebrow="Poultry Farm Club"
      title="Procurement support for commercial poultry farms"
      description="Register broiler, layer, breeder, integrator and commercial poultry operations for membership, product announcements and future import reservations."
    />
    <section className="py-16">
      <div className="container mx-auto px-4 lg:px-8 grid lg:grid-cols-2 gap-10 items-center">
        <img src={poultryFarm} alt="Commercial poultry farm housing" className="rounded-2xl w-full h-80 object-cover shadow-card" />
        <div>
          <h2 className="font-display text-3xl mb-4">Who this membership is for</h2>
          <ul className="space-y-2 text-muted-foreground mb-6">
            <li>Broiler farms</li>
            <li>Layer farms</li>
            <li>Breeder farms</li>
            <li>Poultry integrators</li>
            <li>Commercial poultry businesses</li>
          </ul>
          <p className="text-sm text-muted-foreground mb-6">
            Registration captures flock type, bird numbers, cycle pattern and integration status so Synergy can plan supply conversations around your production system. Membership does not approve 60-day credit. Approved poultry credit, where offered, uses a written limit and a repayment date counted from product delivery. A flock result does not cancel an invoice.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
              <Link to="/farm-club/register?category=poultry">Register a poultry farm</Link>
            </Button>
            <WhatsAppButton intent="membership" label="Poultry membership enquiry" />
          </div>
        </div>
      </div>
    </section>
  </div>
);

export default Poultry;
