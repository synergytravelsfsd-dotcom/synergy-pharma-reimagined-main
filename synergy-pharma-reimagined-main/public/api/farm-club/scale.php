<?php
declare(strict_types=1);

function scale_id(): string {
  return bin2hex(random_bytes(8));
}

function scale_now(): string {
  return gmdate("c");
}

function scale_money($value): int {
  return (int)round((float)$value);
}

function scale_setting(PDO $db, string $key, string $fallback = ""): string {
  $stmt = $db->prepare("SELECT value FROM settings WHERE key = ?");
  $stmt->execute([$key]);
  $value = $stmt->fetchColumn();
  return $value === false ? $fallback : (string)$value;
}

function scale_set_setting(PDO $db, string $key, string $value): void {
  $db->prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")->execute([$key, $value]);
}

function can_access_admin_path(string $role, string $path, string $method = "GET"): bool {
  if ($path === "/admin/me" || $path === "/admin/login") return true;
  if ($role === "super_administrator") return true;
  $starts = function (...$prefixes) use ($path) {
    foreach ($prefixes as $prefix) {
      if ($path === $prefix || strpos($path, $prefix . "/") === 0 || strpos($path, $prefix) === 0) return true;
    }
    return false;
  };
  if ($role === "ceo") return $starts("/admin/reports", "/admin/analytics", "/admin/targets", "/admin/farmers", "/admin/export", "/admin/plans", "/admin/regions", "/admin/marketing-spend", "/admin/deletions", "/admin/credit");
  if ($role === "finance") return $starts("/admin/reports", "/admin/advances", "/admin/renewals", "/admin/loyalty", "/admin/bookings", "/admin/expenses", "/admin/farmers", "/admin/settings", "/admin/marketing-spend", "/admin/credit");
  if ($role === "sales") return $starts("/admin/farmers", "/admin/export", "/admin/regions", "/admin/officers", "/admin/ambassadors", "/admin/referrals", "/admin/directory", "/admin/analytics", "/admin/campaigns") || ($method === "GET" && $starts("/admin/credit"));
  if ($role === "procurement") return $starts("/admin/products", "/admin/campaigns", "/admin/collective", "/admin/bookings", "/admin/costs", "/admin/uploads") || ($starts("/admin/credit/shipments") || ($method === "GET" && $path === "/admin/credit"));
  if ($role === "credit_controller") return $starts("/admin/credit", "/admin/farmers", "/admin/bookings");
  if ($role === "farm_relationship") return $starts("/admin/farmers") || ($method === "GET" && $starts("/admin/credit"));
  if ($role === "regulatory") return $starts("/admin/products", "/admin/campaigns", "/admin/knowledge") && ($method === "GET" || $method === "PATCH" || $method === "POST");
  if ($role === "technical_support") return $starts("/admin/tickets", "/admin/farmers", "/admin/notifications", "/admin/knowledge");
  if ($role === "customer_support") return $starts("/admin/tickets", "/admin/farmers", "/admin/notifications", "/admin/deletions");
  return false;
}

