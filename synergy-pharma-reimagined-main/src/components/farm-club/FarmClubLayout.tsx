import { Link, useLocation } from "react-router-dom";
import { FARM_CLUB_NAV } from "@/lib/farmClub/constants";
import { farmClubWhatsAppUrl, type WhatsAppIntent } from "@/lib/farmClub/whatsapp";
import { farmClubApi } from "@/lib/farmClub/api";
import { Button } from "@/components/ui/button";
import { MessageSquare } from "lucide-react";

export function FarmClubSubnav() {
  const location = useLocation();
  return (
    <div className="border-b border-border bg-card/90 backdrop-blur sticky top-24 z-40">
      <div className="relative">
      <div className="container mx-auto px-4 lg:px-8 py-3 flex gap-2 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]">
        {FARM_CLUB_NAV.map((item) => {
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                active ? "bg-secondary text-secondary-foreground" : "bg-muted text-foreground/80 hover:bg-secondary/15"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        <Link
          to="/farm-club/login"
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${
            location.pathname.startsWith("/farm-club/dashboard") || location.pathname === "/farm-club/login"
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground/80"
          }`}
        >
          Member Login
        </Link>
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent md:hidden" />
      </div>
    </div>
  );
}

export function FarmClubHero({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="relative py-16 md:py-20 bg-gradient-hero overflow-hidden">
      <div className="container mx-auto px-4 lg:px-8 relative">
        <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">{eyebrow}</span>
        <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4 max-w-3xl">{title}</h1>
        <p className="text-primary-foreground/75 text-lg max-w-2xl leading-relaxed">{description}</p>
      </div>
    </section>
  );
}

export function WhatsAppButton({ intent, label }: { intent: WhatsAppIntent; label: string }) {
  return (
    <Button asChild variant="secondary" className="font-semibold">
      <a
        href={farmClubWhatsAppUrl(intent)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => { farmClubApi.trackEvent({ eventType: "whatsapp_click", path: window.location.pathname }); }}
      >
        <MessageSquare className="w-4 h-4" />
        {label}
      </a>
    </Button>
  );
}

export function EmptyCampaignState({
  title,
  description,
  intent,
}: {
  title: string;
  description: string;
  intent: WhatsAppIntent;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-8 shadow-card text-center">
      <h2 className="font-display text-2xl text-foreground mb-3">{title}</h2>
      <p className="text-muted-foreground max-w-xl mx-auto mb-6">{description}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <WhatsAppButton intent={intent} label="Enquire on WhatsApp" />
        <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold">
          <Link to="/farm-club/register">Register Your Farm</Link>
        </Button>
      </div>
    </div>
  );
}
