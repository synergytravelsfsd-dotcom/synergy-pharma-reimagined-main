<?php
declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");
header("X-Content-Type-Options: nosniff");

$origin = $_SERVER["HTTP_ORIGIN"] ?? "";
if ($origin && preg_match('#^https://(www\.)?synergypharma\.com\.pk$#', $origin)) {
  header("Access-Control-Allow-Origin: {$origin}");
  header("Access-Control-Allow-Credentials: true");
}
if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
  header("Access-Control-Allow-Methods: GET, POST, PATCH, OPTIONS");
  header("Access-Control-Allow-Headers: Content-Type");
  exit;
}

$configFile = __DIR__ . "/config.php";
$config = file_exists($configFile) ? require $configFile : [];
$dataDir = __DIR__ . "/data";
if (!is_dir($dataDir)) {
  mkdir($dataDir, 0750, true);
}
$dbPath = $dataDir . "/farm-club.sqlite";

function json_out(int $status, array $body): void {
  http_response_code($status);
  echo json_encode($body);
  exit;
}

function body_json(): array {
  $raw = file_get_contents("php://input") ?: "";
  if ($raw === "") return [];
  $data = json_decode($raw, true);
  if (!is_array($data)) json_out(400, ["error" => "Invalid JSON"]);
  return $data;
}

function normalize_pk_mobile(?string $input): ?string {
  $digits = preg_replace('/\D+/', '', (string)$input);
  if ($digits === "") return null;
  $national = $digits;
  if (substr($national, 0, 2) === "92") $national = substr($national, 2);
  if (substr($national, 0, 1) === "0") $national = substr($national, 1);
  if (!preg_match('/^3\d{9}$/', $national)) return null;
  return "92" . $national;
}

function require_text($value, string $label, int $max = 200): string {
  $text = trim((string)$value);
  if ($text === "") json_out(422, ["error" => "{$label} is required."]);
  return substr($text, 0, $max);
}

function farm_club_request_path(): string {
  if (isset($_GET["__path"])) {
    $raw = trim((string)$_GET["__path"], "/");
    return $raw === "" ? "/" : "/" . $raw;
  }
  $uri = (string)($_SERVER["PATH_INFO"] ?? "");
  if ($uri === "") $uri = (string)($_SERVER["REDIRECT_URL"] ?? "");
  if ($uri === "") $uri = (string)(parse_url($_SERVER["REQUEST_URI"] ?? "", PHP_URL_PATH) ?: "");
  $path = preg_replace('#^.*?/api/farm-club#', "", $uri);
  $path = preg_replace('#/index\.php$#', "", (string)$path);
  $path = rtrim((string)$path, "/");
  return $path === "" ? "/" : $path;
}

function next_membership_number(PDO $db): string {
  $year = date("Y");
  $prefix = "SFC-" . $year . "-";
  $stmt = $db->prepare("SELECT membership_number FROM farmers WHERE membership_number LIKE ? ORDER BY membership_number DESC LIMIT 1");
  $stmt->execute([$prefix . "%"]);
  $last = (string)$stmt->fetchColumn();
  $n = $last !== "" ? ((int)substr($last, strlen($prefix))) + 1 : 1;
  return $prefix . str_pad((string)$n, 6, "0", STR_PAD_LEFT);
}

function csv_cell($value): string {
  $text = (string)$value;
  if ($text !== "" && preg_match('/^[=+\-@]/', $text)) $text = "'" . $text;
  return $text;
}

function public_farmer(?array $row): ?array {
  if (!$row) return null;
  unset($row["password_hash"]);
  $row["existing_customer"] = (bool)$row["existing_customer"];
  $row["consent_communications"] = (bool)$row["consent_communications"];
  return $row;
}

function plan_row(array $row): array {
  return [
    "id" => $row["id"],
    "name" => $row["name"],
    "pricePkr" => $row["price_pkr"] === null ? null : (int)$row["price_pkr"],
    "billing" => $row["billing"],
    "summary" => $row["summary"],
    "benefits" => json_decode($row["benefits"], true),
  ];
}

