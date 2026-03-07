import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Phone, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

const navItems = [
  { label: "Home", path: "/" },
  { label: "About", path: "/about" },
  { label: "Business Lines", path: "/services" },
  { label: "Products", path: "/products" },
  { label: "Partners", path: "/partners" },
  { label: "Contact", path: "/contact" },
];

const Header = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [logoSrc, setLogoSrc] = useState("/sp-logo-transparent.png");
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? "bg-card/95 backdrop-blur-md shadow-card" : "bg-transparent"}`}>
      {/* Accent bar */}
      <div className="h-1 bg-gradient-accent-bar" />
      <div className="container mx-auto flex items-center justify-between h-16 px-4 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          {logoError ? (
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-gradient-cool flex items-center justify-center shrink-0">
              <span className="font-display text-sm md:text-base text-primary-foreground font-bold">SP</span>
            </div>
          ) : (
            <img
              src={logoSrc}
              alt="Synergy Pharma logo"
              className="w-10 h-10 md:w-12 md:h-12 object-contain shrink-0"
              onError={() => {
                if (logoSrc !== "/sp-logo.png") {
                  setLogoSrc("/sp-logo.png");
                } else if (logoSrc !== "/logo.png") {
                  setLogoSrc("/logo.png");
                } else {
                  setLogoError(true);
                }
              }}
            />
          )}
          <div className="flex flex-col leading-none">
            <span className={`font-display text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-teal to-accent`}>SYNERGY</span>
            <span className="font-body text-[10px] font-bold uppercase tracking-[0.3em] text-teal-light">PHARMA</span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-0.5">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-all duration-200 ${
                location.pathname === item.path
                  ? "text-accent-foreground bg-gradient-to-r from-teal to-accent shadow-glow-gold"
                  : "text-foreground/80 hover:text-accent-foreground hover:bg-gradient-to-r hover:from-teal hover:to-accent hover:shadow-glow-gold"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <a href="tel:+923008562221" className={`flex items-center gap-1.5 text-sm transition-colors ${scrolled ? "text-muted-foreground hover:text-foreground" : "text-primary-foreground/70 hover:text-primary-foreground"}`}>
            <Phone className="w-4 h-4" />
            +92 300 8562221
          </a>
          <Link to="/contact">
            <Button className="bg-accent text-accent-foreground hover:bg-gold-light font-semibold shadow-glow-gold text-sm">
              Get in Touch
            </Button>
          </Link>
          <Button asChild variant="secondary" className="text-sm">
            <a href="https://wa.me/923007672221" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4" />
              WhatsApp
            </a>
          </Button>
        </div>

        <button
          className={`lg:hidden p-2 ${scrolled ? "text-foreground" : "text-primary-foreground"}`}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-card border-b border-border animate-fade-in">
          <nav className="container mx-auto px-4 py-4 flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  location.pathname === item.path
                    ? "text-accent-foreground bg-gradient-to-r from-teal to-accent shadow-glow-gold"
                    : "text-foreground/80 hover:text-accent-foreground hover:bg-gradient-to-r hover:from-teal hover:to-accent hover:shadow-glow-gold"
                }`}
              >
                {item.label}
              </Link>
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
