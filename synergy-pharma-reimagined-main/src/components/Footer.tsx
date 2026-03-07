import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Phone, Mail, Globe, MessageSquare } from "lucide-react";

const Footer = () => {
  const [logoError, setLogoError] = useState(false);
  const [logoSrc, setLogoSrc] = useState("/sp-logo-transparent.png");
  return (
    <footer className="bg-gradient-navy text-primary-foreground">
      {/* Accent bar */}
      <div className="h-1 bg-gradient-accent-bar" />
      <div className="container mx-auto px-4 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <div className="flex items-center gap-2 mb-4">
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
                <span className="font-display text-lg">SYNERGY</span>
                <span className="font-body text-[10px] font-bold uppercase tracking-[0.3em] text-teal-light">PHARMA</span>
              </div>
            </div>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              Pakistan's trusted pharmaceutical and animal health products distributor. EU-sourced quality, local expertise.
            </p>
          </div>

          <div>
            <h4 className="font-body font-bold text-sm mb-4 uppercase tracking-wider text-accent">Quick Links</h4>
            <ul className="space-y-2.5">
              {[
                { label: "About Us", path: "/about" },
                { label: "Business Lines", path: "/services" },
                { label: "Products", path: "/products" },
                { label: "Partners", path: "/partners" },
                { label: "Contact", path: "/contact" },
              ].map((item) => (
                <li key={item.path}>
                  <Link to={item.path} className="text-sm text-primary-foreground/60 hover:text-teal-light transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-body font-bold text-sm mb-4 uppercase tracking-wider text-accent">Products</h4>
            <ul className="space-y-2.5 text-sm text-primary-foreground/60">
              <li>Nutritional Supplements</li>
              <li>Biosecurity Products</li>
              <li>Feed Additives</li>
              <li>Phytobiotics</li>
              <li>Toll Manufacturing</li>
            </ul>
          </div>

          <div>
            <h4 className="font-body font-bold text-sm mb-4 uppercase tracking-wider text-accent">Contact</h4>
            <ul className="space-y-3 text-sm text-primary-foreground/60">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 mt-0.5 text-teal-light shrink-0" />
                <span>B-6, Jinnah Avenue, Eden Valley, Faisalabad</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-teal-light shrink-0" />
                <a href="tel:+923008562221" className="hover:text-teal-light transition-colors">+92 300 8562221</a>
              </li>
              <li className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 text-teal-light shrink-0" />
                <a href="https://wa.me/923007672221" target="_blank" rel="noopener noreferrer" className="hover:text-teal-light transition-colors">WhatsApp: +92 300 7672221</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-teal-light shrink-0" />
                <a href="mailto:info@synergypharma.com.pk" className="hover:text-teal-light transition-colors">info@synergypharma.com.pk</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-teal-light shrink-0" />
                <a href="mailto:synergypharmafsd@gmail.com" className="hover:text-teal-light transition-colors">synergypharmafsd@gmail.com</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-teal-light shrink-0" />
                <a href="https://www.synergypharma.com.pk" className="hover:text-teal-light transition-colors">www.synergypharma.com.pk</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-primary-foreground/10 mt-12 pt-8 text-center text-sm text-primary-foreground/40">
          <p>© {new Date().getFullYear()} Synergy Pharma. All rights reserved. | Established 2008</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
