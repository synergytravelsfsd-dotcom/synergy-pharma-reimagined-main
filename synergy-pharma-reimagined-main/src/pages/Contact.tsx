import { MapPin, Phone, Mail, Globe, Clock, MessageSquare, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const contactItems = [
  { icon: MapPin, label: "Head Office", value: "B-6, Jinnah Avenue, Eden Valley, Faisalabad", color: "text-teal", bgColor: "bg-teal/10" },
  { icon: Phone, label: "Phone", value: "+92 300 8562221", href: "tel:+923008562221", color: "text-accent", bgColor: "bg-accent/10" },
  { icon: Phone, label: "Mobile", value: "+92 300 8562221, +92 300 7672221", color: "text-secondary", bgColor: "bg-secondary/10" },
  { icon: Mail, label: "Email", value: "info@synergypharma.com.pk", href: "mailto:info@synergypharma.com.pk", color: "text-violet", bgColor: "bg-violet/10" },
  { icon: Mail, label: "Email (Faisalabad)", value: "synergypharmafsd@gmail.com", href: "mailto:synergypharmafsd@gmail.com", color: "text-violet", bgColor: "bg-violet/10" },
  { icon: Globe, label: "Website", value: "www.synergypharma.com.pk", href: "https://www.synergypharma.com.pk", color: "text-sky", bgColor: "bg-sky/10" },
  { icon: Clock, label: "Business Hours", value: "Mon–Sat: 9:00 AM – 6:00 PM (PKT)", color: "text-coral", bgColor: "bg-coral/10" },
  { icon: MessageSquare, label: "WhatsApp", value: "+92 300 7672221", href: "https://wa.me/923007672221", color: "text-accent", bgColor: "bg-accent/10" },
];

const Contact = () => {
  return (
    <div className="pt-16 min-h-screen">
      <section className="relative py-16 md:py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute bottom-0 right-20 w-80 h-80 bg-accent/5 rounded-full blur-[100px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Get in Touch</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">Contact Synergy Pharma</h1>
            <p className="text-primary-foreground/70 text-lg">
              Ready to discuss your pharmaceutical needs? Our team is here to help with product inquiries, partnership opportunities, and technical support.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            <div className="space-y-5">
              <h3 className="font-display text-2xl text-foreground mb-2">Contact Information</h3>
              {contactItems.map((item) => (
                <div key={item.label} className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl ${item.bgColor} flex items-center justify-center shrink-0`}>
                    <item.icon className={`w-5 h-5 ${item.color}`} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground mb-0.5">{item.label}</h4>
                    {item.href ? (
                      <a href={item.href} className="text-sm text-muted-foreground hover:text-secondary transition-colors">{item.value}</a>
                    ) : (
                      <p className="text-sm text-muted-foreground">{item.value}</p>
                    )}
                  </div>
                </div>
              ))}

              <div className="p-5 bg-gradient-cool rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare className="w-4 h-4 text-primary-foreground" />
                  <h4 className="text-sm font-bold text-primary-foreground">Quick Response Team</h4>
                </div>
                <p className="text-xs text-primary-foreground/80">Available for urgent farm consultations, diagnostics, and product delivery. All calls to our office are treated with priority.</p>
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-card rounded-2xl p-8 shadow-elevated border border-border">
                <h3 className="font-display text-2xl text-foreground mb-6">Send Us a Message</h3>
                <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-semibold text-foreground mb-1.5 block">Full Name</label>
                      <Input placeholder="Your name" className="rounded-lg" />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-foreground mb-1.5 block">Email</label>
                      <Input type="email" placeholder="your@email.com" className="rounded-lg" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-semibold text-foreground mb-1.5 block">Company</label>
                      <Input placeholder="Company name" className="rounded-lg" />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-foreground mb-1.5 block">Phone</label>
                      <Input placeholder="+92 xxx xxxxxxx" className="rounded-lg" />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-foreground mb-1.5 block">Subject</label>
                    <Input placeholder="Product inquiry, partnership, toll manufacturing..." className="rounded-lg" />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-foreground mb-1.5 block">Message</label>
                    <Textarea placeholder="Tell us about your requirements..." rows={5} className="rounded-lg" />
                  </div>
                  <Button type="submit" size="lg" className="w-full bg-accent text-accent-foreground hover:bg-gold-light font-bold shadow-glow-gold">
                    Send Message <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Contact;