function ensure_scale_schema(PDO $db): void {
  $db->exec("
    CREATE TABLE IF NOT EXISTS territories (id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS territory_districts (territory_id TEXT NOT NULL, province TEXT NOT NULL, district TEXT NOT NULL, PRIMARY KEY (province, district));
    CREATE TABLE IF NOT EXISTS sales_officers (id TEXT PRIMARY KEY, name TEXT NOT NULL, mobile TEXT, territory_id TEXT NOT NULL, active INTEGER NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS farm_ambassadors (id TEXT PRIMARY KEY, farmer_id TEXT UNIQUE NOT NULL, code TEXT UNIQUE NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS referral_records (id TEXT PRIMARY KEY, ambassador_id TEXT NOT NULL, referred_farmer_id TEXT UNIQUE NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, verified_at TEXT);
    CREATE TABLE IF NOT EXISTS analytics_events (id TEXT PRIMARY KEY, event_type TEXT NOT NULL, path TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS growth_targets (year INTEGER PRIMARY KEY, registered_farms INTEGER NOT NULL, paid_members INTEGER NOT NULL, active_purchasing_farms INTEGER NOT NULL, annual_product_sales_pkr INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS operating_expenses (id TEXT PRIMARY KEY, period TEXT NOT NULL, amount_pkr INTEGER NOT NULL, notes TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS product_costs (product_id TEXT PRIMARY KEY, unit_cost_pkr INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS staff_users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL, active INTEGER NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS support_tickets (id TEXT PRIMARY KEY, farmer_id TEXT NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
  ");
  foreach ([
    "ALTER TABLE farmers ADD COLUMN territory_id TEXT",
    "ALTER TABLE farmers ADD COLUMN sales_officer_id TEXT",
    "ALTER TABLE sessions ADD COLUMN staff_role TEXT",
    "ALTER TABLE import_campaigns ADD COLUMN territory_id TEXT",
    "ALTER TABLE collective_campaigns ADD COLUMN territory_id TEXT",
  ] as $sql) {
    try { $db->exec($sql); } catch (Throwable $e) { /* exists */ }
  }
  $count = (int)$db->query("SELECT COUNT(*) FROM territories")->fetchColumn();
  if ($count === 0) {
    $territories = [
      ["central_punjab", "Central Punjab"], ["south_punjab", "South Punjab"], ["north_punjab", "North Punjab"],
      ["sindh", "Sindh"], ["kpk", "Khyber Pakhtunkhwa"], ["balochistan", "Balochistan"],
      ["islamabad", "Islamabad Capital Territory"], ["gilgit_baltistan", "Gilgit-Baltistan"], ["ajk", "Azad Jammu & Kashmir"],
    ];
    $insertT = $db->prepare("INSERT INTO territories (id, name, active) VALUES (?, ?, 1)");
    foreach ($territories as $row) $insertT->execute($row);
    $map = [
      ["Punjab", "Faisalabad", "central_punjab"], ["Punjab", "Lahore", "central_punjab"], ["Punjab", "Sheikhupura", "central_punjab"],
      ["Punjab", "Okara", "central_punjab"], ["Punjab", "Kasur", "central_punjab"], ["Punjab", "Jhang", "central_punjab"],
      ["Punjab", "Sahiwal", "central_punjab"], ["Punjab", "Gujranwala", "central_punjab"], ["Punjab", "Sialkot", "central_punjab"],
      ["Punjab", "Gujrat", "central_punjab"], ["Punjab", "Multan", "south_punjab"], ["Punjab", "Bahawalpur", "south_punjab"],
      ["Punjab", "Rahim Yar Khan", "south_punjab"], ["Punjab", "Khanewal", "south_punjab"], ["Punjab", "Muzaffargarh", "south_punjab"],
      ["Punjab", "Dera Ghazi Khan", "south_punjab"], ["Punjab", "Rawalpindi", "north_punjab"], ["Punjab", "Sargodha", "north_punjab"],
      ["Punjab", "Mianwali", "north_punjab"], ["Punjab", "Attock", "north_punjab"],
      ["Sindh", "Karachi", "sindh"], ["Sindh", "Hyderabad", "sindh"], ["Sindh", "Sukkur", "sindh"], ["Sindh", "Larkana", "sindh"],
      ["Sindh", "Mirpurkhas", "sindh"], ["Sindh", "Nawabshah", "sindh"], ["Sindh", "Thatta", "sindh"], ["Sindh", "Badin", "sindh"],
      ["Khyber Pakhtunkhwa", "Peshawar", "kpk"], ["Khyber Pakhtunkhwa", "Mardan", "kpk"], ["Khyber Pakhtunkhwa", "Abbottabad", "kpk"],
      ["Khyber Pakhtunkhwa", "Swat", "kpk"], ["Khyber Pakhtunkhwa", "Mansehra", "kpk"], ["Khyber Pakhtunkhwa", "Kohat", "kpk"],
      ["Khyber Pakhtunkhwa", "Dera Ismail Khan", "kpk"], ["Khyber Pakhtunkhwa", "Charsadda", "kpk"],
      ["Balochistan", "Quetta", "balochistan"], ["Balochistan", "Gwadar", "balochistan"], ["Balochistan", "Khuzdar", "balochistan"],
      ["Balochistan", "Turbat", "balochistan"], ["Balochistan", "Sibi", "balochistan"], ["Balochistan", "Loralai", "balochistan"],
      ["Balochistan", "Chaman", "balochistan"], ["Islamabad Capital Territory", "Islamabad", "islamabad"],
      ["Gilgit-Baltistan", "Gilgit", "gilgit_baltistan"], ["Gilgit-Baltistan", "Skardu", "gilgit_baltistan"],
      ["Gilgit-Baltistan", "Hunza", "gilgit_baltistan"], ["Gilgit-Baltistan", "Ghizer", "gilgit_baltistan"],
      ["Azad Jammu & Kashmir", "Muzaffarabad", "ajk"], ["Azad Jammu & Kashmir", "Mirpur", "ajk"],
      ["Azad Jammu & Kashmir", "Kotli", "ajk"], ["Azad Jammu & Kashmir", "Rawalakot", "ajk"],
    ];
    $insertD = $db->prepare("INSERT OR IGNORE INTO territory_districts (territory_id, province, district) VALUES (?, ?, ?)");
    foreach ($map as $row) $insertD->execute([$row[2], $row[0], $row[1]]);
  }
  if ((int)$db->query("SELECT COUNT(*) FROM growth_targets")->fetchColumn() === 0) {
    $insert = $db->prepare("INSERT INTO growth_targets (year, registered_farms, paid_members, active_purchasing_farms, annual_product_sales_pkr) VALUES (?, ?, ?, ?, ?)");
    $insert->execute([2027, 500, 150, 250, 300000000]);
    $insert->execute([2028, 1500, 600, 800, 1200000000]);
    $insert->execute([2029, 3500, 1500, 1800, 3240000000]);
  }
  if (scale_setting($db, "payment_provider") === "") scale_set_setting($db, "payment_provider", "manual_bank_transfer");
  if (scale_setting($db, "messaging_provider") === "") scale_set_setting($db, "messaging_provider", "whatsapp_click_to_chat");
  foreach ($db->query("SELECT id, province, district FROM farmers WHERE territory_id IS NULL OR territory_id = ''")->fetchAll(PDO::FETCH_ASSOC) as $farmer) {
    assign_farmer_territory($db, $farmer["id"], (string)$farmer["province"], (string)$farmer["district"]);
  }
}

function assign_farmer_territory(PDO $db, string $farmerId, string $province, string $district): void {
  $stmt = $db->prepare("SELECT territory_id FROM territory_districts WHERE province = ? AND district = ?");
  $stmt->execute([$province, $district]);
  $territoryId = $stmt->fetchColumn();
  if ($territoryId) $db->prepare("UPDATE farmers SET territory_id = ? WHERE id = ?")->execute([$territoryId, $farmerId]);
}

function record_analytics_event(PDO $db, string $eventType, array $payload = []): void {
  $db->prepare("INSERT INTO analytics_events (id, event_type, path, utm_source, utm_medium, utm_campaign, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    ->execute([scale_id(), $eventType, substr((string)($payload["path"] ?? ""), 0, 200) ?: null, substr((string)($payload["utmSource"] ?? ""), 0, 80) ?: null, substr((string)($payload["utmMedium"] ?? ""), 0, 80) ?: null, substr((string)($payload["utmCampaign"] ?? ""), 0, 80) ?: null, scale_now()]);
}

function apply_referral(PDO $db, array $farmer, $referralCode): void {
  $code = strtoupper(trim((string)$referralCode));
  if ($code === "") return;
  $stmt = $db->prepare("SELECT * FROM farm_ambassadors WHERE code = ? AND status = 'active'");
  $stmt->execute([$code]);
  $ambassador = $stmt->fetch(PDO::FETCH_ASSOC);
  if (!$ambassador || $ambassador["farmer_id"] === $farmer["id"]) return;
  $mobileStmt = $db->prepare("SELECT mobile FROM farmers WHERE id = ?");
  $mobileStmt->execute([$ambassador["farmer_id"]]);
  if ((string)$mobileStmt->fetchColumn() === (string)$farmer["mobile"]) return;
  $exists = $db->prepare("SELECT id FROM referral_records WHERE referred_farmer_id = ?");
  $exists->execute([$farmer["id"]]);
  if ($exists->fetch()) return;
  $db->prepare("INSERT INTO referral_records (id, ambassador_id, referred_farmer_id, status, created_at, verified_at) VALUES (?, ?, ?, 'pending', ?, NULL)")
    ->execute([scale_id(), $ambassador["id"], $farmer["id"], scale_now()]);
}

function authenticate_staff(PDO $db, string $username, string $password): ?array {
  $stmt = $db->prepare("SELECT * FROM staff_users WHERE username = ? AND active = 1");
  $stmt->execute([trim($username)]);
  $staff = $stmt->fetch(PDO::FETCH_ASSOC);
  if (!$staff || !password_verify($password, $staff["password_hash"])) return null;
  return $staff;
}

function scale_period_bounds(string $period): array {
  $year = (int)gmdate("Y");
  $month = (int)gmdate("n");
  if ($period === "year") return [gmdate("c", gmmktime(0, 0, 0, 1, 1, $year)), gmdate("c", gmmktime(0, 0, 0, 1, 1, $year + 1))];
  if ($period === "quarter") {
    $start = (int)(floor(($month - 1) / 3) * 3) + 1;
    return [gmdate("c", gmmktime(0, 0, 0, $start, 1, $year)), gmdate("c", gmmktime(0, 0, 0, $start + 3, 1, $year))];
  }
  return [gmdate("c", gmmktime(0, 0, 0, $month, 1, $year)), gmdate("c", gmmktime(0, 0, 0, $month + 1, 1, $year))];
}

function scale_report(PDO $db, string $period): array {
  [$from, $to] = scale_period_bounds($period);
  $farmers = $db->query("SELECT * FROM farmers")->fetchAll(PDO::FETCH_ASSOC);
  $bookings = $db->query("SELECT * FROM pre_bookings")->fetchAll(PDO::FETCH_ASSOC);
  $advances = $db->query("SELECT * FROM customer_advances")->fetchAll(PDO::FETCH_ASSOC);
  $advanceTx = $db->query("SELECT * FROM advance_transactions")->fetchAll(PDO::FETCH_ASSOC);
  $plans = [];
  foreach ($db->query("SELECT * FROM plans")->fetchAll(PDO::FETCH_ASSOC) as $plan) $plans[$plan["id"]] = $plan;
  $loyalty = $db->query("SELECT * FROM loyalty_accounts")->fetchAll(PDO::FETCH_ASSOC);
  $costs = [];
  foreach ($db->query("SELECT * FROM product_costs")->fetchAll(PDO::FETCH_ASSOC) as $row) $costs[$row["product_id"]] = (int)$row["unit_cost_pkr"];
  $confirmed = array_values(array_filter($bookings, fn($row) => $row["booking_status"] === "confirmed"));
  $periodConfirmed = array_values(array_filter($confirmed, fn($row) => $row["created_at"] >= $from && $row["created_at"] < $to));
  $periodBookings = array_values(array_filter($bookings, fn($row) => $row["created_at"] >= $from && $row["created_at"] < $to));
  $paidMembers = array_values(array_filter($farmers, fn($farmer) => $farmer["membership_plan_id"] !== "basic" && $farmer["membership_status"] === "active"));
  $membershipRevenue = 0;
  foreach ($paidMembers as $farmer) $membershipRevenue += scale_money($plans[$farmer["membership_plan_id"]]["price_pkr"] ?? 0);
  $salesRevenue = 0;
  foreach ($periodConfirmed as $row) $salesRevenue += scale_money($row["order_value_pkr"]);
  $cashReceived = 0;
  foreach ($periodBookings as $row) if ($row["payment_status"] === "verified") $cashReceived += scale_money($row["deposit_pkr"]);
  foreach ($advanceTx as $row) if ($row["kind"] === "advance_received" && $row["status"] === "verified" && $row["created_at"] >= $from && $row["created_at"] < $to) $cashReceived += scale_money($row["amount_pkr"]);
  $advanceLiabilities = 0;
  $promoLiabilities = 0;
  foreach ($advances as $row) {
    $advanceLiabilities += scale_money($row["balance_pkr"]);
    $promoLiabilities += scale_money($row["promo_credit_pkr"]);
  }
  foreach ($loyalty as $row) $promoLiabilities += scale_money($row["balance_pkr"]);
  $refundLiabilities = 0;
  foreach ($bookings as $row) if ($row["booking_status"] === "cancelled" && $row["payment_status"] === "verified") $refundLiabilities += scale_money($row["deposit_pkr"]);
  $confirmedByFarmer = [];
  foreach ($confirmed as $row) $confirmedByFarmer[$row["farmer_id"]] = ($confirmedByFarmer[$row["farmer_id"]] ?? 0) + 1;
  $purchasingFarms = count($confirmedByFarmer);
  $repeatFarms = count(array_filter($confirmedByFarmer, fn($count) => $count > 1));
  $cogs = 0;
  $costed = 0;
  foreach ($periodConfirmed as $row) {
    $stmt = $db->prepare("SELECT product_id FROM import_campaigns WHERE id = ?");
    $stmt->execute([$row["campaign_id"]]);
    $productId = $stmt->fetchColumn();
    if ($productId && array_key_exists($productId, $costs)) {
      $cogs += $costs[$productId] * scale_money($row["quantity"]);
      $costed++;
    }
  }
  $grossProfit = count($periodConfirmed) && $costed === count($periodConfirmed) ? $salesRevenue - $cogs : null;
  $opex = 0;
  foreach ($db->query("SELECT * FROM operating_expenses")->fetchAll(PDO::FETCH_ASSOC) as $row) {
    $stamp = $row["period"] . "-01";
    if ($stamp >= substr($from, 0, 7) . "-01" && ($row["period"] . "-01T00:00:00+00:00") < $to) $opex += scale_money($row["amount_pkr"]);
  }
  $marketingSpend = 0;
  try {
    foreach ($db->query("SELECT * FROM marketing_spend")->fetchAll(PDO::FETCH_ASSOC) as $row) {
      if (($row["period"] . "-01") >= substr($from, 0, 7) . "-01" && (($row["period"] . "-01T00:00:00+00:00") < $to)) $marketingSpend += scale_money($row["amount_pkr"]);
    }
  } catch (Throwable $e) {
    $marketingSpend = 0;
  }
  $newFarms = count(array_filter($farmers, fn($farmer) => $farmer["created_at"] >= $from && $farmer["created_at"] < $to));
  $cac = $marketingSpend > 0 && $newFarms > 0 ? (int)round($marketingSpend / $newFarms) : null;
  $regions = [];
  foreach ($db->query("SELECT * FROM territories WHERE active = 1")->fetchAll(PDO::FETCH_ASSOC) as $territory) {
    $regionalFarmers = array_values(array_filter($farmers, fn($farmer) => ($farmer["territory_id"] ?? "") === $territory["id"]));
    $ids = array_column($regionalFarmers, "id");
    $regionalSales = 0;
    foreach ($periodConfirmed as $row) if (in_array($row["farmer_id"], $ids, true)) $regionalSales += scale_money($row["order_value_pkr"]);
    $regions[] = [
      "id" => $territory["id"],
      "name" => $territory["name"],
      "registeredFarms" => count($regionalFarmers),
      "paidMembers" => count(array_filter($regionalFarmers, fn($farmer) => $farmer["membership_plan_id"] !== "basic" && $farmer["membership_status"] === "active")),
      "salesRevenuePkr" => $regionalSales,
    ];
  }
  return [
    "period" => $period,
    "from" => $from,
    "to" => $to,
    "kpis" => [
      "totalRegisteredFarms" => count($farmers),
      "activePurchasingFarms" => $purchasingFarms,
      "paidMembers" => count($paidMembers),
      "membershipRevenuePkr" => $membershipRevenue,
      "monthlyRecurringMembershipPkr" => (int)round($membershipRevenue / 12),
      "productSalesPkr" => $salesRevenue,
      "cashReceivedPkr" => $cashReceived,
      "earnedRevenuePkr" => $salesRevenue,
      "customerAdvanceLiabilitiesPkr" => $advanceLiabilities,
      "promotionalCreditLiabilitiesPkr" => $promoLiabilities,
      "refundLiabilitiesPkr" => $refundLiabilities,
      "repeatPurchaseRate" => $purchasingFarms ? round(($repeatFarms / $purchasingFarms) * 1000) / 10 : 0,
      "averageOrderValuePkr" => count($periodConfirmed) ? (int)round($salesRevenue / count($periodConfirmed)) : 0,
      "campaignConversionRate" => count($periodBookings) ? round((count($periodConfirmed) / count($periodBookings)) * 1000) / 10 : 0,
      "grossProfitPkr" => $grossProfit,
      "operatingExpensesPkr" => $opex,
      "ebitdaPkr" => $grossProfit === null ? null : $grossProfit - $opex,
      "customerAcquisitionCostPkr" => $cac,
    ],
    "notes" => [
      "membershipRevenue" => "Membership revenue is estimated from currently active paid plans. It is not cash until finance records the transfer.",
      "advances" => "Customer advances are liabilities, not sales revenue or EBITDA.",
      "grossProfit" => $grossProfit === null ? "Gross profit stays unavailable until every confirmed product in the period has an administrator-entered unit cost." : "Gross profit uses administrator-entered unit costs.",
      "cac" => $cac === null ? "Customer acquisition cost stays blank until marketing spend is recorded. No spend figure is invented." : "Customer acquisition cost uses recorded marketing spend divided by farms registered in the period.",
      "ebitda" => "EBITDA uses earned sales margin minus recorded operating expenses. Advances are excluded.",
    ],
    "regions" => $regions,
    "targets" => $db->query("SELECT * FROM growth_targets ORDER BY year")->fetchAll(PDO::FETCH_ASSOC),
  ];
}

function handle_scale_request(PDO $db, string $method, string $path, ?array $adminSession): bool {
  if ($method === "GET" && $path === "/settings/analytics") {
    $ga4 = scale_setting($db, "ga4_measurement_id");
    json_out(200, [
      "ga4MeasurementId" => preg_match('/^G-[A-Z0-9]+$/', $ga4) ? $ga4 : "",
      "searchConsoleToken" => scale_setting($db, "search_console_token"),
      "paymentProvider" => scale_setting($db, "payment_provider", "manual_bank_transfer"),
      "messagingProvider" => scale_setting($db, "messaging_provider", "whatsapp_click_to_chat"),
    ]);
  }

  if ($method === "POST" && $path === "/analytics/events") {
    $body = body_json();
    $eventType = (string)($body["eventType"] ?? "");
    if ($eventType !== "page_view" && $eventType !== "whatsapp_click") json_out(422, ["error" => "Unsupported analytics event."]);
    record_analytics_event($db, $eventType, $body);
    json_out(201, ["success" => true]);
  }

  if ($method === "GET" && $path === "/me/scale") {
    $session = commercial_require_farmer($db);
    $stmt = $db->prepare("SELECT id, code, status, created_at FROM farm_ambassadors WHERE farmer_id = ?");
    $stmt->execute([$session["farmer_id"]]);
    $ambassador = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    $referrals = [];
    if ($ambassador) {
      $ref = $db->prepare("SELECT id, status, created_at, verified_at FROM referral_records WHERE ambassador_id = ? ORDER BY created_at DESC");
      $ref->execute([$ambassador["id"]]);
      $referrals = $ref->fetchAll(PDO::FETCH_ASSOC);
    }
    $tickets = $db->prepare("SELECT * FROM support_tickets WHERE farmer_id = ? ORDER BY created_at DESC");
    $tickets->execute([$session["farmer_id"]]);
    $farmer = $db->prepare("SELECT territory_id, sales_officer_id FROM farmers WHERE id = ?");
    $farmer->execute([$session["farmer_id"]]);
    $row = $farmer->fetch(PDO::FETCH_ASSOC) ?: [];
    json_out(200, ["ambassador" => $ambassador, "referrals" => $referrals, "tickets" => $tickets->fetchAll(PDO::FETCH_ASSOC), "territoryId" => $row["territory_id"] ?? null, "salesOfficerId" => $row["sales_officer_id"] ?? null]);
  }

  if ($method === "POST" && $path === "/me/ambassador") {
    $session = commercial_require_farmer($db);
    $farmer = commercial_farmer($db, $session["farmer_id"]);
    if (!$farmer || $farmer["verification_status"] !== "verified") json_out(422, ["error" => "Ambassador applications open after Synergy verifies the farm."]);
    $stmt = $db->prepare("SELECT * FROM farm_ambassadors WHERE farmer_id = ?");
    $stmt->execute([$farmer["id"]]);
    $existing = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($existing) json_out(200, ["ambassador" => $existing]);
    $ambassador = ["id" => scale_id(), "farmer_id" => $farmer["id"], "code" => "AMB-" . strtoupper(bin2hex(random_bytes(3))), "status" => "pending", "created_at" => scale_now()];
    $db->prepare("INSERT INTO farm_ambassadors (id, farmer_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)")
      ->execute([$ambassador["id"], $ambassador["farmer_id"], $ambassador["code"], $ambassador["status"], $ambassador["created_at"]]);
    notify_farmer($db, $farmer["id"], "Ambassador application received", "Your farm ambassador application is pending Synergy approval.", "account");
    json_out(201, ["ambassador" => $ambassador]);
  }

  if ($method === "POST" && $path === "/me/tickets") {
    $session = commercial_require_farmer($db);
    $body = body_json();
    $kind = in_array($body["kind"] ?? "", ["technical", "commercial", "order", "account"], true) ? $body["kind"] : "";
    $subject = substr(trim((string)($body["subject"] ?? "")), 0, 120);
    $text = substr(trim((string)($body["body"] ?? "")), 0, 1000);
    if ($kind === "" || $subject === "" || $text === "") json_out(422, ["error" => "Enter a support type, subject and message."]);
    $ticketId = scale_id();
    $db->prepare("INSERT INTO support_tickets (id, farmer_id, kind, subject, body, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)")
      ->execute([$ticketId, $session["farmer_id"], $kind, $subject, $text, scale_now()]);
    $stmt = $db->prepare("SELECT * FROM support_tickets WHERE id = ?");
    $stmt->execute([$ticketId]);
    json_out(201, ["ticket" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  $scaleAdmin = strpos($path, "/admin/regions") === 0 || strpos($path, "/admin/officers") === 0 || strpos($path, "/admin/directory") === 0
    || strpos($path, "/admin/ambassadors") === 0 || strpos($path, "/admin/referrals") === 0 || strpos($path, "/admin/reports") === 0
    || strpos($path, "/admin/analytics") === 0 || strpos($path, "/admin/targets") === 0 || strpos($path, "/admin/expenses") === 0
    || strpos($path, "/admin/costs") === 0 || strpos($path, "/admin/staff") === 0 || strpos($path, "/admin/tickets") === 0
    || strpos($path, "/admin/providers") === 0 || strpos($path, "/admin/assignments") === 0
    || preg_match('#^/admin/campaigns/[a-z0-9]+/territory$#', $path);
  if (!$scaleAdmin) return false;
  if (!$adminSession) json_out(401, ["error" => "Administrator sign-in required."]);
  $role = $adminSession["staff_role"] ?? "super_administrator";
  if ($role === "") $role = "super_administrator";
  if (!can_access_admin_path($role, $path, $method)) json_out(403, ["error" => "This staff role cannot use that Farm Club module."]);

  if ($method === "GET" && $path === "/admin/regions") {
    $farmers = $db->query("SELECT id, territory_id FROM farmers")->fetchAll(PDO::FETCH_ASSOC);
    $officers = $db->query("SELECT * FROM sales_officers ORDER BY name")->fetchAll(PDO::FETCH_ASSOC);
    $territories = [];
    foreach ($db->query("SELECT * FROM territories ORDER BY name")->fetchAll(PDO::FETCH_ASSOC) as $territory) {
      $districts = $db->prepare("SELECT province, district FROM territory_districts WHERE territory_id = ? ORDER BY district");
      $districts->execute([$territory["id"]]);
      $territory["districts"] = $districts->fetchAll(PDO::FETCH_ASSOC);
      $territory["registeredFarms"] = count(array_filter($farmers, fn($farmer) => ($farmer["territory_id"] ?? "") === $territory["id"]));
      $territory["officers"] = array_values(array_filter($officers, fn($officer) => $officer["territory_id"] === $territory["id"]));
      $territories[] = $territory;
    }
    json_out(200, ["territories" => $territories, "officers" => $officers, "unassignedFarms" => count(array_filter($farmers, fn($farmer) => empty($farmer["territory_id"])))]);
  }

  if ($method === "POST" && $path === "/admin/regions") {
    $body = body_json();
    $name = substr(trim((string)($body["name"] ?? "")), 0, 80);
    $territoryId = substr(trim((string)($body["id"] ?? strtolower(preg_replace('/[^a-z0-9]+/', "_", $name)))), 0, 40);
    if ($name === "" || $territoryId === "") json_out(422, ["error" => "Enter a territory name."]);
    $db->prepare("INSERT INTO territories (id, name, active) VALUES (?, ?, 1)")->execute([$territoryId, $name]);
    $stmt = $db->prepare("SELECT * FROM territories WHERE id = ?");
    $stmt->execute([$territoryId]);
    json_out(201, ["territory" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/regions/([a-z0-9_]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM territories WHERE id = ?");
    $stmt->execute([$m[1]]);
    $territory = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$territory) json_out(404, ["error" => "Territory not found."]);
    $name = array_key_exists("name", $body) ? substr(trim((string)$body["name"]), 0, 80) : $territory["name"];
    $active = array_key_exists("active", $body) ? (!empty($body["active"]) ? 1 : 0) : (int)$territory["active"];
    if ($name === "") json_out(422, ["error" => "Enter a territory name."]);
    $db->prepare("UPDATE territories SET name = ?, active = ? WHERE id = ?")->execute([$name, $active, $territory["id"]]);
    $stmt->execute([$territory["id"]]);
    json_out(200, ["territory" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/regions/districts") {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM territories WHERE id = ?");
    $stmt->execute([$body["territoryId"] ?? ""]);
    if (!$stmt->fetch()) json_out(404, ["error" => "Territory not found."]);
    $db->prepare("INSERT OR REPLACE INTO territory_districts (territory_id, province, district) VALUES (?, ?, ?)")
      ->execute([$body["territoryId"], trim((string)($body["province"] ?? "")), trim((string)($body["district"] ?? ""))]);
    json_out(200, ["success" => true]);
  }

  if ($method === "POST" && $path === "/admin/officers") {
    $body = body_json();
    $name = substr(trim((string)($body["name"] ?? "")), 0, 80);
    $stmt = $db->prepare("SELECT * FROM territories WHERE id = ?");
    $stmt->execute([$body["territoryId"] ?? ""]);
    $territory = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($name === "" || !$territory) json_out(422, ["error" => "Enter a sales officer name and territory."]);
    $officerId = scale_id();
    $db->prepare("INSERT INTO sales_officers (id, name, mobile, territory_id, active, created_at) VALUES (?, ?, ?, ?, 1, ?)")
      ->execute([$officerId, $name, trim((string)($body["mobile"] ?? "")) ?: null, $territory["id"], scale_now()]);
    $stmt = $db->prepare("SELECT * FROM sales_officers WHERE id = ?");
    $stmt->execute([$officerId]);
    json_out(201, ["officer" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/officers/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM sales_officers WHERE id = ?");
    $stmt->execute([$m[1]]);
    $officer = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$officer) json_out(404, ["error" => "Sales officer not found."]);
    $name = array_key_exists("name", $body) ? substr(trim((string)$body["name"]), 0, 80) : $officer["name"];
    $territoryId = $body["territoryId"] ?? $officer["territory_id"];
    $territoryStmt = $db->prepare("SELECT * FROM territories WHERE id = ?");
    $territoryStmt->execute([$territoryId]);
    if ($name === "" || !$territoryStmt->fetch()) json_out(422, ["error" => "Enter a sales officer name and territory."]);
    $active = array_key_exists("active", $body) ? (!empty($body["active"]) ? 1 : 0) : (int)$officer["active"];
    $db->prepare("UPDATE sales_officers SET name = ?, mobile = ?, territory_id = ?, active = ? WHERE id = ?")
      ->execute([$name, array_key_exists("mobile", $body) ? (trim((string)$body["mobile"]) ?: null) : $officer["mobile"], $territoryId, $active, $officer["id"]]);
    $stmt->execute([$officer["id"]]);
    json_out(200, ["officer" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && $path === "/admin/assignments") {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM farmers WHERE id = ?");
    $stmt->execute([$body["farmerId"] ?? ""]);
    $farmer = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$farmer) json_out(404, ["error" => "Farmer not found."]);
    $territoryId = $body["territoryId"] ?? $farmer["territory_id"];
    $officerId = array_key_exists("salesOfficerId", $body) && $body["salesOfficerId"] === "" ? null : ($body["salesOfficerId"] ?? $farmer["sales_officer_id"]);
    $db->prepare("UPDATE farmers SET territory_id = ?, sales_officer_id = ? WHERE id = ?")->execute([$territoryId ?: null, $officerId ?: null, $farmer["id"]]);
    json_out(200, ["success" => true]);
  }

  if ($method === "GET" && $path === "/admin/directory") {
    $city = strtolower(trim((string)($_GET["city"] ?? "")));
    $province = trim((string)($_GET["province"] ?? ""));
    $farms = $db->query("SELECT membership_number, farm_name, farm_category, city, district, province, territory_id, verification_status FROM farmers ORDER BY city, farm_name")->fetchAll(PDO::FETCH_ASSOC);
    if ($city !== "") $farms = array_values(array_filter($farms, fn($farm) => strpos(strtolower((string)$farm["city"]), $city) !== false));
    if ($province !== "") $farms = array_values(array_filter($farms, fn($farm) => $farm["province"] === $province));
    json_out(200, ["farms" => $farms]);
  }

  if ($method === "GET" && $path === "/admin/ambassadors") {
    json_out(200, ["ambassadors" => $db->query("SELECT farm_ambassadors.*, farmers.membership_number, farmers.farm_name FROM farm_ambassadors JOIN farmers ON farmers.id = farm_ambassadors.farmer_id ORDER BY farm_ambassadors.created_at DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/ambassadors/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM farm_ambassadors WHERE id = ?");
    $stmt->execute([$m[1]]);
    $ambassador = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$ambassador) json_out(404, ["error" => "Ambassador not found."]);
    $status = in_array($body["status"] ?? "", ["pending", "active", "suspended"], true) ? $body["status"] : $ambassador["status"];
    $db->prepare("UPDATE farm_ambassadors SET status = ? WHERE id = ?")->execute([$status, $ambassador["id"]]);
    notify_farmer($db, $ambassador["farmer_id"], "Ambassador status updated", "Your farm ambassador status is now " . $status . ".", "account");
    $stmt->execute([$ambassador["id"]]);
    json_out(200, ["ambassador" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/referrals") {
    json_out(200, ["referrals" => $db->query("SELECT referral_records.*, farm_ambassadors.code, farmers.membership_number, farmers.farm_name FROM referral_records JOIN farm_ambassadors ON farm_ambassadors.id = referral_records.ambassador_id JOIN farmers ON farmers.id = referral_records.referred_farmer_id ORDER BY referral_records.created_at DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/referrals/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM referral_records WHERE id = ?");
    $stmt->execute([$m[1]]);
    $referral = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$referral) json_out(404, ["error" => "Referral not found."]);
    $status = in_array($body["status"] ?? "", ["pending", "verified", "rejected"], true) ? $body["status"] : $referral["status"];
    $db->prepare("UPDATE referral_records SET status = ?, verified_at = ? WHERE id = ?")->execute([$status, $status === "verified" ? scale_now() : null, $referral["id"]]);
    if ($status === "verified") {
      $amb = $db->prepare("SELECT * FROM farm_ambassadors WHERE id = ?");
      $amb->execute([$referral["ambassador_id"]]);
      $ambassador = $amb->fetch(PDO::FETCH_ASSOC);
      $ruleStmt = $db->prepare("SELECT * FROM loyalty_rules WHERE id = 'referral'");
      $ruleStmt->execute();
      $rule = $ruleStmt->fetch(PDO::FETCH_ASSOC);
      if ($ambassador && $rule && (int)$rule["enabled"] === 1 && (int)$rule["fixed_pkr"] > 0) {
        $db->prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'earned', ?, 'pending', ?, ?, NULL, ?)")
          ->execute([scale_id(), "RW-" . date("Y") . "-" . bin2hex(random_bytes(2)), $ambassador["farmer_id"], (int)$rule["fixed_pkr"], $referral["id"], "Verified referral credit pending approval.", scale_now()]);
      }
      if ($ambassador) notify_farmer($db, $ambassador["farmer_id"], "Referral verified", "A referred farm was verified. Any referral credit stays pending until Synergy approves it.", "rewards");
    }
    $stmt->execute([$referral["id"]]);
    json_out(200, ["referral" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/reports") {
    $period = in_array($_GET["period"] ?? "month", ["month", "quarter", "year"], true) ? $_GET["period"] : "month";
    json_out(200, scale_report($db, $period));
  }

  if ($method === "GET" && $path === "/admin/reports/export") {
    $period = in_array($_GET["period"] ?? "month", ["month", "quarter", "year"], true) ? $_GET["period"] : "month";
    $report = scale_report($db, $period);
    header("Content-Type: text/csv; charset=utf-8");
    header("Content-Disposition: attachment; filename=farm-club-report.csv");
    echo "\xEF\xBB\xBFMetric,Value\n";
    foreach ($report["kpis"] as $key => $value) echo csv_cell($key) . "," . csv_cell($value === null ? "" : $value) . "\n";
    exit;
  }

  if ($method === "GET" && $path === "/admin/reports/export.xls") {
    $period = in_array($_GET["period"] ?? "month", ["month", "quarter", "year"], true) ? $_GET["period"] : "month";
    $report = scale_report($db, $period);
    header("Content-Type: application/vnd.ms-excel");
    header("Content-Disposition: attachment; filename=farm-club-report.xls");
    echo '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table><Row><Cell><Data ss:Type="String">Metric</Data></Cell><Cell><Data ss:Type="String">Value</Data></Cell></Row>';
    foreach ($report["kpis"] as $key => $value) {
      echo "<Row><Cell><Data ss:Type=\"String\">" . htmlspecialchars((string)$key, ENT_QUOTES, "UTF-8") . "</Data></Cell><Cell><Data ss:Type=\"String\">" . htmlspecialchars((string)($value === null ? "" : $value), ENT_QUOTES, "UTF-8") . "</Data></Cell></Row>";
    }
    echo "</Table></Worksheet></Workbook>";
    exit;
  }

  if ($method === "GET" && $path === "/admin/analytics") {
    $counts = [];
    foreach ($db->query("SELECT event_type, COUNT(*) AS c FROM analytics_events GROUP BY event_type")->fetchAll(PDO::FETCH_ASSOC) as $row) $counts[$row["event_type"]] = (int)$row["c"];
    $farmers = $db->query("SELECT membership_plan_id, membership_status, utm_source FROM farmers")->fetchAll(PDO::FETCH_ASSOC);
    $bookings = $db->query("SELECT booking_status, order_value_pkr FROM pre_bookings")->fetchAll(PDO::FETCH_ASSOC);
    $sources = [];
    foreach ($farmers as $farmer) {
      $key = $farmer["utm_source"] ?: "direct";
      $sources[$key] = ($sources[$key] ?? 0) + 1;
    }
    $confirmed = array_values(array_filter($bookings, fn($row) => $row["booking_status"] === "confirmed"));
    $revenue = 0;
    foreach ($confirmed as $row) $revenue += scale_money($row["order_value_pkr"]);
    json_out(200, [
      "visitors" => $counts["page_view"] ?? 0,
      "whatsappClicks" => $counts["whatsapp_click"] ?? 0,
      "registrations" => count($farmers),
      "membershipConversions" => count(array_filter($farmers, fn($farmer) => $farmer["membership_plan_id"] !== "basic" && $farmer["membership_status"] === "active")),
      "prebookSubmissions" => count($bookings),
      "confirmedReservations" => count($confirmed),
      "campaignRevenuePkr" => $revenue,
      "sources" => $sources,
    ]);
  }

  if ($method === "PATCH" && $path === "/admin/targets") {
    $body = body_json();
    $year = (int)($body["year"] ?? 0);
    if ($year < 2027 || $year > 2035) json_out(422, ["error" => "Enter a planning year."]);
    $db->prepare("INSERT INTO growth_targets (year, registered_farms, paid_members, active_purchasing_farms, annual_product_sales_pkr) VALUES (?, ?, ?, ?, ?) ON CONFLICT(year) DO UPDATE SET registered_farms = excluded.registered_farms, paid_members = excluded.paid_members, active_purchasing_farms = excluded.active_purchasing_farms, annual_product_sales_pkr = excluded.annual_product_sales_pkr")
      ->execute([$year, scale_money($body["registeredFarms"] ?? 0), scale_money($body["paidMembers"] ?? 0), scale_money($body["activePurchasingFarms"] ?? 0), scale_money($body["annualProductSalesPkr"] ?? 0)]);
    json_out(200, ["targets" => $db->query("SELECT * FROM growth_targets ORDER BY year")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/expenses") {
    $body = body_json();
    $period = substr((string)($body["period"] ?? ""), 0, 7);
    $amount = scale_money($body["amountPkr"] ?? 0);
    if (!preg_match('/^\d{4}-\d{2}$/', $period) || $amount <= 0) json_out(422, ["error" => "Enter a month and operating expense amount."]);
    $expenseId = scale_id();
    $db->prepare("INSERT INTO operating_expenses (id, period, amount_pkr, notes, created_at) VALUES (?, ?, ?, ?, ?)")
      ->execute([$expenseId, $period, $amount, substr((string)($body["notes"] ?? ""), 0, 200) ?: null, scale_now()]);
    $stmt = $db->prepare("SELECT * FROM operating_expenses WHERE id = ?");
    $stmt->execute([$expenseId]);
    json_out(201, ["expense" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && $path === "/admin/costs") {
    $body = body_json();
    $stmt = $db->prepare("SELECT id FROM products WHERE id = ?");
    $stmt->execute([$body["productId"] ?? ""]);
    if (!$stmt->fetch()) json_out(404, ["error" => "Product not found."]);
    $db->prepare("INSERT INTO product_costs (product_id, unit_cost_pkr) VALUES (?, ?) ON CONFLICT(product_id) DO UPDATE SET unit_cost_pkr = excluded.unit_cost_pkr")
      ->execute([$body["productId"], scale_money($body["unitCostPkr"] ?? 0)]);
    json_out(200, ["success" => true]);
  }

  if ($method === "GET" && $path === "/admin/staff") {
    json_out(200, ["staff" => $db->query("SELECT id, username, role, active, created_at FROM staff_users ORDER BY username")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/staff") {
    if ($role !== "super_administrator") json_out(403, ["error" => "Only a super administrator can create staff accounts."]);
    $body = body_json();
    $username = substr(trim((string)($body["username"] ?? "")), 0, 40);
    $password = (string)($body["password"] ?? "");
    $staffRole = in_array($body["role"] ?? "", ["super_administrator", "ceo", "finance", "sales", "procurement", "regulatory", "technical_support", "customer_support", "credit_controller", "farm_relationship"], true) ? $body["role"] : "";
    if ($username === "" || strlen($password) < 8 || $staffRole === "") json_out(422, ["error" => "Enter a username, password of at least 8 characters and a staff role."]);
    $staffId = scale_id();
    $db->prepare("INSERT INTO staff_users (id, username, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 1, ?)")
      ->execute([$staffId, $username, password_hash($password, PASSWORD_DEFAULT), $staffRole, scale_now()]);
    $stmt = $db->prepare("SELECT id, username, role, active, created_at FROM staff_users WHERE id = ?");
    $stmt->execute([$staffId]);
    json_out(201, ["staff" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/staff/([a-z0-9]+)$#', $path, $m)) {
    if ($role !== "super_administrator") json_out(403, ["error" => "Only a super administrator can edit staff accounts."]);
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM staff_users WHERE id = ?");
    $stmt->execute([$m[1]]);
    $staff = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$staff) json_out(404, ["error" => "Staff account not found."]);
    $username = array_key_exists("username", $body) ? substr(trim((string)$body["username"]), 0, 40) : $staff["username"];
    $staffRole = in_array($body["role"] ?? "", ["super_administrator", "ceo", "finance", "sales", "procurement", "regulatory", "technical_support", "customer_support", "credit_controller", "farm_relationship"], true) ? $body["role"] : $staff["role"];
    $active = array_key_exists("active", $body) ? (!empty($body["active"]) ? 1 : 0) : (int)$staff["active"];
    if ($username === "") json_out(422, ["error" => "Enter a staff username."]);
    $dup = $db->prepare("SELECT id FROM staff_users WHERE username = ? AND id != ?");
    $dup->execute([$username, $staff["id"]]);
    if ($dup->fetch()) json_out(409, ["error" => "Another staff account already uses this username."]);
    $password = (string)($body["password"] ?? "");
    if ($password !== "" && strlen($password) < 8) json_out(422, ["error" => "Staff password must be at least 8 characters."]);
    if ($password !== "") {
      $db->prepare("UPDATE staff_users SET username = ?, role = ?, active = ?, password_hash = ? WHERE id = ?")
        ->execute([$username, $staffRole, $active, password_hash($password, PASSWORD_DEFAULT), $staff["id"]]);
    } else {
      $db->prepare("UPDATE staff_users SET username = ?, role = ?, active = ? WHERE id = ?")
        ->execute([$username, $staffRole, $active, $staff["id"]]);
    }
    $stmt = $db->prepare("SELECT id, username, role, active, created_at FROM staff_users WHERE id = ?");
    $stmt->execute([$staff["id"]]);
    json_out(200, ["staff" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/tickets") {
    json_out(200, ["tickets" => $db->query("SELECT support_tickets.*, farmers.membership_number, farmers.farm_name FROM support_tickets JOIN farmers ON farmers.id = support_tickets.farmer_id ORDER BY support_tickets.created_at DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/tickets/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM support_tickets WHERE id = ?");
    $stmt->execute([$m[1]]);
    $ticket = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$ticket) json_out(404, ["error" => "Ticket not found."]);
    $status = in_array($body["status"] ?? "", ["open", "in_progress", "closed"], true) ? $body["status"] : $ticket["status"];
    $kind = in_array($body["kind"] ?? "", ["technical", "commercial", "order", "account"], true) ? $body["kind"] : $ticket["kind"];
    $subject = array_key_exists("subject", $body) ? substr(trim((string)$body["subject"]), 0, 160) : $ticket["subject"];
    $text = array_key_exists("body", $body) ? substr(trim((string)$body["body"]), 0, 4000) : $ticket["body"];
    if ($subject === "" || $text === "") json_out(422, ["error" => "Enter a ticket subject and details."]);
    $db->prepare("UPDATE support_tickets SET kind = ?, subject = ?, body = ?, status = ? WHERE id = ?")->execute([$kind, $subject, $text, $status, $ticket["id"]]);
    notify_farmer($db, $ticket["farmer_id"], "Support update", "Your support request \"" . $subject . "\" is now " . str_replace("_", " ", $status) . ".", "support");
    $stmt->execute([$ticket["id"]]);
    json_out(200, ["ticket" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/providers") {
    json_out(200, [
      "paymentProvider" => scale_setting($db, "payment_provider", "manual_bank_transfer"),
      "messagingProvider" => scale_setting($db, "messaging_provider", "whatsapp_click_to_chat"),
      "ga4MeasurementId" => scale_setting($db, "ga4_measurement_id"),
      "searchConsoleToken" => scale_setting($db, "search_console_token"),
      "onlinePaymentsEnabled" => false,
      "whatsappBusinessApiEnabled" => false,
      "notes" => [
        "payments" => "No approved online payment provider is connected. Manual bank-transfer verification remains in use.",
        "messaging" => "WhatsApp remains click-to-chat. A Business API is used only after Synergy authorises credentials on the server.",
      ],
    ]);
  }

  if ($method === "PATCH" && $path === "/admin/providers") {
    if ($role !== "super_administrator") json_out(403, ["error" => "Only a super administrator can change provider settings."]);
    $body = body_json();
    if (array_key_exists("ga4MeasurementId", $body)) {
      $ga4 = trim((string)$body["ga4MeasurementId"]);
      if ($ga4 !== "" && !preg_match('/^G-[A-Z0-9]+$/', $ga4)) json_out(422, ["error" => "Enter a GA4 measurement ID such as G-XXXXXXX, or leave it blank."]);
      scale_set_setting($db, "ga4_measurement_id", $ga4);
    }
    if (array_key_exists("searchConsoleToken", $body)) scale_set_setting($db, "search_console_token", substr(trim((string)$body["searchConsoleToken"]), 0, 120));
    scale_set_setting($db, "payment_provider", "manual_bank_transfer");
    scale_set_setting($db, "messaging_provider", "whatsapp_click_to_chat");
    json_out(200, ["success" => true]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/campaigns/([a-z0-9]+)/territory$#', $path, $m)) {
    $body = body_json();
    $db->prepare("UPDATE import_campaigns SET territory_id = ? WHERE id = ?")->execute([$body["territoryId"] ?? null, $m[1]]);
    json_out(200, ["success" => true]);
  }

  json_out(404, ["error" => "Farm Club endpoint not found."]);
  return true;
}
