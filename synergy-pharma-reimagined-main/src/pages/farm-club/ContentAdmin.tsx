import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { farmClubApi } from "@/lib/farmClub/api";
import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_FORMATS } from "@/lib/farmClub/knowledge";

type Article = {
  id: string;
  title: string;
  category: string;
  format: string;
  status: string;
  content_kind: string;
  summary: string;
  body: string;
  media_url?: string | null;
  reviewer_name?: string | null;
  reviewer_qualification?: string | null;
};
type Deletion = { id: string; membership_number: string; farm_name: string; status: string; reason?: string | null };

const ContentAdmin = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [deletions, setDeletions] = useState<Deletion[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    const [knowledgeResult, deletionResult] = await Promise.all([farmClubApi.adminKnowledge(), farmClubApi.adminDeletions()]);
    if (knowledgeResult.ok) setArticles(knowledgeResult.data.articles as Article[]);
    if (deletionResult.ok) setDeletions(deletionResult.data.requests as Deletion[]);
  };

  useEffect(() => {
    load();
  }, []);

  const run = async (action: Promise<{ ok: boolean; error?: string }>, success: string) => {
    setError("");
    setNotice("");
    const result = await action;
    if (!result.ok) {
      setError(result.error || "Request failed.");
      return;
    }
    setNotice(success);
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl mb-2">Knowledge centre and privacy requests</h2>
        <p className="text-sm text-muted-foreground">Technical articles stay unpublished until a veterinary reviewer is recorded. Deletion requests anonymise personal details and keep financial records required for accounting.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-secondary font-medium">{notice}</p>}

      <form
        className="bg-card border border-border rounded-xl p-5 shadow-card space-y-3"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run(farmClubApi.adminCreateKnowledge({
            title: data.get("title"),
            category: data.get("category"),
            format: data.get("format"),
            contentKind: data.get("contentKind"),
            summary: data.get("summary"),
            body: data.get("body"),
            mediaUrl: data.get("mediaUrl"),
          }), "Draft saved. It is not public yet.");
          event.currentTarget.reset();
        }}
      >
        <h3 className="font-semibold">New knowledge item</h3>
        <Input name="title" placeholder="Title" required />
        <select name="category" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          {KNOWLEDGE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select name="format" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          {KNOWLEDGE_FORMATS.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select name="contentKind" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="technical">Technical guidance</option>
          <option value="promotional">Promotional material</option>
        </select>
        <Input name="summary" placeholder="Summary" required />
        <Textarea name="body" placeholder="Body" required />
        <Input name="mediaUrl" placeholder="Optional video or file URL" />
        <Button type="submit" size="sm">Save draft</Button>
      </form>

      {!articles.length && <p className="text-sm text-muted-foreground">No knowledge drafts yet.</p>}
      {articles.map((article) => (
        <form
          key={article.id}
          className="bg-card border border-border rounded-xl p-4 shadow-card space-y-2"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run(farmClubApi.adminUpdateKnowledge(article.id, {
              title: data.get("title"),
              category: data.get("category"),
              format: data.get("format"),
              contentKind: data.get("contentKind"),
              summary: data.get("summary"),
              body: data.get("body"),
              mediaUrl: data.get("mediaUrl"),
              reviewerName: data.get("reviewerName"),
              reviewerQualification: data.get("reviewerQualification"),
              status: data.get("status"),
            }), "Knowledge item updated.");
          }}
        >
          <p className="font-semibold">{article.title}</p>
          <p className="text-sm text-muted-foreground">{article.category} · {article.content_kind} · {article.status}</p>
          <Label>Title</Label>
          <Input name="title" defaultValue={article.title} required />
          <Label>Category</Label>
          <select name="category" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue={article.category}>
            {KNOWLEDGE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <Label>Format</Label>
          <select name="format" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue={article.format}>
            {KNOWLEDGE_FORMATS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <Label>Content kind</Label>
          <select name="contentKind" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue={article.content_kind}>
            <option value="technical">Technical guidance</option>
            <option value="promotional">Promotional material</option>
          </select>
          <Label>Summary</Label>
          <Input name="summary" defaultValue={article.summary} required />
          <Label>Body</Label>
          <Textarea name="body" defaultValue={article.body} required />
          <Label>Media URL</Label>
          <Input name="mediaUrl" defaultValue={article.media_url || ""} />
          <Label>Reviewer name</Label>
          <Input name="reviewerName" defaultValue={article.reviewer_name || ""} />
          <Label>Reviewer qualification</Label>
          <Input name="reviewerQualification" defaultValue={article.reviewer_qualification || ""} placeholder="DVM or equivalent" />
          <select name="status" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue={article.status}>
            <option value="draft">Draft</option>
            <option value="pending_review">Pending review</option>
            <option value="published">Published</option>
            <option value="unpublished">Unpublished</option>
          </select>
          <Button type="submit" size="sm">Save knowledge item</Button>
        </form>
      ))}

      <div className="bg-card border border-border rounded-xl p-5 shadow-card space-y-2">
        <h3 className="font-display text-xl">Deletion requests</h3>
        {!deletions.length && <p className="text-sm text-muted-foreground">No deletion requests yet.</p>}
        {deletions.map((request) => (
          <div key={request.id} className="flex flex-wrap gap-2 items-center text-sm">
            <span>{request.membership_number} · {request.farm_name} · {request.status}</span>
            {request.status === "pending" && (
              <>
                <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateDeletion(request.id, { status: "approved" }), "Personal details anonymised. Financial records were retained.")}>Approve deletion</Button>
                <Button size="sm" variant="outline" onClick={() => run(farmClubApi.adminUpdateDeletion(request.id, { status: "rejected" }), "Deletion request rejected.")}>Reject</Button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ContentAdmin;
