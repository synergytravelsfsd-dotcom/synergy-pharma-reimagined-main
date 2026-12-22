import SectionHeading from "@/components/SectionHeading";
import Seo from "@/components/Seo";
import poultryFarm from "@/assets/poultry-farm.jpg";
import { Link } from "react-router-dom";
import { Users, Award, Heart, Target, Facebook, Globe, BookOpen } from "lucide-react";

const facebookUrl = "https://www.facebook.com/share/1Fdjsx6MvN/?mibextid=wwXIfr";
const profileUrl = "https://dr-masud-chaudhary.vercel.app/";

const leaders = [
  {
    name: "Dr. Masud Sadiq Chaudhary",
    role: "CEO",
    title: "DVM, MBA, MSc Precision in Animal Health. Senior Vice Chairman, Pakistan Veterinary Pharmaceuticals Association (PVPA). Ex-Central Executive Member, Pakistan Poultry Association.",
    color: "from-teal to-teal-light",
    facebookUrl,
    profileUrl,
  },
  { name: "Muhammad Amair Sadiq Chaudhary", role: "Finance Director", title: "Financial Management & Import Procurement", color: "from-accent to-gold-light" },
  { name: "Sobia Chaudhary", role: "HR Director", title: "Recruitment, Training & Vision Enforcement", color: "from-violet to-violet-light" },
  { name: "Muhammad Mashood Sadiq Chaudhary", role: "Marketing Director", title: "Market Strategy & Customer Relations", color: "from-coral to-coral-light" },
];

const values = [
  { icon: Heart, title: "Customer First", desc: "Client feedback shapes our company's future roadmap.", color: "text-coral", bgColor: "bg-coral/10" },
  { icon: Award, title: "Quality Commitment", desc: "EU-sourced products with rigorous quality controls.", color: "text-accent", bgColor: "bg-accent/10" },
  { icon: Target, title: "Innovation", desc: "Introducing market-leading products to save nature and enhance production.", color: "text-teal", bgColor: "bg-teal/10" },
  { icon: Users, title: "Partnership", desc: "Building lasting relationships with global partners and local farmers.", color: "text-violet", bgColor: "bg-violet/10" },
];

const About = () => {
  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="About Synergy Pharma | Animal Health Distributor Pakistan"
        description="Learn about Synergy Pharma, a Faisalabad animal-health company established in 2008, supplying poultry, dairy and livestock businesses across Pakistan."
        path="/about"
      />
      <section className="relative py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-accent/5 rounded-full blur-[120px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">About Us</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">A Family-Owned Legacy in Animal Health</h1>
            <p className="text-primary-foreground/70 text-lg leading-relaxed">
              Established in 2008, Synergy Pharma has grown from a feed additives importer into a multi-faceted pharmaceutical solutions provider serving Pakistan's livestock and poultry industries.
            </p>
          </div>
        </div>
      </section>

      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div>
              <SectionHeading subtitle="Our Story" title="From Humble Beginnings to Industry Leadership" centered={false} />
              <div className="space-y-4 text-muted-foreground text-sm leading-relaxed">
                <p>Synergy Pharma initiated its business operations as an importer of feed additives, which was later extended to a comprehensive distribution network covering nutritional supplements, biosecurity products, and local veterinary medicine.</p>
                <p>Today, we operate across four business lines: import & distribution of EU-sourced products, toll manufacturing of antibiotics, export agency services through our partnership with Elenco Louvavel (Portugal), and official representation for Optifarm UK and AHC Netherlands.</p>
                <p>Our values are rooted in customer satisfaction and persistent quality — the two core aspects that drive every decision we make.</p>
              </div>
            </div>
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-warm opacity-15 rounded-2xl blur-xl" />
              <div className="relative rounded-2xl overflow-hidden shadow-elevated">
                <img src={poultryFarm} alt="Poultry farm operations" className="w-full h-80 object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 bg-muted">
        <div className="container mx-auto px-4 lg:px-8">
          <SectionHeading subtitle="Our Values" title="What Drives Us Forward" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v) => (
              <div key={v.title} className="bg-card rounded-xl p-7 shadow-card border border-border hover:shadow-elevated transition-all duration-300">
                <div className={`w-12 h-12 rounded-xl ${v.bgColor} flex items-center justify-center mb-4`}>
                  <v.icon className={`w-6 h-6 ${v.color}`} />
                </div>
                <h3 className="font-display text-lg text-foreground mb-1">{v.title}</h3>
                <p className="text-sm text-muted-foreground">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <SectionHeading subtitle="Leadership" title="Meet Our Team" description="A dedicated team of professionals driving Synergy Pharma's mission forward." />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {leaders.map((leader) => (
              <div key={leader.name} className={`bg-card rounded-xl overflow-hidden shadow-card border border-border hover:shadow-elevated transition-all duration-300 ${leader.profileUrl ? "md:col-span-2" : ""}`}>
                <div className={`h-2 bg-gradient-to-r ${leader.color}`} />
                <div className="p-6 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                    <Users className="w-7 h-7 text-secondary" />
                  </div>
                  <h3 className="font-display text-lg text-foreground">{leader.name}</h3>
                  <p className="text-sm font-bold text-secondary mb-1">{leader.role}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{leader.title}</p>
                  {(leader.facebookUrl || leader.profileUrl) && (
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
                      {leader.profileUrl && (
                        <a
                          href={leader.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent"
                        >
                          <Globe className="w-4 h-4" />
                          Website
                        </a>
                      )}
                      {leader.profileUrl && (
                        <Link
                          to="/articles"
                          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent"
                        >
                          <BookOpen className="w-4 h-4" />
                          Articles
                        </Link>
                      )}
                      {leader.facebookUrl && (
                        <a
                          href={leader.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent"
                        >
                          <Facebook className="w-4 h-4" />
                          Facebook
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;
