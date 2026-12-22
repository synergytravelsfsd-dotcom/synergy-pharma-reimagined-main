import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Seo from "@/components/Seo";
import { articles } from "@/lib/articles";

const Articles = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Articles by Dr. Masud Sadiq Chaudhary | Synergy Pharma"
        description="Articles by Dr. Masud Sadiq Chaudhary, CEO of Synergy Pharma, on veterinary regulation, antimicrobial stewardship, One Health, and Pakistan's poultry and dairy future."
        path="/articles"
      />
      <section className="relative py-24 bg-gradient-hero overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-accent/5 rounded-full blur-[120px]" />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.25em] text-accent mb-4">Articles</span>
            <h1 className="font-display text-4xl md:text-5xl text-primary-foreground mb-4">Writing by Dr. Masud Sadiq Chaudhary</h1>
            <p className="text-primary-foreground/70 text-lg leading-relaxed">
              Articles first published by the Pakistan Veterinary Pharmaceuticals Association on regulation, antimicrobial stewardship, One Health, and the future of poultry and dairy production.
            </p>
            <Link to="/farm-club/knowledge" className="inline-flex items-center gap-2 mt-6 text-sm font-semibold text-primary-foreground hover:text-accent">
              Open these writings in the Farm Club Knowledge Centre
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="py-20 bg-background">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {articles.map((article) => (
              <article key={article.slug} className="bg-card rounded-xl border border-border shadow-card p-7 flex flex-col">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent mb-3">{article.publishedLabel}</p>
                <h2 className="font-display text-2xl text-foreground mb-3">{article.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed mb-6">{article.summary}</p>
                <Link
                  to={`/articles/${article.slug}`}
                  className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent"
                >
                  Read article
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Articles;
