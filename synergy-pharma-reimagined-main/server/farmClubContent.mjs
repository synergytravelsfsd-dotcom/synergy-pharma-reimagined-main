import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.resolve(__dirname, "../data/farm-club-uploads");
const CATEGORIES = [
  "Poultry Health",
  "Dairy Health",
  "Livestock Management",
  "Biosecurity",
  "Farm Procurement",
  "Veterinary Product Education",
  "Responsible Antimicrobial Use",
  "Technical Webinars",
];
const FORMATS = ["article", "video", "infographic", "webinar"];

function id() {
  return randomBytes(8).toString("hex");
}

function now() {
  return new Date().toISOString();
}

function reply(json, res, status, body) {
  json(res, status, body);
  return true;
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || id();
}

function canPublish(article) {
  if (article.content_kind === "promotional") return true;
  return Boolean(String(article.reviewer_name || "").trim() && String(article.reviewer_qualification || "").trim());
}

function publicArticle(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    format: row.format,
    contentKind: row.content_kind,
    summary: row.summary,
    body: row.body,
    mediaUrl: row.media_url,
    reviewerName: row.reviewer_name,
    reviewerQualification: row.reviewer_qualification,
    reviewedAt: row.reviewed_at,
    publishedAt: row.published_at,
  };
}

