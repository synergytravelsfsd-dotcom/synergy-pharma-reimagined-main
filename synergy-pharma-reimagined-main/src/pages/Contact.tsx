import { MapPin, Phone, Mail, Globe, Clock, MessageSquare, ArrowRight, CheckCircle2, AlertTriangle, Facebook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import Seo from "@/components/Seo";

const contactItems = [
  { icon: MapPin, label: "Head Office", value: "B-6, Jinnah Avenue, Eden Valley, Faisalabad", color: "text-teal", bgColor: "bg-teal/10" },
  { icon: Phone, label: "Phone", value: "+92 300 8562221", href: "tel:+923008562221", color: "text-accent", bgColor: "bg-accent/10" },
  { icon: Phone, label: "Mobile", value: "+92 300 8562221, +92 300 7672221", color: "text-secondary", bgColor: "bg-secondary/10" },
  { icon: Mail, label: "Email", value: "info@synergypharma.com.pk", href: "mailto:info@synergypharma.com.pk", color: "text-violet", bgColor: "bg-violet/10" },
  { icon: Mail, label: "Email (Faisalabad)", value: "synergypharmafsd@gmail.com", href: "mailto:synergypharmafsd@gmail.com", color: "text-violet", bgColor: "bg-violet/10" },
  { icon: Globe, label: "Website", value: "www.synergypharma.com.pk", href: "https://www.synergypharma.com.pk", color: "text-sky", bgColor: "bg-sky/10" },
  { icon: Facebook, label: "Facebook", value: "Facebook", href: "https://www.facebook.com/share/1Fdjsx6MvN/?mibextid=wwXIfr", color: "text-accent", bgColor: "bg-accent/10" },
  { icon: Globe, label: "Dr. Masud Sadiq Chaudhary", value: "dr-masud-chaudhary.vercel.app", href: "https://dr-masud-chaudhary.vercel.app/", color: "text-sky", bgColor: "bg-sky/10" },
  { icon: Clock, label: "Business Hours", value: "Mon–Sat: 9:00 AM – 6:00 PM (PKT)", color: "text-coral", bgColor: "bg-coral/10" },
  { icon: MessageSquare, label: "WhatsApp", value: "+92 300 7672221", href: "https://wa.me/923007672221", color: "text-accent", bgColor: "bg-accent/10" },
];

const Contact = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Contact Synergy Pharma | Faisalabad, Pakistan"
        description="Contact Synergy Pharma in Faisalabad for animal-health products, technical support, partnerships and Farm Club enquiries."
        path="/contact"
      />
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
                      <a href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined} className="text-sm text-muted-foreground hover:text-secondary transition-colors">{item.value}</a>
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
                {success && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg bg-teal/10 text-teal p-3 text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    Message sent. We will contact you shortly.
                  </div>
                )}
                {error && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg bg-coral/10 text-coral p-3 text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    {error}
                  </div>
                )}
                <form
                  className="space-y-5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError("");
                    setSuccess(false);
                    if (!name || !email || !subject || !message) {
                      setError("Please fill required fields.");
                      return;
                    }
                    setLoading(true);
                    try {
                      if (import.meta.env.PROD) {
                        const response = await fetch("/contact.php", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ name, email, company, phone, subject, message }),
                        });
                        const result = await response.json().catch(() => ({ success: false }));
                        if (!response.ok || !result.success) {
                          setError(result.error || "The message could not be sent. Please try WhatsApp or email.");
                          return;
                        }
                      }
                      const waText = encodeURIComponent(
                        `New inquiry from ${name} (${email}${phone ? ", " + phone : ""}${company ? ", " + company : ""})\nSubject: ${subject}\n\n${message}`,
                      );
                      window.open(`https://wa.me/923007672221?text=${waText}`, "_blank", "noopener,noreferrer");
                      setSuccess(true);
                      setName("");
                      setEmail("");
                      setCompany("");
                      setPhone("");
                      setSubject("");
                      setMessage("");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "An error occurred.");
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="text-sm font-semibold text-foreground mb-1.5 block">Full Name</label>
                      <Input id="contact-name" placeholder="Your name" className="rounded-lg" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="text-sm font-semibold text-foreground mb-1.5 block">Email</label>
                      <Input id="contact-email" type="email" placeholder="your@email.com" className="rounded-lg" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-company" className="text-sm font-semibold text-foreground mb-1.5 block">Company</label>
                      <Input id="contact-company" placeholder="Company name" className="rounded-lg" value={company} onChange={(e) => setCompany(e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="contact-phone" className="text-sm font-semibold text-foreground mb-1.5 block">Phone</label>
                      <Input id="contact-phone" placeholder="+92 xxx xxxxxxx" className="rounded-lg" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="contact-subject" className="text-sm font-semibold text-foreground mb-1.5 block">Subject</label>
                    <Input id="contact-subject" placeholder="Product inquiry, partnership, toll manufacturing..." className="rounded-lg" value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="contact-message" className="text-sm font-semibold text-foreground mb-1.5 block">Message</label>
                    <Textarea id="contact-message" placeholder="Tell us about your requirements..." rows={5} className="rounded-lg" value={message} onChange={(e) => setMessage(e.target.value)} />
                  </div>
                  <Button type="submit" size="lg" className="w-full bg-accent text-accent-foreground hover:bg-gold-light font-bold shadow-glow-gold disabled:opacity-60" disabled={loading}>
                    {loading ? "Sending..." : "Send Message"} <ArrowRight className="w-4 h-4 ml-2" />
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
