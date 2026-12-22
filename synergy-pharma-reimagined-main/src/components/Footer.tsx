import { Link } from "react-router-dom";
import { MapPin, Phone, Mail, Globe, MessageSquare, Facebook } from "lucide-react";

const Footer = () => {
  return (
    <footer className="bg-gradient-navy text-primary-foreground">
      <div className="h-1 bg-gradient-accent-bar" />
      <div className="container mx-auto px-4 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <div className="inline-flex bg-white rounded-md px-3 py-2 mb-4">
              <img
                src="/synergy-logo.png"
                alt="Synergy Pharma"
                className="h-[4.5rem] w-auto object-contain"
              />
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
                { label: "Articles", path: "/articles" },
                { label: "Farm Club", path: "/farm-club" },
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
              {[
                { label: "Nutritional Supplements", hash: "nutritional-supplements" },
                { label: "Biosecurity Products", hash: "biosecurity" },
                { label: "Feed Additives", hash: "feed-additives" },
                { label: "Phytobiotics", hash: "phytobiotics" },
                { label: "Toll Manufacturing", hash: "toll-manufacturing" },
              ].map((item) => (
                <li key={item.hash}>
                  <Link to={`/products#${item.hash}`} className="hover:text-teal-light transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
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
              <li className="flex items-center gap-2.5">
                <Facebook className="w-4 h-4 text-teal-light shrink-0" />
                <a href="https://www.facebook.com/share/1Fdjsx6MvN/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer" className="hover:text-teal-light transition-colors">Facebook</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-teal-light shrink-0" />
                <a href="https://dr-masud-chaudhary.vercel.app/" target="_blank" rel="noopener noreferrer" className="hover:text-teal-light transition-colors">Dr. Masud Sadiq Chaudhary</a>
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
