import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Seo from "@/components/Seo";
import { EmptyCampaignState, FarmClubHero, FarmClubSubnav } from "@/components/farm-club/FarmClubLayout";
import { farmClubApi } from "@/lib/farmClub/api";
import { KNOWLEDGE_CATEGORIES } from "@/lib/farmClub/knowledge";
import { articles as publishedWritings, getArticle } from "@/lib/articles";
import { ArticleBody } from "@/pages/Article";

type Article = {
  slug: string;
  title: string;
  category: string;
  format: string;
  contentKind: string;
  summary: string;
  body: string;
  mediaUrl?: string | null;
  reviewerName?: string | null;
  reviewerQualification?: string | null;
};

export const KnowledgeCentre = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    farmClubApi.knowledge().then((result) => {
      setLoading(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setArticles(result.data.articles as Article[]);
    });
  }, []);

  const visible = category ? articles.filter((article) => article.category === category) : articles;

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title="Farm Club Knowledge Centre | Synergy Pharma"
        description="Published writings by Dr. Masud Sadiq Chaudhary and Farm Club technical guidance after veterinary review."
        path="/farm-club/knowledge"
      />
      <FarmClubSubnav />
      <FarmClubHero
        eyebrow="Knowledge Centre"
        title="Farm health and procurement guidance"
        description="Published writings by Dr. Masud Sadiq Chaudhary appear here. Farm Club technical articles stay unpublished until a qualified veterinary reviewer is recorded."
      />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8 space-y-10">
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent mb-2">Writing</p>
              <h2 className="font-display text-3xl">Articles by Dr. Masud Sadiq Chaudhary</h2>
              <p className="text-sm text-muted-foreground mt-2 max-w-2xl">These articles were first published by the Pakistan Veterinary Pharmaceuticals Association. They are writings, not Farm Club technical drafts.</p>
              <Link to="/articles" className="inline-block mt-3 text-sm font-semibold text-secondary">View the articles page →</Link>
            </div>
            <div className="grid md:grid-cols-2 gap-5">
              {publishedWritings.map((article) => (
                <Link key={article.slug} to={`/farm-club/knowledge/${article.slug}`} className="bg-card border border-border rounded-xl p-5 shadow-card">
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary">{article.publishedLabel} · {article.sourceLabel}</p>
                  <h3 className="font-display text-2xl mt-2 mb-2">{article.title}</h3>
                  <p className="text-sm text-muted-foreground">{article.summary}</p>
                  <p className="text-xs font-semibold text-secondary mt-3">Read article</p>
                </Link>
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent mb-2">Farm Club guidance</p>
              <h2 className="font-display text-3xl">Reviewed technical articles</h2>
            </div>
            <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {KNOWLEDGE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            {loading && <p className="text-muted-foreground">Loading published guidance...</p>}
            {error && <p className="text-sm text-destructive">{error}</p>}
            {!loading && !error && visible.length === 0 && (
              <EmptyCampaignState
                title="No reviewed knowledge articles are published yet"
                description="Synergy will publish technical guidance here only after veterinary review. No placeholder articles are shown."
                intent="technical"
              />
            )}
            <div className="grid md:grid-cols-2 gap-5">
              {visible.map((article) => (
                <Link key={article.slug} to={`/farm-club/knowledge/${article.slug}`} className="bg-card border border-border rounded-xl p-5 shadow-card">
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary">{article.category} · {article.format}</p>
                  <h3 className="font-display text-2xl mt-2 mb-2">{article.title}</h3>
                  <p className="text-sm text-muted-foreground">{article.summary}</p>
                  <p className="text-xs mt-3">{article.contentKind === "promotional" ? "Promotional Farm Club material" : `Reviewed by ${article.reviewerName}, ${article.reviewerQualification}`}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const KnowledgeArticle = () => {
  const { slug } = useParams();
  const writing = slug ? getArticle(slug) : undefined;
  const [article, setArticle] = useState<Article | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!slug || writing) return;
    farmClubApi.knowledgeArticle(slug).then((result) => {
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setArticle(result.data.article as Article);
    });
  }, [slug, writing]);

  if (writing) {
    return (
      <div className="pt-24 min-h-screen">
        <Seo
          title={`${writing.title} | Farm Club Knowledge Centre`}
          description={writing.summary}
          path={`/farm-club/knowledge/${writing.slug}`}
        />
        <FarmClubSubnav />
        <FarmClubHero eyebrow="Knowledge Centre" title={writing.title} description={writing.summary} />
        <section className="py-16">
          <div className="container mx-auto px-4 lg:px-8 max-w-3xl space-y-4">
            <p className="text-sm text-muted-foreground">{writing.publishedLabel} · {writing.sourceLabel} · Writing by Dr. Masud Sadiq Chaudhary</p>
            {writing.credentials && <p className="text-sm">{writing.credentials}</p>}
            <ArticleBody blocks={writing.blocks} />
            <div className="flex flex-wrap gap-4 pt-4">
              <Link to="/farm-club/knowledge" className="text-sm font-semibold text-secondary">Back to knowledge centre</Link>
              <Link to={`/articles/${writing.slug}`} className="text-sm font-semibold text-secondary">Open on the articles page</Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="pt-24 min-h-screen">
      <Seo
        title={article ? `${article.title} | Farm Club Knowledge Centre` : error ? "Article not found | Farm Club Knowledge Centre" : "Farm Club Knowledge Centre | Synergy Pharma"}
        description={article?.summary || "Published Farm Club guidance."}
        path={`/farm-club/knowledge/${slug || ""}`}
        noIndex={!article}
      />
      <FarmClubSubnav />
      <FarmClubHero eyebrow="Knowledge Centre" title={article?.title || (error ? "Article not found" : "Farm Club guidance")} description={article?.summary || (error ? "This Farm Club article is not available." : "This article is available only after it has been published.")} />
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8 max-w-3xl space-y-4">
          {error && (
            <div className="space-y-3">
              <p className="text-destructive">{error}</p>
              <Link to="/farm-club/knowledge" className="text-sm font-semibold text-secondary">Back to knowledge centre</Link>
            </div>
          )}
          {article && (
            <>
              <p className="text-sm text-muted-foreground">{article.category} · {article.format} · {article.contentKind === "promotional" ? "Promotional material" : "Independent technical guidance"}</p>
              {article.contentKind !== "promotional" && <p className="text-sm">Reviewed by {article.reviewerName}, {article.reviewerQualification}</p>}
              {article.mediaUrl && <p className="text-sm"><a className="text-secondary underline" href={article.mediaUrl} target="_blank" rel="noopener noreferrer">Open accompanying media</a></p>}
              <div className="text-sm leading-relaxed whitespace-pre-wrap">{article.body}</div>
              <Link to="/farm-club/knowledge" className="text-sm font-semibold text-secondary">Back to knowledge centre</Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