require __DIR__ . "/commercial.php";
require __DIR__ . "/retention.php";
require __DIR__ . "/scale.php";
require __DIR__ . "/content.php";
require __DIR__ . "/credit.php";

try {
  $db = new PDO("sqlite:" . $dbPath);
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $db->exec("PRAGMA foreign_keys = ON");
} catch (Throwable $e) {
  json_out(500, ["error" => "Farm Club database is unavailable."]);
}

$db->exec("
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_pkr INTEGER,
  billing TEXT NOT NULL,
  summary TEXT NOT NULL,
  benefits TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS farmers (
  id TEXT PRIMARY KEY,
  membership_number TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  farm_name TEXT NOT NULL,
  mobile TEXT UNIQUE NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  province TEXT NOT NULL,
  district TEXT NOT NULL,
  city TEXT NOT NULL,
  farm_address TEXT NOT NULL,
  farm_category TEXT NOT NULL,
  farm_capacity TEXT NOT NULL,
  purchasing_requirements TEXT NOT NULL,
  preferred_contact TEXT NOT NULL,
  existing_customer INTEGER NOT NULL,
  poultry_type TEXT,
  bird_count TEXT,
  flock_cycles TEXT,
  integration_status TEXT,
  cattle_count TEXT,
  lactating_count TEXT,
  dairy_operation TEXT,
  requested_plan_id TEXT NOT NULL,
  membership_plan_id TEXT NOT NULL,
  membership_status TEXT NOT NULL,
  membership_expires_at TEXT,
  verification_status TEXT NOT NULL,
  consent_communications INTEGER NOT NULL,
  accepted_terms INTEGER NOT NULL,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  farmer_id TEXT,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  ip TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
");

$count = (int)$db->query("SELECT COUNT(*) FROM plans")->fetchColumn();
if ($count === 0) {
  $defaults = [
    ["basic", "Farm Basic", 0, "Free", "Registration, announcements and selected group-buying access.", ["Farm registration", "Product announcements", "General agricultural health information", "Access to selected group buying campaigns", "Basic purchase history"]],
    ["plus", "Farm Plus", 5000, "Rs 5,000 / year", "Priority reservations and quarterly farm consultation.", ["All Basic benefits", "Priority imported product reservations", "Selected member-only commercial offers", "Quarterly farm consultation", "Access to technical webinars", "Farm purchasing records"]],
    ["professional", "Farm Professional", 15000, "Rs 15,000 / year", "Procurement planning, allocation priority and a dedicated account manager.", ["All Plus benefits", "Annual farm procurement planning", "Priority product allocation", "Dedicated account manager", "Enhanced technical support", "Invitations to special farm events"]],
    ["strategic", "Strategic Farm Partner", null, "Negotiated", "Individually negotiated purchasing arrangements for larger commercial farms.", ["Individually negotiated purchasing arrangements", "Annual procurement commitments", "Reserved supplier allocations where confirmed", "Dedicated commercial relationship", "Farm performance and procurement reviews"]],
  ];
  $stmt = $db->prepare("INSERT INTO plans (id, name, price_pkr, billing, summary, benefits) VALUES (?, ?, ?, ?, ?, ?)");
  foreach ($defaults as $plan) {
    $stmt->execute([$plan[0], $plan[1], $plan[2], $plan[3], $plan[4], json_encode($plan[5])]);
  }
}

ensure_commercial_schema($db);
ensure_retention_schema($db);
ensure_scale_schema($db);
ensure_content_schema($db);
ensure_credit_schema($db);

function too_many(PDO $db, string $ip, string $action, int $limit, int $windowMs): bool {
  $since = (int)(microtime(true) * 1000) - $windowMs;
  $db->prepare("DELETE FROM rate_limits WHERE created_at < ?")->execute([$since]);
  $stmt = $db->prepare("SELECT COUNT(*) FROM rate_limits WHERE ip = ? AND action = ? AND created_at >= ?");
  $stmt->execute([$ip, $action, $since]);
  if ((int)$stmt->fetchColumn() >= $limit) return true;
  $db->prepare("INSERT INTO rate_limits (ip, action, created_at) VALUES (?, ?, ?)")->execute([$ip, $action, (int)(microtime(true) * 1000)]);
  return false;
}

function current_session(PDO $db, string $cookie): ?array {
  $token = $_COOKIE[$cookie] ?? "";
  if ($token === "") return null;
  $stmt = $db->prepare("SELECT * FROM sessions WHERE token = ?");
  $stmt->execute([$token]);
  $row = $stmt->fetch(PDO::FETCH_ASSOC);
  return $row ?: null;
}

$path = farm_club_request_path();
$method = $_SERVER["REQUEST_METHOD"];
$ip = $_SERVER["REMOTE_ADDR"] ?? "unknown";

if ($method === "GET" && $path === "/plans") {
  $plans = array_map("plan_row", $db->query("SELECT * FROM plans")->fetchAll(PDO::FETCH_ASSOC));
  json_out(200, ["plans" => $plans]);
}

if ($method === "POST" && $path === "/register") {
  if (too_many($db, $ip, "register", 8, 3600000)) json_out(429, ["error" => "Too many registration attempts. Please try again later."]);
  $body = body_json();
  if (!empty($body["website"])) json_out(400, ["error" => "Unable to submit this form."]);
  $mobile = normalize_pk_mobile($body["mobile"] ?? "");
  $whatsapp = normalize_pk_mobile($body["whatsapp"] ?? ($body["mobile"] ?? ""));
  if (!$mobile) json_out(422, ["error" => "Enter a valid Pakistani mobile number."]);
  if (!$whatsapp) json_out(422, ["error" => "Enter a valid WhatsApp number."]);
  if (empty($body["acceptedTerms"])) json_out(422, ["error" => "Please accept the Farm Club terms and privacy notice."]);
  if (strlen((string)($body["password"] ?? "")) < 8) json_out(422, ["error" => "Password must be at least 8 characters."]);
  $email = strtolower(trim((string)($body["email"] ?? "")));
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_out(422, ["error" => "Enter a valid email address."]);
  $category = (string)($body["farmCategory"] ?? "");
  if ($category !== "poultry" && $category !== "dairy_livestock") json_out(422, ["error" => "Select a farm category."]);
  if ($category === "poultry") {
    require_text($body["poultryType"] ?? "", "Poultry type");
    require_text($body["birdCount"] ?? "", "Number of birds");
  }
  if ($category === "dairy_livestock") {
    require_text($body["cattleCount"] ?? "", "Number of cattle");
    require_text($body["dairyOperation"] ?? "", "Dairy or breeding operation");
  }
  $exists = $db->prepare("SELECT id FROM farmers WHERE mobile = ?");
  $exists->execute([$mobile]);
  if ($exists->fetch()) json_out(409, ["error" => "This mobile number is already registered with Farm Club."]);

  $requested = in_array($body["requestedPlanId"] ?? "basic", ["basic", "plus", "professional", "strategic"], true) ? $body["requestedPlanId"] : "basic";
  $status = $requested === "basic" ? "active" : "pending_payment";
  $id = bin2hex(random_bytes(12));
  $membershipNumber = next_membership_number($db);
  $now = gmdate("c");
  $expires = $status === "active" ? gmdate("c", time() + 365 * 24 * 3600) : null;

  $stmt = $db->prepare("INSERT INTO farmers (
    id, membership_number, full_name, farm_name, mobile, whatsapp, email, password_hash,
    province, district, city, farm_address, farm_category, farm_capacity, purchasing_requirements,
    preferred_contact, existing_customer, poultry_type, bird_count, flock_cycles, integration_status,
    cattle_count, lactating_count, dairy_operation, requested_plan_id, membership_plan_id,
    membership_status, membership_expires_at, verification_status, consent_communications,
    accepted_terms, utm_source, utm_medium, utm_campaign, created_at
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
  $stmt->execute([
    $id, $membershipNumber,
    require_text($body["fullName"] ?? "", "Full name"),
    require_text($body["farmName"] ?? "", "Farm name"),
    $mobile, $whatsapp, $email,
    password_hash((string)$body["password"], PASSWORD_DEFAULT),
    require_text($body["province"] ?? "", "Province"),
    require_text($body["district"] ?? "", "District"),
    require_text($body["city"] ?? "", "City"),
    require_text($body["farmAddress"] ?? "", "Farm address", 400),
    require_text($body["farmCategory"] ?? "", "Farm category"),
    require_text($body["farmCapacity"] ?? "", "Farm capacity"),
    require_text($body["purchasingRequirements"] ?? "", "Purchasing requirements", 500),
    require_text($body["preferredContact"] ?? "", "Preferred communication method"),
    !empty($body["existingCustomer"]) ? 1 : 0,
    $body["poultryType"] ?? null,
    $body["birdCount"] ?? null,
    $body["flockCycles"] ?? null,
    $body["integrationStatus"] ?? null,
    $body["cattleCount"] ?? null,
    $body["lactatingCount"] ?? null,
    $body["dairyOperation"] ?? null,
    $requested, "basic", $status, $expires, "pending",
    !empty($body["consentCommunications"]) ? 1 : 0,
    1,
    $body["utmSource"] ?? null,
    $body["utmMedium"] ?? null,
    $body["utmCampaign"] ?? null,
    $now,
  ]);
  assign_farmer_territory($db, $id, (string)($body["province"] ?? ""), (string)($body["district"] ?? ""));
  $farmerStmt = $db->prepare("SELECT * FROM farmers WHERE id = ?");
  $farmerStmt->execute([$id]);
  $farmer = $farmerStmt->fetch(PDO::FETCH_ASSOC);
  apply_referral($db, $farmer, $body["referralCode"] ?? "");
  record_analytics_event($db, "registration", ["path" => "/farm-club/register", "utmSource" => $body["utmSource"] ?? "", "utmMedium" => $body["utmMedium"] ?? "", "utmCampaign" => $body["utmCampaign"] ?? ""]);
  notify_farmer($db, $id, "Welcome to Farm Club", "Your membership number is " . $membershipNumber . ". Paid plans stay pending until payment is confirmed.", "account");
  $token = bin2hex(random_bytes(24));
  $db->prepare("INSERT INTO sessions (token, farmer_id, role, created_at) VALUES (?, ?, ?, ?)")->execute([$token, $id, "farmer", $now]);
  setcookie("sfc_session", $token, ["expires" => time() + 1209600, "path" => "/", "httponly" => true, "samesite" => "Lax", "secure" => (!empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off")]);
  json_out(201, ["membershipNumber" => $membershipNumber, "farmer" => public_farmer($farmer)]);
}

if ($method === "POST" && $path === "/login") {
  if (too_many($db, $ip, "login", 12, 900000)) json_out(429, ["error" => "Too many login attempts. Please try again later."]);
  $body = body_json();
  $mobile = normalize_pk_mobile($body["mobile"] ?? "");
  if (!$mobile) json_out(401, ["error" => "Mobile number or password is incorrect."]);
  $stmt = $db->prepare("SELECT * FROM farmers WHERE mobile = ?");
  $stmt->execute([$mobile]);
  $farmer = $stmt->fetch(PDO::FETCH_ASSOC);
  if (!$farmer || !password_verify((string)($body["password"] ?? ""), $farmer["password_hash"])) {
    json_out(401, ["error" => "Mobile number or password is incorrect."]);
  }
  $token = bin2hex(random_bytes(24));
  $db->prepare("INSERT INTO sessions (token, farmer_id, role, created_at) VALUES (?, ?, ?, ?)")->execute([$token, $farmer["id"], "farmer", gmdate("c")]);
  setcookie("sfc_session", $token, ["expires" => time() + 1209600, "path" => "/", "httponly" => true, "samesite" => "Lax", "secure" => (!empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off")]);
  json_out(200, ["farmer" => public_farmer($farmer)]);
}

if ($method === "POST" && $path === "/logout") {
  $session = current_session($db, "sfc_session");
  if ($session) $db->prepare("DELETE FROM sessions WHERE token = ?")->execute([$session["token"]]);
  setcookie("sfc_session", "", ["expires" => time() - 3600, "path" => "/"]);
  json_out(200, ["success" => true]);
}

if ($method === "GET" && $path === "/me") {
  $session = current_session($db, "sfc_session");
  if (!$session || empty($session["farmer_id"])) json_out(401, ["error" => "Please sign in."]);
  $stmt = $db->prepare("SELECT * FROM farmers WHERE id = ?");
  $stmt->execute([$session["farmer_id"]]);
  $farmer = public_farmer($stmt->fetch(PDO::FETCH_ASSOC) ?: null);
  if (!$farmer) json_out(401, ["error" => "Please sign in."]);
  json_out(200, ["farmer" => $farmer]);
}

if ($method === "POST" && $path === "/admin/login") {
  if (too_many($db, $ip, "admin_login", 8, 900000)) json_out(429, ["error" => "Too many administrator login attempts. Please try again later."]);
  $body = body_json();
  $user = $config["admin_user"] ?? "";
  $hash = $config["admin_password_hash"] ?? "";
  $superOk = $user !== "" && $hash !== "" && ($body["username"] ?? "") === $user && password_verify((string)($body["password"] ?? ""), $hash);
  $staff = $superOk ? null : authenticate_staff($db, (string)($body["username"] ?? ""), (string)($body["password"] ?? ""));
  if (!$superOk && !$staff) {
    if ($user === "" || $hash === "") json_out(503, ["error" => "Farm Club admin is not configured on this server."]);
    json_out(401, ["error" => "Administrator credentials are incorrect."]);
  }
  $token = bin2hex(random_bytes(24));
  $staffRole = $staff ? $staff["role"] : "super_administrator";
  $db->prepare("INSERT INTO sessions (token, farmer_id, role, staff_role, created_at) VALUES (?, ?, ?, ?, ?)")->execute([$token, $staff ? $staff["id"] : null, "admin", $staffRole, gmdate("c")]);
  setcookie("sfc_admin", $token, ["expires" => time() + 43200, "path" => "/", "httponly" => true, "samesite" => "Lax", "secure" => (!empty($_SERVER["HTTPS"]) && $_SERVER["HTTPS"] !== "off")]);
  json_out(200, ["admin" => ["username" => $staff ? $staff["username"] : $user, "role" => $staffRole]]);
}

$adminSession = current_session($db, "sfc_admin");
if ($method === "GET" && $path === "/admin/me") {
  if (!$adminSession || ($adminSession["role"] ?? "") !== "admin") json_out(401, ["error" => "Administrator sign-in required."]);
  json_out(200, ["admin" => ["role" => ($adminSession["staff_role"] ?? "") !== "" ? $adminSession["staff_role"] : "super_administrator"]]);
}

if (substr($path, 0, 7) === "/admin/" && (!$adminSession || ($adminSession["role"] ?? "") !== "admin")) {
  json_out(401, ["error" => "Administrator sign-in required."]);
}

if ($adminSession && substr($path, 0, 7) === "/admin/" && !can_access_admin_path(($adminSession["staff_role"] ?? "") !== "" ? $adminSession["staff_role"] : "super_administrator", $path, $method)) {
  json_out(403, ["error" => "This staff role cannot use that Farm Club module."]);
}

if ($method === "GET" && $path === "/admin/farmers") {
  $q = strtolower(trim((string)($_GET["q"] ?? "")));
  $category = trim((string)($_GET["category"] ?? ""));
  $farmers = array_map("public_farmer", $db->query("SELECT * FROM farmers ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC));
  if ($q !== "") {
    $farmers = array_values(array_filter($farmers, function ($f) use ($q) {
      $hay = strtolower(implode(" ", [$f["full_name"], $f["farm_name"], $f["mobile"], $f["city"], $f["district"], $f["membership_number"]]));
      return strpos($hay, $q) !== false;
    }));
  }
  if ($category !== "") {
    $farmers = array_values(array_filter($farmers, fn($f) => $f["farm_category"] === $category));
  }
  json_out(200, ["farmers" => $farmers]);
}

if ($method === "PATCH" && preg_match('#^/admin/farmers/([a-z0-9]+)$#', $path, $m)) {
  $body = body_json();
  $stmt = $db->prepare("SELECT * FROM farmers WHERE id = ?");
  $stmt->execute([$m[1]]);
  $farmer = $stmt->fetch(PDO::FETCH_ASSOC);
  if (!$farmer) json_out(404, ["error" => "Farmer not found."]);
  $verification = $body["verificationStatus"] ?? $farmer["verification_status"];
  $planId = $body["membershipPlanId"] ?? $farmer["membership_plan_id"];
  $status = $body["membershipStatus"] ?? $farmer["membership_status"];
  if (!empty($body["confirmPayment"]) && $planId !== "basic") $status = "active";
  $expires = array_key_exists("membershipExpiresAt", $body) ? ($body["membershipExpiresAt"] ?: null) : ($status === "active" && $farmer["membership_status"] !== "active" ? gmdate("c", time() + 365 * 24 * 3600) : $farmer["membership_expires_at"]);
  $fullName = array_key_exists("fullName", $body) ? trim((string)$body["fullName"]) : $farmer["full_name"];
  $farmName = array_key_exists("farmName", $body) ? trim((string)$body["farmName"]) : $farmer["farm_name"];
  $mobile = $farmer["mobile"];
  if (array_key_exists("mobile", $body)) {
    $mobile = normalize_pk_mobile((string)$body["mobile"]);
    if (!$mobile) json_out(422, ["error" => "Enter a valid Pakistani mobile number."]);
    $dup = $db->prepare("SELECT id FROM farmers WHERE mobile = ? AND id != ?");
    $dup->execute([$mobile, $farmer["id"]]);
    if ($dup->fetch()) json_out(409, ["error" => "Another farm already uses this mobile number."]);
  }
  if ($fullName === "" || $farmName === "") json_out(422, ["error" => "Farmer name and farm name are required."]);
  $category = array_key_exists("farmCategory", $body) ? (string)$body["farmCategory"] : $farmer["farm_category"];
  if (!in_array($category, ["poultry", "dairy_livestock"], true)) json_out(422, ["error" => "Select poultry or dairy / livestock."]);
  $db->prepare("UPDATE farmers SET full_name = ?, farm_name = ?, mobile = ?, whatsapp = ?, email = ?, province = ?, district = ?, city = ?, farm_address = ?, farm_category = ?, farm_capacity = ?, purchasing_requirements = ?, preferred_contact = ?, requested_plan_id = ?, verification_status = ?, membership_plan_id = ?, membership_status = ?, membership_expires_at = ? WHERE id = ?")
    ->execute([
      $fullName,
      $farmName,
      $mobile,
      array_key_exists("whatsapp", $body) ? (normalize_pk_mobile((string)$body["whatsapp"]) ?: trim((string)$body["whatsapp"])) : $farmer["whatsapp"],
      array_key_exists("email", $body) ? trim((string)$body["email"]) : $farmer["email"],
      array_key_exists("province", $body) ? trim((string)$body["province"]) : $farmer["province"],
      array_key_exists("district", $body) ? trim((string)$body["district"]) : $farmer["district"],
      array_key_exists("city", $body) ? trim((string)$body["city"]) : $farmer["city"],
      array_key_exists("farmAddress", $body) ? trim((string)$body["farmAddress"]) : $farmer["farm_address"],
      $category,
      array_key_exists("farmCapacity", $body) ? trim((string)$body["farmCapacity"]) : $farmer["farm_capacity"],
      array_key_exists("purchasingRequirements", $body) ? trim((string)$body["purchasingRequirements"]) : $farmer["purchasing_requirements"],
      array_key_exists("preferredContact", $body) ? trim((string)$body["preferredContact"]) : $farmer["preferred_contact"],
      array_key_exists("requestedPlanId", $body) ? trim((string)$body["requestedPlanId"]) : $farmer["requested_plan_id"],
      $verification,
      $planId,
      $status,
      $expires,
      $farmer["id"],
    ]);
  if (!empty($body["confirmPayment"]) && $planId !== "basic") notify_farmer($db, $farmer["id"], "Membership payment confirmed", "Your paid Farm Club membership is now active.", "renewal");
  if (($body["verificationStatus"] ?? "") === "verified") notify_farmer($db, $farmer["id"], "Farm verified", "Synergy has verified your farm. You can now submit commercial reservations.", "account");
  $stmt->execute([$farmer["id"]]);
  json_out(200, ["farmer" => public_farmer($stmt->fetch(PDO::FETCH_ASSOC))]);
}

if ($method === "GET" && $path === "/admin/export") {
  header("Content-Type: text/csv");
  header("Content-Disposition: attachment; filename=farm-club-farmers.csv");
  $rows = $db->query("SELECT membership_number, full_name, farm_name, mobile, email, province, district, city, farm_category, membership_plan_id, membership_status, verification_status, created_at FROM farmers")->fetchAll(PDO::FETCH_ASSOC);
  $out = fopen("php://output", "w");
  if ($rows) fputcsv($out, array_keys($rows[0]));
  foreach ($rows as $row) fputcsv($out, array_map("csv_cell", $row));
  fclose($out);
  exit;
}

if ($method === "GET" && $path === "/admin/plans") {
  json_out(200, ["plans" => array_map("plan_row", $db->query("SELECT * FROM plans")->fetchAll(PDO::FETCH_ASSOC))]);
}

if ($method === "PATCH" && preg_match('#^/admin/plans/([a-z]+)$#', $path, $m)) {
  $body = body_json();
  $stmt = $db->prepare("SELECT * FROM plans WHERE id = ?");
  $stmt->execute([$m[1]]);
  $plan = $stmt->fetch(PDO::FETCH_ASSOC);
  if (!$plan) json_out(404, ["error" => "Plan not found."]);
  $price = array_key_exists("pricePkr", $body) && $body["pricePkr"] !== "" && $body["pricePkr"] !== null ? (int)$body["pricePkr"] : null;
  if (($body["pricePkr"] ?? null) === 0 || ($body["pricePkr"] ?? null) === "0") $price = 0;
  $billing = $body["billing"] ?? ($price === 0 ? "Free" : ($price === null ? "Negotiated" : "Rs " . number_format($price) . " / year"));
  $name = trim((string)($body["name"] ?? $plan["name"]));
  if ($name === "") json_out(422, ["error" => "Plan name is required."]);
  $db->prepare("UPDATE plans SET name = ?, price_pkr = ?, billing = ?, summary = ? WHERE id = ?")
    ->execute([$name, $price, $billing, $body["summary"] ?? $plan["summary"], $plan["id"]]);
  $stmt->execute([$plan["id"]]);
  json_out(200, ["plan" => plan_row($stmt->fetch(PDO::FETCH_ASSOC))]);
}

handle_commercial_request($db, $method, $path, $adminSession ?? null);
handle_retention_request($db, $method, $path, $adminSession ?? null);
handle_scale_request($db, $method, $path, $adminSession ?? null);
handle_content_request($db, $method, $path, $adminSession ?? null);
handle_credit_request($db, $method, $path, $adminSession ?? null);

json_out(404, ["error" => "Farm Club endpoint not found."]);
