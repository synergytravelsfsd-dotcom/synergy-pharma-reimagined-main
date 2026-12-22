<?php
declare(strict_types=1);

function content_id(): string {
  return bin2hex(random_bytes(8));
}

function content_now(): string {
  return gmdate("c");
}

function content_upload_dir(): string {
  $dir = __DIR__ . "/data/uploads";
  if (!is_dir($dir)) mkdir($dir, 0750, true);
  return $dir;
}

function ensure_content_schema(PDO $db): void {
  content_upload_dir();
  $db->exec("
    CREATE TABLE IF NOT EXISTS knowledge_articles (
      id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, format TEXT NOT NULL,
      content_kind TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL, media_url TEXT, status TEXT NOT NULL,
      reviewer_name TEXT, reviewer_qualification TEXT, reviewed_at TEXT, published_at TEXT, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS deletion_requests (
      id TEXT PRIMARY KEY, farmer_id TEXT NOT NULL, reason TEXT, status TEXT NOT NULL, created_at TEXT NOT NULL, resolved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS marketing_spend (
      id TEXT PRIMARY KEY, period TEXT NOT NULL, amount_pkr INTEGER NOT NULL, notes TEXT, created_at TEXT NOT NULL
    );
  ");
}

function content_public_article(array $row): array {
  return [
    "id" => $row["id"],
    "slug" => $row["slug"],
    "title" => $row["title"],
    "category" => $row["category"],
    "format" => $row["format"],
    "contentKind" => $row["content_kind"],
    "summary" => $row["summary"],
    "body" => $row["body"],
    "mediaUrl" => $row["media_url"],
    "reviewerName" => $row["reviewer_name"],
    "reviewerQualification" => $row["reviewer_qualification"],
    "reviewedAt" => $row["reviewed_at"],
    "publishedAt" => $row["published_at"],
  ];
}

function content_can_publish(array $article): bool {
  if (($article["content_kind"] ?? "") === "promotional") return true;
  return trim((string)($article["reviewer_name"] ?? "")) !== "" && trim((string)($article["reviewer_qualification"] ?? "")) !== "";
}

function content_detect_image(string $bytes): ?array {
  if (strlen($bytes) >= 3 && substr($bytes, 0, 3) === "\xFF\xD8\xFF") return ["mime" => "image/jpeg", "ext" => "jpg"];
  if (strlen($bytes) >= 8 && substr($bytes, 0, 8) === "\x89PNG\r\n\x1A\n") return ["mime" => "image/png", "ext" => "png"];
  if (strlen($bytes) >= 12 && substr($bytes, 0, 4) === "RIFF" && substr($bytes, 8, 4) === "WEBP") return ["mime" => "image/webp", "ext" => "webp"];
  return null;
}

function handle_content_request(PDO $db, string $method, string $path, ?array $adminSession): bool {
  if ($method === "GET" && $path === "/knowledge") {
    $rows = $db->query("SELECT * FROM knowledge_articles WHERE status = 'published' ORDER BY published_at DESC")->fetchAll(PDO::FETCH_ASSOC);
    json_out(200, ["articles" => array_map("content_public_article", $rows)]);
  }

  if ($method === "GET" && preg_match('#^/knowledge/([a-z0-9-]+)$#', $path, $m)) {
    $stmt = $db->prepare("SELECT * FROM knowledge_articles WHERE slug = ? AND status = 'published'");
    $stmt->execute([$m[1]]);
    $article = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$article) json_out(404, ["error" => "This knowledge article is not published."]);
    json_out(200, ["article" => content_public_article($article)]);
  }

  if ($method === "GET" && preg_match('#^/uploads/([a-z0-9]+\.(?:jpg|png|webp))$#', $path, $m)) {
    $file = content_upload_dir() . "/" . $m[1];
    if (!is_file($file)) json_out(404, ["error" => "File not found."]);
    $bytes = file_get_contents($file);
    $detected = content_detect_image((string)$bytes);
    header("Content-Type: " . ($detected["mime"] ?? "application/octet-stream"));
    header("X-Content-Type-Options: nosniff");
    echo $bytes;
    exit;
  }

  if ($method === "GET" && $path === "/me/deletion") {
    $session = commercial_require_farmer($db);
    $stmt = $db->prepare("SELECT * FROM deletion_requests WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 1");
    $stmt->execute([$session["farmer_id"]]);
    json_out(200, ["request" => $stmt->fetch(PDO::FETCH_ASSOC) ?: null]);
  }

  if ($method === "POST" && $path === "/me/deletion") {
    $session = commercial_require_farmer($db);
    $stmt = $db->prepare("SELECT * FROM deletion_requests WHERE farmer_id = ? AND status = 'pending'");
    $stmt->execute([$session["farmer_id"]]);
    $existing = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($existing) json_out(200, ["request" => $existing]);
    $body = body_json();
    $requestId = content_id();
    $db->prepare("INSERT INTO deletion_requests (id, farmer_id, reason, status, created_at, resolved_at) VALUES (?, ?, ?, 'pending', ?, NULL)")
      ->execute([$requestId, $session["farmer_id"], substr(trim((string)($body["reason"] ?? "")), 0, 400) ?: null, content_now()]);
    $stmt = $db->prepare("SELECT * FROM deletion_requests WHERE id = ?");
    $stmt->execute([$requestId]);
    json_out(201, ["request" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  $contentAdmin = strpos($path, "/admin/knowledge") === 0 || strpos($path, "/admin/uploads") === 0 || strpos($path, "/admin/deletions") === 0 || strpos($path, "/admin/marketing-spend") === 0;
  if (!$contentAdmin) return false;
  if (!$adminSession) json_out(401, ["error" => "Administrator sign-in required."]);

  if ($method === "GET" && $path === "/admin/knowledge") {
    json_out(200, ["articles" => $db->query("SELECT * FROM knowledge_articles ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/knowledge") {
    $body = body_json();
    $categories = ["Poultry Health", "Dairy Health", "Livestock Management", "Biosecurity", "Farm Procurement", "Veterinary Product Education", "Responsible Antimicrobial Use", "Technical Webinars"];
    $formats = ["article", "video", "infographic", "webinar"];
    $title = substr(trim((string)($body["title"] ?? "")), 0, 160);
    $category = in_array($body["category"] ?? "", $categories, true) ? $body["category"] : "";
    $format = in_array($body["format"] ?? "", $formats, true) ? $body["format"] : "article";
    $kind = (($body["contentKind"] ?? "") === "promotional") ? "promotional" : "technical";
    $summary = substr(trim((string)($body["summary"] ?? "")), 0, 300);
    $text = substr(trim((string)($body["body"] ?? "")), 0, 8000);
    if ($title === "" || $category === "" || $summary === "" || $text === "") json_out(422, ["error" => "Enter a title, category, summary and body."]);
    $articleId = content_id();
    $slug = strtolower(trim(preg_replace('/[^a-z0-9]+/', "-", $title), "-"));
    if ($slug === "") $slug = $articleId;
    $exists = $db->prepare("SELECT id FROM knowledge_articles WHERE slug = ?");
    $exists->execute([$slug]);
    if ($exists->fetch()) $slug .= "-" . substr($articleId, 0, 4);
    $db->prepare("INSERT INTO knowledge_articles (id, slug, title, category, format, content_kind, summary, body, media_url, status, reviewer_name, reviewer_qualification, reviewed_at, published_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL, NULL, NULL, NULL, ?)")
      ->execute([$articleId, $slug, $title, $category, $format, $kind, $summary, $text, substr(trim((string)($body["mediaUrl"] ?? "")), 0, 300) ?: null, content_now()]);
    $stmt = $db->prepare("SELECT * FROM knowledge_articles WHERE id = ?");
    $stmt->execute([$articleId]);
    json_out(201, ["article" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/knowledge/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM knowledge_articles WHERE id = ?");
    $stmt->execute([$m[1]]);
    $article = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$article) json_out(404, ["error" => "Article not found."]);
    $categories = ["Poultry Health", "Dairy Health", "Livestock Management", "Biosecurity", "Farm Procurement", "Veterinary Product Education", "Responsible Antimicrobial Use", "Technical Webinars"];
    $formats = ["article", "video", "infographic", "webinar"];
    $title = array_key_exists("title", $body) ? substr(trim((string)$body["title"]), 0, 160) : $article["title"];
    $category = array_key_exists("category", $body) && in_array($body["category"], $categories, true) ? $body["category"] : $article["category"];
    $format = array_key_exists("format", $body) && in_array($body["format"], $formats, true) ? $body["format"] : $article["format"];
    $kind = array_key_exists("contentKind", $body) ? ((($body["contentKind"] ?? "") === "promotional") ? "promotional" : "technical") : $article["content_kind"];
    $summary = array_key_exists("summary", $body) ? substr(trim((string)$body["summary"]), 0, 300) : $article["summary"];
    $text = array_key_exists("body", $body) ? substr(trim((string)$body["body"]), 0, 8000) : $article["body"];
    $mediaUrl = array_key_exists("mediaUrl", $body) ? (substr(trim((string)$body["mediaUrl"]), 0, 300) ?: null) : $article["media_url"];
    if ($title === "" || $category === "" || $summary === "" || $text === "") json_out(422, ["error" => "Enter a title, category, summary and body."]);
    $reviewerName = array_key_exists("reviewerName", $body) ? substr(trim((string)$body["reviewerName"]), 0, 80) : $article["reviewer_name"];
    $reviewerQualification = array_key_exists("reviewerQualification", $body) ? substr(trim((string)$body["reviewerQualification"]), 0, 80) : $article["reviewer_qualification"];
    $status = $body["status"] ?? $article["status"];
    if ($status === "published") {
      $next = $article;
      $next["content_kind"] = $kind;
      $next["reviewer_name"] = $reviewerName;
      $next["reviewer_qualification"] = $reviewerQualification;
      if (!content_can_publish($next)) json_out(422, ["error" => "Technical articles can be published only after a qualified veterinary reviewer is recorded."]);
    }
    if (!in_array($status, ["draft", "pending_review", "published", "unpublished"], true)) $status = $article["status"];
    $db->prepare("UPDATE knowledge_articles SET title = ?, category = ?, format = ?, content_kind = ?, summary = ?, body = ?, media_url = ?, reviewer_name = ?, reviewer_qualification = ?, reviewed_at = ?, status = ?, published_at = ? WHERE id = ?")
      ->execute([$title, $category, $format, $kind, $summary, $text, $mediaUrl, $reviewerName ?: null, $reviewerQualification ?: null, ($reviewerName && $reviewerQualification) ? content_now() : $article["reviewed_at"], $status, $status === "published" ? content_now() : $article["published_at"], $article["id"]]);
    $stmt->execute([$article["id"]]);
    json_out(200, ["article" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/uploads") {
    if (empty($_FILES["file"]["tmp_name"])) json_out(422, ["error" => "Upload a JPEG, PNG or WebP image of 2 MB or smaller."]);
    $bytes = file_get_contents($_FILES["file"]["tmp_name"]);
    $detected = content_detect_image((string)$bytes);
    if (!$detected || strlen((string)$bytes) > 2 * 1024 * 1024) json_out(422, ["error" => "Upload a JPEG, PNG or WebP image of 2 MB or smaller."]);
    $filename = content_id() . "." . $detected["ext"];
    move_uploaded_file($_FILES["file"]["tmp_name"], content_upload_dir() . "/" . $filename);
    json_out(201, ["imagePath" => "/api/farm-club/uploads/" . $filename]);
  }

  if ($method === "GET" && $path === "/admin/deletions") {
    json_out(200, ["requests" => $db->query("SELECT deletion_requests.*, farmers.membership_number, farmers.farm_name FROM deletion_requests JOIN farmers ON farmers.id = deletion_requests.farmer_id ORDER BY deletion_requests.created_at DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/deletions/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM deletion_requests WHERE id = ?");
    $stmt->execute([$m[1]]);
    $request = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$request) json_out(404, ["error" => "Deletion request not found."]);
    $status = in_array($body["status"] ?? "", ["pending", "approved", "rejected"], true) ? $body["status"] : $request["status"];
    $db->prepare("UPDATE deletion_requests SET status = ?, resolved_at = ? WHERE id = ?")->execute([$status, $status === "pending" ? null : content_now(), $request["id"]]);
    if ($status === "approved") {
      $db->prepare("UPDATE farmers SET full_name = 'Deleted member', farm_name = 'Deleted farm', email = ?, mobile = ?, whatsapp = ?, farm_address = 'Deleted', password_hash = ?, membership_status = 'suspended' WHERE id = ?")
        ->execute(["deleted-" . $request["farmer_id"] . "@invalid.local", "deleted-" . $request["farmer_id"], "deleted-" . $request["farmer_id"], bin2hex(random_bytes(16)), $request["farmer_id"]]);
      $db->prepare("DELETE FROM sessions WHERE farmer_id = ?")->execute([$request["farmer_id"]]);
    }
    $stmt->execute([$request["id"]]);
    json_out(200, ["request" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/marketing-spend") {
    json_out(200, ["spend" => $db->query("SELECT * FROM marketing_spend ORDER BY period DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/marketing-spend") {
    $body = body_json();
    $period = substr((string)($body["period"] ?? ""), 0, 7);
    $amount = (int)round((float)($body["amountPkr"] ?? 0));
    if (!preg_match('/^\d{4}-\d{2}$/', $period) || $amount <= 0) json_out(422, ["error" => "Enter a month and marketing spend amount."]);
    $spendId = content_id();
    $db->prepare("INSERT INTO marketing_spend (id, period, amount_pkr, notes, created_at) VALUES (?, ?, ?, ?, ?)")
      ->execute([$spendId, $period, $amount, substr((string)($body["notes"] ?? ""), 0, 200) ?: null, content_now()]);
    $stmt = $db->prepare("SELECT * FROM marketing_spend WHERE id = ?");
    $stmt->execute([$spendId]);
    json_out(201, ["spend" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  json_out(404, ["error" => "Farm Club endpoint not found."]);
  return true;
}
