import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Phone, MessageSquare, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FARM_CLUB_NAV } from "@/lib/farmClub/constants";

const navItems = [
  { label: "Home", path: "/" },
  { label: "About", path: "/about" },
  { label: "Business Lines", path: "/services" },
  { label: "Products", path: "/products" },
  { label: "Partners", path: "/partners" },
  { label: "Articles", path: "/articles" },
  { label: "Farm Club", path: "/farm-club" },
  { label: "Contact", path: "/contact" },
];

const isNavActive = (path: string, pathname: string) => {
  if (path === "/farm-club") return pathname.startsWith("/farm-club");
  if (path === "/articles") return pathname === "/articles" || pathname.startsWith("/articles/");
  return pathname === path;
};

const Header = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [farmClubOpen, setFarmClubOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setFarmClubOpen(false);
  }, [location.pathname]);

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-md transition-shadow duration-300 ${scrolled ? "shadow-card" : "border-b border-border"}`}>
      <div className="h-1 bg-gradient-accent-bar" />
      <div className="container mx-auto flex items-center justify-between h-[5.5rem] px-4 lg:px-8">
        <Link to="/" className="flex items-center shrink-0" aria-label="Synergy Pharma home">
          <img
            src="/synergy-logo.png"
            alt="Synergy Pharma"
            className="h-14 md:h-16 w-auto object-contain"
          />
        </Link>

        <nav className="hidden xl:flex items-center gap-0.5 min-w-0">
          {navItems.map((item) => (
            item.path === "/farm-club" ? (
              <div key={item.path} className="relative group">
                <Link
                  to={item.path}
                  className={`px-2.5 xl:px-3 py-2 text-sm font-semibold rounded-lg transition-all duration-200 inline-flex items-center gap-1 whitespace-nowrap ${
                    location.pathname.startsWith("/farm-club")
                      ? "text-primary bg-accent/15"
                      : "text-foreground/80 hover:text-primary hover:bg-muted"
                  }`}
                >
                  {item.label}
                  <ChevronDown className="w-3.5 h-3.5" />
                </Link>
                <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity absolute top-full left-0 pt-2 z-50">
                  <div className="bg-card border border-border rounded-xl shadow-elevated p-2 min-w-[220px]">
                    {FARM_CLUB_NAV.map((sub) => (
                      <Link key={sub.path} to={sub.path} className="block px-3 py-2 text-sm rounded-lg text-foreground/80 hover:bg-muted">
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
            <Link
              key={item.path}
              to={item.path}
              className={`px-2.5 xl:px-3 py-2 text-sm font-semibold rounded-lg transition-all duration-200 whitespace-nowrap ${
                isNavActive(item.path, location.pathname)
                  ? "text-primary bg-accent/15"
                  : "text-foreground/80 hover:text-primary hover:bg-muted"
              }`}
            >
              {item.label}
            </Link>
            )
          ))}
        </nav>

        <div className="hidden xl:flex items-center gap-2 2xl:gap-3 shrink-0">
          <a href="tel:+923008562221" className="hidden min-[1400px]:flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">
            <Phone className="w-4 h-4" />
            +92 300 8562221
          </a>
          <a href="tel:+923008562221" className="min-[1400px]:hidden p-2 text-muted-foreground hover:text-foreground transition-colors" aria-label="Call +92 300 8562221">
            <Phone className="w-4 h-4" />
          </a>
          <Link to="/contact">
            <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold text-sm whitespace-nowrap">
              Get in Touch
            </Button>
          </Link>
          <Button asChild variant="secondary" className="text-sm">
            <a href="https://wa.me/923007672221" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 whitespace-nowrap">
              <MessageSquare className="w-4 h-4" />
              WhatsApp
            </a>
          </Button>
        </div>

        <button
          className="xl:hidden p-2 text-foreground"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="xl:hidden bg-card border-b border-border animate-fade-in max-h-[calc(100vh-5.5rem)] overflow-y-auto">
          <nav className="container mx-auto px-4 py-4 flex flex-col gap-1">
            {navItems.map((item) => (
              <div key={item.path}>
                {item.path === "/farm-club" ? (
                  <div className="flex items-center gap-1">
                    <Link
                      to={item.path}
                      onClick={() => setMobileOpen(false)}
                      className={`flex-1 px-3 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                        isNavActive(item.path, location.pathname)
                          ? "text-primary bg-accent/15"
                          : "text-foreground/80 hover:text-primary hover:bg-muted"
                      }`}
                    >
                      {item.label}
                    </Link>
                    <button
                      type="button"
                      className="p-2 text-foreground"
                      aria-expanded={farmClubOpen}
                      aria-label={farmClubOpen ? "Hide Farm Club pages" : "Show Farm Club pages"}
                      onClick={() => setFarmClubOpen((open) => !open)}
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${farmClubOpen ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                ) : (
                  <Link
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                      isNavActive(item.path, location.pathname)
                        ? "text-primary bg-accent/15"
                        : "text-foreground/80 hover:text-primary hover:bg-muted"
                    }`}
                  >
                    {item.label}
                  </Link>
                )}
                {item.path === "/farm-club" && farmClubOpen && (
                  <div className="ml-3 mb-2 flex flex-col">
                    {FARM_CLUB_NAV.map((sub) => (
                      <Link
                        key={sub.path}
                        to={sub.path}
                        onClick={() => setMobileOpen(false)}
                        className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <a href="tel:+923008562221" className="px-3 py-2.5 text-sm text-muted-foreground">
              <Phone className="w-4 h-4 inline mr-2" />+92 300 8562221
            </a>
            <a href="https://wa.me/923007672221" target="_blank" rel="noopener noreferrer" className="px-3 py-2.5 text-sm text-muted-foreground">
              <MessageSquare className="w-4 h-4 inline mr-2" />WhatsApp: +92 300 7672221
            </a>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