export function ensureContentSchema(db) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  db.exec(`
    CREATE TABLE IF NOT EXISTS knowledge_articles (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      format TEXT NOT NULL,
      content_kind TEXT NOT NULL,
      summary TEXT NOT NULL,
      body TEXT NOT NULL,
      media_url TEXT,
      status TEXT NOT NULL,
      reviewer_name TEXT,
      reviewer_qualification TEXT,
      reviewed_at TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS deletion_requests (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL,
      reason TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS marketing_spend (
      id TEXT PRIMARY KEY,
      period TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function detectImage(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (buffer.length >= 12 && buffer.slice(0, 4).toString() === "RIFF" && buffer.slice(8, 12).toString() === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!match) return null;
  const boundary = `--${match[1] || match[2]}`;
  const parts = buffer.toString("binary").split(boundary);
  for (const part of parts) {
    if (!part.includes("filename=")) continue;
    const split = part.indexOf("\r\n\r\n");
    if (split < 0) continue;
    const header = part.slice(0, split);
    let body = part.slice(split + 4);
    if (body.endsWith("\r\n")) body = body.slice(0, -2);
    if (body.endsWith("--")) body = body.slice(0, -2);
    const nameMatch = /name="([^"]+)"/.exec(header);
    return { field: nameMatch?.[1] || "file", bytes: Buffer.from(body, "binary") };
  }
  return null;
}

function requireFarmer(db, currentSession, req, json, res) {
  const session = currentSession(db, req);
  if (!session?.farmer_id) {
    reply(json, res, 401, { error: "Please sign in." });
    return null;
  }
  return session;
}

export async function handleContentRequest({ req, res, db, pathname, json, readBody, currentSession, parseCookies }) {
  if (req.method === "GET" && pathname === "/api/farm-club/knowledge") {
    const articles = db.prepare("SELECT * FROM knowledge_articles WHERE status = 'published' ORDER BY published_at DESC").all().map(publicArticle);
    return reply(json, res, 200, { articles });
  }

  const publicArticleMatch = pathname.match(/^\/api\/farm-club\/knowledge\/([a-z0-9-]+)$/);
  if (req.method === "GET" && publicArticleMatch) {
    const article = db.prepare("SELECT * FROM knowledge_articles WHERE slug = ? AND status = 'published'").get(publicArticleMatch[1]);
    if (!article) return reply(json, res, 404, { error: "This knowledge article is not published." });
    return reply(json, res, 200, { article: publicArticle(article) });
  }

  const uploadMatch = pathname.match(/^\/api\/farm-club\/uploads\/([a-z0-9]+\.(?:jpg|png|webp))$/);
  if (req.method === "GET" && uploadMatch) {
    const filePath = path.join(UPLOAD_DIR, uploadMatch[1]);
    if (!existsSync(filePath)) return reply(json, res, 404, { error: "File not found." });
    const bytes = readFileSync(filePath);
    const detected = detectImage(bytes);
    res.statusCode = 200;
    res.setHeader("Content-Type", detected?.mime || "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(bytes);
    return true;
  }

  if (req.method === "GET" && pathname === "/api/farm-club/me/deletion") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const request = db.prepare("SELECT * FROM deletion_requests WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 1").get(session.farmer_id) || null;
    return reply(json, res, 200, { request });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/me/deletion") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const existing = db.prepare("SELECT * FROM deletion_requests WHERE farmer_id = ? AND status = 'pending'").get(session.farmer_id);
    if (existing) return reply(json, res, 200, { request: existing });
    const body = await readBody(req);
    const requestId = id();
    db.prepare("INSERT INTO deletion_requests (id, farmer_id, reason, status, created_at, resolved_at) VALUES (?, ?, ?, 'pending', ?, NULL)").run(
      requestId, session.farmer_id, String(body.reason || "").trim().slice(0, 400) || null, now(),
    );
    return reply(json, res, 201, { request: db.prepare("SELECT * FROM deletion_requests WHERE id = ?").get(requestId) });
  }

  const adminToken = parseCookies(req).sfc_admin;
  const adminSession = adminToken ? db.prepare("SELECT * FROM sessions WHERE token = ? AND role = 'admin'").get(adminToken) : null;
  const contentAdmin = pathname.startsWith("/api/farm-club/admin/knowledge")
    || pathname.startsWith("/api/farm-club/admin/uploads")
    || pathname.startsWith("/api/farm-club/admin/deletions")
    || pathname.startsWith("/api/farm-club/admin/marketing-spend");
  if (!contentAdmin) return false;
  if (!adminSession) return reply(json, res, 401, { error: "Administrator sign-in required." });

  if (req.method === "GET" && pathname === "/api/farm-club/admin/knowledge") {
    return reply(json, res, 200, { articles: db.prepare("SELECT * FROM knowledge_articles ORDER BY created_at DESC").all() });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/knowledge") {
    const body = await readBody(req);
    const title = String(body.title || "").trim().slice(0, 160);
    const category = CATEGORIES.includes(body.category) ? body.category : "";
    const format = FORMATS.includes(body.format) ? body.format : "article";
    const contentKind = body.contentKind === "promotional" ? "promotional" : "technical";
    const summary = String(body.summary || "").trim().slice(0, 300);
    const text = String(body.body || "").trim().slice(0, 8000);
    if (!title || !category || !summary || !text) return reply(json, res, 422, { error: "Enter a title, category, summary and body." });
    const articleId = id();
    let slug = slugify(title);
    if (db.prepare("SELECT id FROM knowledge_articles WHERE slug = ?").get(slug)) slug = `${slug}-${articleId.slice(0, 4)}`;
    db.prepare(`INSERT INTO knowledge_articles (id, slug, title, category, format, content_kind, summary, body, media_url, status, reviewer_name, reviewer_qualification, reviewed_at, published_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL, NULL, NULL, NULL, ?)`).run(
      articleId, slug, title, category, format, contentKind, summary, text, String(body.mediaUrl || "").trim().slice(0, 300) || null, now(),
    );
    return reply(json, res, 201, { article: db.prepare("SELECT * FROM knowledge_articles WHERE id = ?").get(articleId) });
  }

  const articleMatch = pathname.match(/^\/api\/farm-club\/admin\/knowledge\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && articleMatch) {
    const body = await readBody(req);
    const article = db.prepare("SELECT * FROM knowledge_articles WHERE id = ?").get(articleMatch[1]);
    if (!article) return reply(json, res, 404, { error: "Article not found." });
    const title = body.title != null ? String(body.title).trim().slice(0, 160) : article.title;
    const category = CATEGORIES.includes(body.category) ? body.category : article.category;
    const format = FORMATS.includes(body.format) ? body.format : article.format;
    const contentKind = body.contentKind == null ? article.content_kind : (body.contentKind === "promotional" ? "promotional" : "technical");
    const summary = body.summary != null ? String(body.summary).trim().slice(0, 300) : article.summary;
    const text = body.body != null ? String(body.body).trim().slice(0, 8000) : article.body;
    const mediaUrl = body.mediaUrl == null ? article.media_url : (String(body.mediaUrl).trim().slice(0, 300) || null);
    if (!title || !category || !summary || !text) return reply(json, res, 422, { error: "Enter a title, category, summary and body." });
    const reviewerName = body.reviewerName != null ? String(body.reviewerName).trim().slice(0, 80) : article.reviewer_name;
    const reviewerQualification = body.reviewerQualification != null ? String(body.reviewerQualification).trim().slice(0, 80) : article.reviewer_qualification;
    let status = body.status || article.status;
    if (status === "published") {
      const next = { ...article, content_kind: contentKind, reviewer_name: reviewerName, reviewer_qualification: reviewerQualification };
      if (!canPublish(next)) return reply(json, res, 422, { error: "Technical articles can be published only after a qualified veterinary reviewer is recorded." });
    }
    if (!["draft", "pending_review", "published", "unpublished"].includes(status)) status = article.status;
    db.prepare("UPDATE knowledge_articles SET title = ?, category = ?, format = ?, content_kind = ?, summary = ?, body = ?, media_url = ?, reviewer_name = ?, reviewer_qualification = ?, reviewed_at = ?, status = ?, published_at = ? WHERE id = ?").run(
      title,
      category,
      format,
      contentKind,
      summary,
      text,
      mediaUrl,
      reviewerName || null,
      reviewerQualification || null,
      reviewerName && reviewerQualification ? now() : article.reviewed_at,
      status,
      status === "published" ? now() : article.published_at,
      article.id,
    );
    return reply(json, res, 200, { article: db.prepare("SELECT * FROM knowledge_articles WHERE id = ?").get(article.id) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/uploads") {
    const raw = await readRaw(req);
    if (raw.length > 2 * 1024 * 1024 + 4096) return reply(json, res, 422, { error: "Upload a JPEG, PNG or WebP image of 2 MB or smaller." });
    const parsed = parseMultipart(raw, req.headers["content-type"]);
    const detected = parsed ? detectImage(parsed.bytes) : null;
    if (!parsed || !detected || parsed.bytes.length > 2 * 1024 * 1024) {
      return reply(json, res, 422, { error: "Upload a JPEG, PNG or WebP image of 2 MB or smaller." });
    }
    const filename = `${id()}.${detected.ext}`;
    writeFileSync(path.join(UPLOAD_DIR, filename), parsed.bytes);
    return reply(json, res, 201, { imagePath: `/api/farm-club/uploads/${filename}` });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/deletions") {
    return reply(json, res, 200, {
      requests: db.prepare(`
        SELECT deletion_requests.*, farmers.membership_number, farmers.farm_name
        FROM deletion_requests JOIN farmers ON farmers.id = deletion_requests.farmer_id
        ORDER BY deletion_requests.created_at DESC
      `).all(),
    });
  }

  const deletionMatch = pathname.match(/^\/api\/farm-club\/admin\/deletions\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && deletionMatch) {
    const body = await readBody(req);
    const request = db.prepare("SELECT * FROM deletion_requests WHERE id = ?").get(deletionMatch[1]);
    if (!request) return reply(json, res, 404, { error: "Deletion request not found." });
    const status = ["pending", "approved", "rejected"].includes(body.status) ? body.status : request.status;
    db.prepare("UPDATE deletion_requests SET status = ?, resolved_at = ? WHERE id = ?").run(status, status === "pending" ? null : now(), request.id);
    if (status === "approved") {
      db.prepare(`UPDATE farmers SET full_name = 'Deleted member', farm_name = 'Deleted farm', email = ?, mobile = ?, whatsapp = ?, farm_address = 'Deleted', password_hash = ?, membership_status = 'suspended' WHERE id = ?`).run(
        `deleted-${request.farmer_id}@invalid.local`,
        `deleted-${request.farmer_id}`,
        `deleted-${request.farmer_id}`,
        randomBytes(16).toString("hex"),
        request.farmer_id,
      );
      db.prepare("DELETE FROM sessions WHERE farmer_id = ?").run(request.farmer_id);
    }
    return reply(json, res, 200, { request: db.prepare("SELECT * FROM deletion_requests WHERE id = ?").get(request.id) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/marketing-spend") {
    return reply(json, res, 200, { spend: db.prepare("SELECT * FROM marketing_spend ORDER BY period DESC").all() });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/marketing-spend") {
    const body = await readBody(req);
    const period = String(body.period || "").slice(0, 7);
    const amount = Math.round(Number(body.amountPkr));
    if (!/^\d{4}-\d{2}$/.test(period) || !Number.isFinite(amount) || amount <= 0) {
      return reply(json, res, 422, { error: "Enter a month and marketing spend amount." });
    }
    const spendId = id();
    db.prepare("INSERT INTO marketing_spend (id, period, amount_pkr, notes, created_at) VALUES (?, ?, ?, ?, ?)").run(
      spendId, period, amount, String(body.notes || "").slice(0, 200) || null, now(),
    );
    return reply(json, res, 201, { spend: db.prepare("SELECT * FROM marketing_spend WHERE id = ?").get(spendId) });
  }

  return reply(json, res, 404, { error: "Farm Club endpoint not found." });
}
