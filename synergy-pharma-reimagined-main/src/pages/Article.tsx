import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Seo from "@/components/Seo";
import { getArticle, type ArticleBlock } from "@/lib/articles";

export const ArticleBody = ({ blocks }: { blocks: ArticleBlock[] }) => (
  <div className="space-y-5">
    {blocks.map((block, index) => {
      if (block.type === "h2") {
        return (
          <h2 key={index} className="font-display text-2xl text-foreground pt-4">
            {block.text}
          </h2>
        );
      }
      if (block.type === "h3") {
        return (
          <h3 key={index} className="font-display text-xl text-foreground pt-2">
            {block.text}
          </h3>
        );
      }
      if (block.type === "quote") {
        return (
          <blockquote key={index} className="border-l-4 border-accent pl-5 py-1 text-foreground italic leading-relaxed">
            {block.text}
          </blockquote>
        );
      }
      if (block.type === "note") {
        return (
          <p key={index} className="text-sm text-muted-foreground bg-muted rounded-lg px-4 py-3 leading-relaxed">
            {block.text}
          </p>
        );
      }
      if (block.type === "ul") {
        return (
          <ul key={index} className="list-disc pl-5 space-y-1.5 text-muted-foreground leading-relaxed">
            {block.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        );
      }
      if (block.type === "ol") {
        return (
          <ol key={index} className="list-decimal pl-5 space-y-1.5 text-muted-foreground leading-relaxed">
            {block.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        );
      }
      return (
        <p key={index} className="text-muted-foreground leading-relaxed">
          {block.text}
        </p>
      );
    })}
  </div>
);

const Article = () => {
  const { slug } = useParams();
  const article = slug ? getArticle(slug) : undefined;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!article) {
    return (
      <div className="pt-24 min-h-screen flex items-center justify-center">
        <Seo title="Article not found | Synergy Pharma" description="The requested article could not be found." path={`/articles/${slug ?? ""}`} noIndex />
        <div className="text-center px-4">
          <h1 className="font-display text-3xl text-foreground mb-3">Article not found</h1>
          <div className="flex flex-col items-center gap-2">
            <Link to="/articles" className="text-primary font-semibold hover:text-accent">
              Back to articles
            </Link>
            <Link to="/farm-club/knowledge" className="text-sm font-semibold text-secondary hover:text-accent">
              Back to Knowledge Centre
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-24 min-h-screen bg-background">
      <Seo title={`${article.title} | Synergy Pharma`} description={article.summary} path={`/articles/${article.slug}`} />
      <article className="container mx-auto px-4 lg:px-8 py-16 max-w-3xl">
        <div className="flex flex-wrap items-center gap-4 mb-8">
          <Link to="/articles" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-accent">
            <ArrowLeft className="w-4 h-4" />
            All articles
          </Link>
          <Link to="/farm-club/knowledge" className="text-sm font-semibold text-secondary hover:text-accent">
            Knowledge Centre
          </Link>
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent mb-4">{article.publishedLabel}</p>
        <h1 className="font-display text-3xl md:text-4xl text-foreground mb-4">{article.title}</h1>
        <p className="text-foreground font-semibold">Dr. Masud Sadiq Chaudhary</p>
        {article.credentials && <p className="text-sm text-muted-foreground mt-1 mb-8">{article.credentials}</p>}
        <ArticleBody blocks={article.blocks} />
        <div className="mt-12 pt-6 border-t border-border text-sm text-muted-foreground leading-relaxed">
          <p>
            First published by the Pakistan Veterinary Pharmaceuticals Association.{" "}
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:text-accent"
            >
              Read the original on {article.sourceLabel}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </p>
        </div>
      </article>
    </div>
  );
};

export default Article;
