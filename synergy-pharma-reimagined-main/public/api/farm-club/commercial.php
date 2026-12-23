<?php
declare(strict_types=1);

function commercial_id(): string {
  return bin2hex(random_bytes(8));
}

function commercial_now(): string {
  return gmdate("c");
}

function commercial_money($value): int {
  return (int)round((float)$value);
}

function commercial_optional_money($value): ?int {
  if ($value === null || $value === "") return null;
  return commercial_money($value);
}

function official_price_list_2026_12_15(): array {
  return [
    "Nutricet Liver" => ["pack" => "5 Ltr", "distributor" => 20700, "trader" => 24500, "farmer" => 26000],
    "Nutricet Livit" => ["pack" => "5 Ltr", "distributor" => 18625, "trader" => 22350, "farmer" => 23500],
    "Nutricet AD3EK" => ["pack" => "5 Ltr", "distributor" => 19500, "trader" => 23400, "farmer" => 24500],
    "Nutricet Selen" => ["pack" => "5 Ltr", "distributor" => 34000, "trader" => 40000, "farmer" => 42000],
    "Nutricet Tox" => ["pack" => "5 Ltr", "distributor" => 19000, "trader" => 23000, "farmer" => 23750],
    "Nutricet Ligo" => ["pack" => "5 Ltr", "distributor" => 16250, "trader" => 19500, "farmer" => 20500],
    "Nutricet Hydrat" => ["pack" => "5 Ltr", "distributor" => 16375, "trader" => 19700, "farmer" => 20500],
    "AquaCEET PP + Dosatron" => ["pack" => "5 Ltr", "distributor" => 14750, "trader" => 17500, "farmer" => 18500],
    "Elenco Tox" => ["pack" => "25 KG", "distributor" => null, "trader" => null, "farmer" => null, "availability" => "unavailable"],
    "DigeMax EE" => ["pack" => "10 Ltr", "distributor" => 120000, "trader" => 144000, "farmer" => 150000],
    "Eucalypsol" => ["pack" => "10 Ltr", "distributor" => 120000, "trader" => 144000, "farmer" => 150000],
    "Maji-TM 40" => ["pack" => "1 KG", "distributor" => 14000, "trader" => 16700, "farmer" => 17500],
    "Teno Flox 50 Liquid" => ["pack" => "1 Ltr", "distributor" => 4250, "trader" => 4950, "farmer" => 5300],
    "Mag Flush Powder" => ["pack" => "1 KG", "distributor" => 1600, "trader" => 1900, "farmer" => 2000],
    "Teflor 23 Liquid" => ["pack" => "1 Ltr", "distributor" => 5100, "trader" => 6100, "farmer" => 6400],
    "Menthromag-B" => ["pack" => "1 Ltr", "distributor" => 2350, "trader" => 2800, "farmer" => 3000],
    "Agri'Germ 1510" => ["pack" => "5 Ltr", "distributor" => 16000, "trader" => 19200, "farmer" => 20000],
    "Abreuval Tablet" => ["pack" => "1 Tablet", "distributor" => 550, "trader" => 700, "farmer" => 800],
  ];
}

function apply_official_price_list(PDO $db): void {
  $stmt = $db->prepare("SELECT value FROM settings WHERE key = ?");
  $stmt->execute(["price_list_effective_2026_12_15"]);
  if ($stmt->fetchColumn()) return;
  $find = $db->prepare("SELECT id FROM products WHERE name = ?");
  $update = $db->prepare("UPDATE products SET unit_price_pkr = ?, distributor_price_pkr = ?, trader_price_pkr = ?, price_pack_size = ?, availability = COALESCE(?, availability) WHERE id = ?");
  foreach (official_price_list_2026_12_15() as $name => $row) {
    $find->execute([$name]);
    $id = $find->fetchColumn();
    if (!$id) continue;
    $update->execute([
      $row["farmer"],
      $row["distributor"],
      $row["trader"],
      $row["pack"],
      $row["availability"] ?? null,
      $id,
    ]);
  }
  $db->prepare("INSERT INTO settings (key, value) VALUES (?, ?)")->execute(["price_list_effective_2026_12_15", "applied"]);
}

function seed_classified_products(PDO $db): void {
  $path = __DIR__ . "/../../products/catalogue.json";
  if (!is_file($path)) return;
  $catalogue = json_decode((string)file_get_contents($path), true);
  if (!is_array($catalogue) || !isset($catalogue["products"]) || !is_array($catalogue["products"])) return;
  $categories = ["nutritional-supplements", "biosecurity", "feed-additives", "phytobiotics", "veterinary-medicines"];
  $existing = $db->prepare("SELECT id, category, manufacturer_name, country_of_origin FROM products WHERE name = ?");
  $updateCategory = $db->prepare("UPDATE products SET category = ? WHERE id = ?");
  $updatePlaceholderOrigin = $db->prepare("UPDATE products SET manufacturer_name = ?, country_of_origin = ?, description = ?, pack_size = ?, image_path = ? WHERE id = ?");
  $insert = $db->prepare("INSERT INTO products (id, name, manufacturer_name, country_of_origin, pack_size, description, image_path, category, regulatory_status, availability, unit_price_pkr, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unavailable', NULL, ?)");
  foreach ($catalogue["products"] as $product) {
    $name = trim((string)($product["name"] ?? ""));
    if ($name === "") continue;
    $category = in_array($product["category"] ?? "", $categories, true) ? $product["category"] : null;
    $existing->execute([$name]);
    $current = $existing->fetch(PDO::FETCH_ASSOC);
    if ($current) {
      if ($category && ($current["category"] ?? "") !== $category) $updateCategory->execute([$category, $current["id"]]);
      if (($current["manufacturer_name"] ?? "") === "Synergy Pharma" && ($current["country_of_origin"] ?? "") === "To be confirmed") {
        $updatePlaceholderOrigin->execute([
          trim((string)($product["manufacturerName"] ?? $current["manufacturer_name"])),
          trim((string)($product["countryOfOrigin"] ?? $current["country_of_origin"])),
          trim((string)($product["description"] ?? "")),
          trim((string)($product["packSize"] ?? "")),
          $product["imagePath"] ?? null,
          $current["id"],
        ]);
      }
      continue;
    }
    $insert->execute([
      commercial_id(),
      $name,
      trim((string)($product["manufacturerName"] ?? "Synergy Pharma")),
      trim((string)($product["countryOfOrigin"] ?? "To be confirmed")),
      trim((string)($product["packSize"] ?? "")),
      trim((string)($product["description"] ?? "")),
      $product["imagePath"] ?? null,
      $category,
      commercial_now(),
    ]);
  }
}

function ensure_commercial_schema(PDO $db): void {
  $db->exec("
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      manufacturer_name TEXT NOT NULL,
      country_of_origin TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      description TEXT NOT NULL,
      image_path TEXT,
      category TEXT,
      regulatory_status TEXT NOT NULL,
      availability TEXT NOT NULL,
      unit_price_pkr INTEGER,
      distributor_price_pkr INTEGER,
      trader_price_pkr INTEGER,
      price_pack_size TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS import_campaigns (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      campaign_type TEXT NOT NULL,
      status TEXT NOT NULL,
      allocation_qty INTEGER NOT NULL,
      min_order_qty INTEGER NOT NULL,
      booking_price_pkr INTEGER NOT NULL,
      currency TEXT NOT NULL,
      deposit_percent INTEGER NOT NULL,
      booking_opens_at TEXT,
      booking_deadline TEXT NOT NULL,
      delivery_estimate TEXT NOT NULL,
      campaign_terms TEXT NOT NULL,
      refund_terms TEXT NOT NULL,
      regulatory_approved INTEGER NOT NULL,
      member_first INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pre_bookings (
      id TEXT PRIMARY KEY,
      reference TEXT UNIQUE NOT NULL,
      campaign_id TEXT NOT NULL,
      farmer_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_pkr INTEGER NOT NULL,
      order_value_pkr INTEGER NOT NULL,
      deposit_pkr INTEGER NOT NULL,
      balance_pkr INTEGER NOT NULL,
      payment_reference TEXT,
      payment_status TEXT NOT NULL,
      booking_status TEXT NOT NULL,
      supplier_confirmed INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collective_campaigns (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      status TEXT NOT NULL,
      target_qty INTEGER NOT NULL,
      min_group_qty INTEGER NOT NULL,
      proposed_price_pkr INTEGER NOT NULL,
      final_price_pkr INTEGER,
      booking_deadline TEXT NOT NULL,
      next_steps TEXT NOT NULL,
      refund_terms TEXT NOT NULL,
      regulatory_approved INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collective_reservations (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL,
      farmer_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      verified INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_advances (
      farmer_id TEXT PRIMARY KEY,
      balance_pkr INTEGER NOT NULL,
      promo_credit_pkr INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS advance_transactions (
      id TEXT PRIMARY KEY,
      public_ref TEXT,
      farmer_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      reference TEXT,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS advance_tiers (
      min_balance_pkr INTEGER PRIMARY KEY,
      promo_credit_pkr INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );
  ");
  try {
    $db->exec("ALTER TABLE advance_transactions ADD COLUMN public_ref TEXT");
  } catch (Throwable $e) {
    // Column already exists.
  }
  try {
    $db->exec("ALTER TABLE products ADD COLUMN category TEXT");
  } catch (Throwable $e) {
    // Column already exists.
  }
  foreach ([
    "ALTER TABLE products ADD COLUMN distributor_price_pkr INTEGER",
    "ALTER TABLE products ADD COLUMN trader_price_pkr INTEGER",
    "ALTER TABLE products ADD COLUMN price_pack_size TEXT",
  ] as $sql) {
    try {
      $db->exec($sql);
    } catch (Throwable $e) {
      // Column already exists.
    }
  }
  seed_classified_products($db);
  apply_official_price_list($db);
  $tierCount = (int)$db->query("SELECT COUNT(*) FROM advance_tiers")->fetchColumn();
  if ($tierCount === 0) {
    $insert = $db->prepare("INSERT INTO advance_tiers (min_balance_pkr, promo_credit_pkr) VALUES (?, ?)");
    $insert->execute([50000, 500]);
    $insert->execute([100000, 1500]);
    $insert->execute([250000, 5000]);
    $insert->execute([500000, 12500]);
  }
  $stmt = $db->prepare("SELECT value FROM settings WHERE key = ?");
  $stmt->execute(["bank_instructions"]);
  if (!$stmt->fetchColumn()) {
    $db->prepare("INSERT INTO settings (key, value) VALUES (?, ?)")->execute([
      "bank_instructions",
      "Transfer the booking deposit or purchasing advance to the Synergy Pharma account advised by finance, then submit the bank reference here. Synergy will verify the payment before any reservation is confirmed.",
    ]);
  }
}

function commercial_audit(PDO $db, string $actor, string $action, string $entity, ?string $entityId, ?string $details): void {
  $db->prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    ->execute([commercial_id(), $actor, $action, $entity, $entityId, $details, commercial_now()]);
}

function commercial_product(?array $row): ?array {
  if (!$row) return null;
  return [
    "id" => $row["id"],
    "name" => $row["name"],
    "manufacturerName" => $row["manufacturer_name"],
    "countryOfOrigin" => $row["country_of_origin"],
    "packSize" => $row["pack_size"],
    "description" => $row["description"],
    "imagePath" => $row["image_path"],
    "category" => $row["category"] ?? "",
    "regulatoryStatus" => $row["regulatory_status"],
    "availability" => $row["availability"],
    "unitPricePkr" => $row["unit_price_pkr"] === null ? null : (int)$row["unit_price_pkr"],
    "pricePackSize" => $row["price_pack_size"] ?? null,
  ];
}

function commercial_admin_product(?array $row): ?array {
  $product = commercial_product($row);
  if (!$product || !$row) return $product;
  $product["distributorPricePkr"] = ($row["distributor_price_pkr"] ?? null) === null ? null : (int)$row["distributor_price_pkr"];
  $product["traderPricePkr"] = ($row["trader_price_pkr"] ?? null) === null ? null : (int)$row["trader_price_pkr"];
  return $product;
}

function commercial_reserved_qty(PDO $db, string $campaignId): int {
  $stmt = $db->prepare("SELECT COALESCE(SUM(quantity), 0) FROM pre_bookings WHERE campaign_id = ? AND booking_status NOT IN ('cancelled', 'refunded')");
  $stmt->execute([$campaignId]);
  return (int)$stmt->fetchColumn();
}

function commercial_campaign(PDO $db, array $row): array {
  $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
  $stmt->execute([$row["product_id"]]);
  $reserved = commercial_reserved_qty($db, $row["id"]);
  return [
    "id" => $row["id"],
    "product" => commercial_product($stmt->fetch(PDO::FETCH_ASSOC) ?: null),
    "campaignType" => $row["campaign_type"],
    "status" => $row["status"],
    "allocationQty" => (int)$row["allocation_qty"],
    "reservedQty" => $reserved,
    "remainingQty" => max(0, (int)$row["allocation_qty"] - $reserved),
    "minOrderQty" => (int)$row["min_order_qty"],
    "bookingPricePkr" => (int)$row["booking_price_pkr"],
    "currency" => $row["currency"],
    "depositPercent" => (int)$row["deposit_percent"],
    "bookingOpensAt" => $row["booking_opens_at"],
    "bookingDeadline" => $row["booking_deadline"],
    "deliveryEstimate" => $row["delivery_estimate"],
    "campaignTerms" => $row["campaign_terms"],
    "refundTerms" => $row["refund_terms"],
    "regulatoryApproved" => (bool)$row["regulatory_approved"],
    "memberFirst" => (bool)$row["member_first"],
  ];
}

function commercial_collective(PDO $db, array $row): array {
  $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
  $stmt->execute([$row["product_id"]]);
  $qty = $db->prepare("SELECT COALESCE(SUM(quantity), 0) FROM collective_reservations WHERE campaign_id = ? AND verified = 1 AND status != 'cancelled'");
  $qty->execute([$row["id"]]);
  $farms = $db->prepare("SELECT COUNT(*) FROM collective_reservations WHERE campaign_id = ? AND verified = 1 AND status != 'cancelled'");
  $farms->execute([$row["id"]]);
  return [
    "id" => $row["id"],
    "product" => commercial_product($stmt->fetch(PDO::FETCH_ASSOC) ?: null),
    "status" => $row["status"],
    "targetQty" => (int)$row["target_qty"],
    "minGroupQty" => (int)$row["min_group_qty"],
    "verifiedQty" => (int)$qty->fetchColumn(),
    "participatingFarms" => (int)$farms->fetchColumn(),
    "proposedPricePkr" => (int)$row["proposed_price_pkr"],
    "finalPricePkr" => $row["final_price_pkr"] === null ? null : (int)$row["final_price_pkr"],
    "bookingDeadline" => $row["booking_deadline"],
    "nextSteps" => $row["next_steps"],
    "refundTerms" => $row["refund_terms"],
    "regulatoryApproved" => (bool)$row["regulatory_approved"],
  ];
}

function commercial_booking(PDO $db, array $row): array {
  $campaignStmt = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
  $campaignStmt->execute([$row["campaign_id"]]);
  $campaign = $campaignStmt->fetch(PDO::FETCH_ASSOC) ?: null;
  $productName = "";
  if ($campaign) {
    $productStmt = $db->prepare("SELECT name FROM products WHERE id = ?");
    $productStmt->execute([$campaign["product_id"]]);
    $productName = (string)$productStmt->fetchColumn();
  }
  $farmerStmt = $db->prepare("SELECT membership_number, farm_name FROM farmers WHERE id = ?");
  $farmerStmt->execute([$row["farmer_id"]]);
  $farmer = $farmerStmt->fetch(PDO::FETCH_ASSOC) ?: [];
  return [
    "id" => $row["id"],
    "reference" => $row["reference"],
    "campaignId" => $row["campaign_id"],
    "farmerId" => $row["farmer_id"],
    "membershipNumber" => $farmer["membership_number"] ?? "",
    "farmName" => $farmer["farm_name"] ?? "",
    "productName" => $productName,
    "quantity" => (int)$row["quantity"],
    "orderValuePkr" => (int)$row["order_value_pkr"],
    "depositPkr" => (int)$row["deposit_pkr"],
    "balancePkr" => (int)$row["balance_pkr"],
    "paymentReference" => $row["payment_reference"],
    "paymentStatus" => $row["payment_status"],
    "bookingStatus" => $row["booking_status"],
    "deliveryStatus" => $row["delivery_status"] ?? "not_dispatched",
    "supplierConfirmed" => (bool)$row["supplier_confirmed"],
    "campaignStatus" => $campaign["status"] ?? "",
    "deliveryEstimate" => $campaign["delivery_estimate"] ?? "",
    "createdAt" => $row["created_at"],
  ];
}

function commercial_next_ref(PDO $db, string $prefix): string {
  $year = date("Y");
  $like = $prefix . "-" . $year . "-%";
  if ($prefix === "PB") {
    $stmt = $db->prepare("SELECT reference FROM pre_bookings WHERE reference LIKE ? ORDER BY reference DESC LIMIT 1");
  } else {
    $stmt = $db->prepare("SELECT public_ref FROM advance_transactions WHERE public_ref LIKE ? ORDER BY public_ref DESC LIMIT 1");
  }
  $stmt->execute([$like]);
  $last = (string)$stmt->fetchColumn();
  $n = $last !== "" ? ((int)substr($last, strrpos($last, "-") + 1)) + 1 : 1;
  return $prefix . "-" . $year . "-" . str_pad((string)$n, 6, "0", STR_PAD_LEFT);
}

function commercial_require_farmer(PDO $db): array {
  $session = current_session($db, "sfc_session");
  if (!$session || empty($session["farmer_id"])) json_out(401, ["error" => "Please sign in to continue."]);
  return $session;
}

function commercial_farmer(PDO $db, string $farmerId): ?array {
  $stmt = $db->prepare("SELECT * FROM farmers WHERE id = ?");
  $stmt->execute([$farmerId]);
  $row = $stmt->fetch(PDO::FETCH_ASSOC);
  return $row ?: null;
}

function commercial_can_book(?array $farmer, bool $memberFirst): bool {
  if (!$farmer) return false;
  if (($farmer["verification_status"] ?? "") !== "verified") return false;
  if ($memberFirst && ($farmer["membership_status"] ?? "") !== "active") return false;
  return true;
}

function handle_commercial_request(PDO $db, string $method, string $path, ?array $adminSession): bool {
  $publicStatuses = ["upcoming", "open", "fully_reserved", "supplier_pending", "import_in_progress", "arrived", "ready_for_dispatch"];
  $campaignStatuses = array_merge(["draft"], $publicStatuses, ["completed", "cancelled"]);

  if ($method === "GET" && $path === "/products") {
    $rows = $db->query("SELECT * FROM products WHERE regulatory_status = 'approved' ORDER BY name")->fetchAll(PDO::FETCH_ASSOC);
    json_out(200, ["products" => array_map("commercial_product", $rows)]);
  }

  if ($method === "GET" && $path === "/campaigns") {
    $type = trim((string)($_GET["type"] ?? ""));
    $rows = $db->query("SELECT * FROM import_campaigns WHERE regulatory_approved = 1")->fetchAll(PDO::FETCH_ASSOC);
    $campaigns = [];
    foreach ($rows as $row) {
      if (!in_array($row["status"], $publicStatuses, true)) continue;
      if ($type !== "" && $row["campaign_type"] !== $type) continue;
      $campaign = commercial_campaign($db, $row);
      if (($campaign["product"]["regulatoryStatus"] ?? "") === "approved") $campaigns[] = $campaign;
    }
    json_out(200, ["campaigns" => $campaigns]);
  }

  if ($method === "GET" && $path === "/collective") {
    $rows = $db->query("SELECT * FROM collective_campaigns WHERE regulatory_approved = 1 AND status IN ('open', 'upcoming', 'unmet', 'confirmed', 'closed')")->fetchAll(PDO::FETCH_ASSOC);
    $campaigns = [];
    foreach ($rows as $row) {
      $campaign = commercial_collective($db, $row);
      if (($campaign["product"]["regulatoryStatus"] ?? "") === "approved") $campaigns[] = $campaign;
    }
    json_out(200, ["campaigns" => $campaigns]);
  }

  if ($method === "GET" && $path === "/settings/public") {
    $stmt = $db->prepare("SELECT value FROM settings WHERE key = ?");
    $stmt->execute(["bank_instructions"]);
    $tiers = $db->query("SELECT min_balance_pkr AS minBalancePkr, promo_credit_pkr AS promoCreditPkr FROM advance_tiers ORDER BY min_balance_pkr")->fetchAll(PDO::FETCH_ASSOC);
    json_out(200, ["bankInstructions" => (string)$stmt->fetchColumn(), "advanceTiers" => $tiers]);
  }

  if ($method === "POST" && $path === "/bookings") {
    $session = commercial_require_farmer($db);
    $farmer = commercial_farmer($db, $session["farmer_id"]);
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
    $stmt->execute([$body["campaignId"] ?? ""]);
    $campaign = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$campaign) json_out(404, ["error" => "Campaign not found."]);
    $productStmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $productStmt->execute([$campaign["product_id"]]);
    $product = $productStmt->fetch(PDO::FETCH_ASSOC);
    if (!(int)$campaign["regulatory_approved"] || ($product["regulatory_status"] ?? "") !== "approved") {
      json_out(403, ["error" => "This campaign is not approved for public booking."]);
    }
    if (!commercial_can_book($farmer, (bool)$campaign["member_first"])) {
      json_out(403, ["error" => !empty($campaign["member_first"]) ? "This campaign is reserved for verified, active Farm Club members." : "Synergy must verify your farm before a reservation can be submitted."]);
    }
    $creditBlock = function_exists("credit_booking_block") ? credit_booking_block($db, $session["farmer_id"]) : null;
    if ($creditBlock) json_out(409, ["error" => $creditBlock]);
    if ($campaign["status"] !== "open") json_out(409, ["error" => "This campaign is not open for booking."]);
    if (!empty($campaign["booking_deadline"]) && strtotime($campaign["booking_deadline"]) < time()) {
      json_out(409, ["error" => "The booking deadline has passed."]);
    }
    $quantity = commercial_money($body["quantity"] ?? 0);
    if ($quantity < (int)$campaign["min_order_qty"]) json_out(422, ["error" => "Minimum order quantity is " . $campaign["min_order_qty"] . "."]);
    $db->beginTransaction();
    $remaining = max(0, (int)$campaign["allocation_qty"] - commercial_reserved_qty($db, $campaign["id"]));
    if ($quantity > $remaining) {
      $db->rollBack();
      json_out(409, ["error" => "Requested quantity exceeds the remaining allocation."]);
    }
    $orderValue = $quantity * (int)$campaign["booking_price_pkr"];
    $deposit = (int)round(($orderValue * (int)$campaign["deposit_percent"]) / 100);
    $bookingId = commercial_id();
    $reference = commercial_next_ref($db, "PB");
    $db->prepare("INSERT INTO pre_bookings (id, reference, campaign_id, farmer_id, quantity, unit_price_pkr, order_value_pkr, deposit_pkr, balance_pkr, payment_reference, payment_status, booking_status, supplier_confirmed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([$bookingId, $reference, $campaign["id"], $session["farmer_id"], $quantity, (int)$campaign["booking_price_pkr"], $orderValue, $deposit, $orderValue - $deposit, null, "unpaid", "submitted", 0, commercial_now()]);
    if ($remaining - $quantity <= 0) {
      $db->prepare("UPDATE import_campaigns SET status = 'fully_reserved' WHERE id = ?")->execute([$campaign["id"]]);
    }
    commercial_audit($db, $session["farmer_id"], "booking_submitted", "pre_booking", $bookingId, $reference);
    notify_farmer($db, $session["farmer_id"], "Reservation submitted", "Booking " . $reference . " was submitted. It is not confirmed until payment verification and supplier confirmation.", "booking");
    $db->commit();
    $saved = $db->prepare("SELECT * FROM pre_bookings WHERE id = ?");
    $saved->execute([$bookingId]);
    json_out(201, ["booking" => commercial_booking($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "POST" && preg_match('#^/bookings/([a-z0-9]+)/payment$#', $path, $m)) {
    $session = commercial_require_farmer($db);
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM pre_bookings WHERE id = ?");
    $stmt->execute([$m[1]]);
    $booking = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$booking || $booking["farmer_id"] !== $session["farmer_id"]) json_out(404, ["error" => "Booking not found."]);
    if (in_array($booking["booking_status"], ["cancelled", "refunded", "confirmed"], true)) {
      json_out(409, ["error" => "This booking cannot accept a new payment reference."]);
    }
    $reference = trim((string)($body["paymentReference"] ?? ""));
    if ($reference === "") json_out(422, ["error" => "Bank transfer reference is required."]);
    $db->prepare("UPDATE pre_bookings SET payment_reference = ?, payment_status = 'submitted' WHERE id = ?")->execute([substr($reference, 0, 80), $booking["id"]]);
    commercial_audit($db, $session["farmer_id"], "payment_reference_submitted", "pre_booking", $booking["id"], substr($reference, 0, 80));
    $stmt->execute([$booking["id"]]);
    json_out(200, ["booking" => commercial_booking($db, $stmt->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "POST" && $path === "/collective/reservations") {
    $session = commercial_require_farmer($db);
    $farmer = commercial_farmer($db, $session["farmer_id"]);
    if (!commercial_can_book($farmer, false)) json_out(403, ["error" => "Synergy must verify your farm before a collective reservation can be submitted."]);
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM collective_campaigns WHERE id = ?");
    $stmt->execute([$body["campaignId"] ?? ""]);
    $campaign = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$campaign || !(int)$campaign["regulatory_approved"]) json_out(403, ["error" => "This collective campaign is not open."]);
    $productStmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $productStmt->execute([$campaign["product_id"]]);
    $product = $productStmt->fetch(PDO::FETCH_ASSOC);
    if (($product["regulatory_status"] ?? "") !== "approved") json_out(403, ["error" => "This collective campaign is not open."]);
    if ($campaign["status"] !== "open") json_out(409, ["error" => "This collective campaign is not open."]);
    if (!empty($campaign["booking_deadline"]) && strtotime($campaign["booking_deadline"]) < time()) {
      json_out(409, ["error" => "The collective booking deadline has passed."]);
    }
    $quantity = commercial_money($body["quantity"] ?? 0);
    if ($quantity < 1) json_out(422, ["error" => "Enter a reservation quantity."]);
    $reservationId = commercial_id();
    $db->prepare("INSERT INTO collective_reservations (id, campaign_id, farmer_id, quantity, verified, status, created_at) VALUES (?, ?, ?, ?, 0, 'submitted', ?)")
      ->execute([$reservationId, $campaign["id"], $session["farmer_id"], $quantity, commercial_now()]);
    commercial_audit($db, $session["farmer_id"], "collective_reservation_submitted", "collective_reservation", $reservationId, (string)$quantity);
    $saved = $db->prepare("SELECT * FROM collective_reservations WHERE id = ?");
    $saved->execute([$reservationId]);
    json_out(201, ["reservation" => $saved->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/me/commercial") {
    $session = commercial_require_farmer($db);
    $bookingsStmt = $db->prepare("SELECT * FROM pre_bookings WHERE farmer_id = ? ORDER BY created_at DESC");
    $bookingsStmt->execute([$session["farmer_id"]]);
    $bookings = array_map(fn($row) => commercial_booking($db, $row), $bookingsStmt->fetchAll(PDO::FETCH_ASSOC));
    $resStmt = $db->prepare("SELECT * FROM collective_reservations WHERE farmer_id = ? ORDER BY created_at DESC");
    $resStmt->execute([$session["farmer_id"]]);
    $advStmt = $db->prepare("SELECT * FROM customer_advances WHERE farmer_id = ?");
    $advStmt->execute([$session["farmer_id"]]);
    $advance = $advStmt->fetch(PDO::FETCH_ASSOC) ?: ["balance_pkr" => 0, "promo_credit_pkr" => 0];
    $txStmt = $db->prepare("SELECT * FROM advance_transactions WHERE farmer_id = ? ORDER BY created_at DESC");
    $txStmt->execute([$session["farmer_id"]]);
    json_out(200, [
      "bookings" => $bookings,
      "reservations" => $resStmt->fetchAll(PDO::FETCH_ASSOC),
      "advance" => ["balancePkr" => (int)$advance["balance_pkr"], "promoCreditPkr" => (int)$advance["promo_credit_pkr"]],
      "transactions" => $txStmt->fetchAll(PDO::FETCH_ASSOC),
    ]);
  }

  if ($method === "POST" && $path === "/me/advance") {
    $session = commercial_require_farmer($db);
    $body = body_json();
    $amount = commercial_money($body["amountPkr"] ?? 0);
    $reference = trim((string)($body["reference"] ?? ""));
    if ($amount < 1) json_out(422, ["error" => "Enter an advance amount."]);
    if ($reference === "") json_out(422, ["error" => "Bank transfer reference is required."]);
    $txId = commercial_id();
    $publicRef = commercial_next_ref($db, "AT");
    $db->prepare("INSERT INTO advance_transactions (id, public_ref, farmer_id, kind, amount_pkr, reference, status, notes, created_at) VALUES (?, ?, ?, 'advance_received', ?, ?, 'pending', ?, ?)")
      ->execute([$txId, $publicRef, $session["farmer_id"], $amount, substr($reference, 0, 80), "Purchasing advance pending finance verification. This is not an investment or wallet.", commercial_now()]);
    commercial_audit($db, $session["farmer_id"], "advance_submitted", "advance_transaction", $txId, $publicRef);
    $saved = $db->prepare("SELECT * FROM advance_transactions WHERE id = ?");
    $saved->execute([$txId]);
    json_out(201, ["transaction" => $saved->fetch(PDO::FETCH_ASSOC)]);
  }

  if (substr($path, 0, 7) !== "/admin/") return false;
  if (!$adminSession || ($adminSession["role"] ?? "") !== "admin") json_out(401, ["error" => "Administrator sign-in required."]);

  if ($method === "GET" && $path === "/admin/products") {
    json_out(200, ["products" => array_map("commercial_admin_product", $db->query("SELECT * FROM products ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC))]);
  }

  if ($method === "POST" && $path === "/admin/products") {
    $body = body_json();
    $name = trim((string)($body["name"] ?? ""));
    if ($name === "") json_out(422, ["error" => "Product name is required."]);
    $productId = commercial_id();
    $status = in_array($body["regulatoryStatus"] ?? "", ["pending", "approved", "rejected"], true) ? $body["regulatoryStatus"] : "pending";
    $categories = ["nutritional-supplements", "biosecurity", "feed-additives", "phytobiotics", "veterinary-medicines"];
    $category = in_array($body["category"] ?? "", $categories, true) ? $body["category"] : null;
    $db->prepare("INSERT INTO products (id, name, manufacturer_name, country_of_origin, pack_size, description, image_path, category, regulatory_status, availability, unit_price_pkr, distributor_price_pkr, trader_price_pkr, price_pack_size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([
        $productId,
        $name,
        trim((string)($body["manufacturerName"] ?? "")),
        trim((string)($body["countryOfOrigin"] ?? "")),
        trim((string)($body["packSize"] ?? "")),
        trim((string)($body["description"] ?? "")),
        $body["imagePath"] ?? null,
        $category,
        $status,
        (($body["availability"] ?? "") === "available") ? "available" : "unavailable",
        commercial_optional_money($body["unitPricePkr"] ?? null),
        commercial_optional_money($body["distributorPricePkr"] ?? null),
        commercial_optional_money($body["traderPricePkr"] ?? null),
        trim((string)($body["pricePackSize"] ?? "")) ?: null,
        commercial_now(),
      ]);
    commercial_audit($db, "admin", "product_created", "product", $productId, $name);
    $saved = $db->prepare("SELECT * FROM products WHERE id = ?");
    $saved->execute([$productId]);
    json_out(201, ["product" => commercial_admin_product($saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/products/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $stmt->execute([$m[1]]);
    $product = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$product) json_out(404, ["error" => "Product not found."]);
    $categories = ["nutritional-supplements", "biosecurity", "feed-additives", "phytobiotics", "veterinary-medicines"];
    $category = $product["category"] ?? null;
    if (isset($body["category"]) && in_array($body["category"], $categories, true)) $category = $body["category"];
    $db->prepare("UPDATE products SET name = ?, manufacturer_name = ?, country_of_origin = ?, pack_size = ?, description = ?, image_path = ?, category = ?, regulatory_status = ?, availability = ?, unit_price_pkr = ?, distributor_price_pkr = ?, trader_price_pkr = ?, price_pack_size = ? WHERE id = ?")
      ->execute([
        $body["name"] ?? $product["name"],
        $body["manufacturerName"] ?? $product["manufacturer_name"],
        $body["countryOfOrigin"] ?? $product["country_of_origin"],
        $body["packSize"] ?? $product["pack_size"],
        $body["description"] ?? $product["description"],
        array_key_exists("imagePath", $body) ? $body["imagePath"] : $product["image_path"],
        $category,
        $body["regulatoryStatus"] ?? $product["regulatory_status"],
        $body["availability"] ?? $product["availability"],
        !array_key_exists("unitPricePkr", $body) ? $product["unit_price_pkr"] : commercial_optional_money($body["unitPricePkr"]),
        !array_key_exists("distributorPricePkr", $body) ? ($product["distributor_price_pkr"] ?? null) : commercial_optional_money($body["distributorPricePkr"]),
        !array_key_exists("traderPricePkr", $body) ? ($product["trader_price_pkr"] ?? null) : commercial_optional_money($body["traderPricePkr"]),
        !array_key_exists("pricePackSize", $body) ? ($product["price_pack_size"] ?? null) : (trim((string)$body["pricePackSize"]) ?: null),
        $product["id"],
      ]);
    commercial_audit($db, "admin", "product_updated", "product", $product["id"], $body["regulatoryStatus"] ?? $product["regulatory_status"]);
    $stmt->execute([$product["id"]]);
    json_out(200, ["product" => commercial_admin_product($stmt->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "GET" && $path === "/admin/campaigns") {
    $rows = $db->query("SELECT * FROM import_campaigns ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC);
    json_out(200, ["campaigns" => array_map(fn($row) => commercial_campaign($db, $row), $rows)]);
  }

  if ($method === "POST" && $path === "/admin/campaigns") {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $stmt->execute([$body["productId"] ?? ""]);
    $product = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$product) json_out(404, ["error" => "Product not found."]);
    $status = in_array($body["status"] ?? "", $campaignStatuses, true) ? $body["status"] : "draft";
    $approved = !empty($body["regulatoryApproved"]);
    if (in_array($status, ["upcoming", "open"], true) && (($product["regulatory_status"] ?? "") !== "approved" || !$approved)) {
      json_out(422, ["error" => "A campaign cannot be published until product and import regulatory checks are approved."]);
    }
    if (commercial_money($body["allocationQty"] ?? 0) < 1) json_out(422, ["error" => "Allocation quantity must be at least 1."]);
    if (commercial_money($body["bookingPricePkr"] ?? 0) < 1) json_out(422, ["error" => "Booking price must be a whole rupee amount."]);
    $campaignId = commercial_id();
    $db->prepare("INSERT INTO import_campaigns (id, product_id, campaign_type, status, allocation_qty, min_order_qty, booking_price_pkr, currency, deposit_percent, booking_opens_at, booking_deadline, delivery_estimate, campaign_terms, refund_terms, regulatory_approved, member_first, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([
        $campaignId,
        $product["id"],
        (($body["campaignType"] ?? "") === "drop") ? "drop" : "prebook",
        $status,
        commercial_money($body["allocationQty"] ?? 0),
        commercial_money($body["minOrderQty"] ?? 1) ?: 1,
        commercial_money($body["bookingPricePkr"] ?? 0),
        $body["currency"] ?? "PKR",
        commercial_money($body["depositPercent"] ?? 0),
        $body["bookingOpensAt"] ?? null,
        (string)($body["bookingDeadline"] ?? ""),
        (string)($body["deliveryEstimate"] ?? ""),
        (string)($body["campaignTerms"] ?? "Reservation is confirmed only after payment verification and supplier confirmation."),
        (string)($body["refundTerms"] ?? "Refunds require finance approval."),
        $approved ? 1 : 0,
        !empty($body["memberFirst"]) ? 1 : 0,
        commercial_now(),
      ]);
    commercial_audit($db, "admin", "campaign_created", "import_campaign", $campaignId, $status);
    $saved = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
    $saved->execute([$campaignId]);
    json_out(201, ["campaign" => commercial_campaign($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/campaigns/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
    $stmt->execute([$m[1]]);
    $campaign = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$campaign) json_out(404, ["error" => "Campaign not found."]);
    $productStmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $productStmt->execute([$campaign["product_id"]]);
    $product = $productStmt->fetch(PDO::FETCH_ASSOC);
    $status = $body["status"] ?? $campaign["status"];
    $approved = array_key_exists("regulatoryApproved", $body) ? (!empty($body["regulatoryApproved"]) ? 1 : 0) : (int)$campaign["regulatory_approved"];
    if (in_array($status, ["upcoming", "open"], true) && (($product["regulatory_status"] ?? "") !== "approved" || !$approved)) {
      json_out(422, ["error" => "A campaign cannot be published until product and import regulatory checks are approved."]);
    }
    $allocation = array_key_exists("allocationQty", $body) ? commercial_money($body["allocationQty"]) : (int)$campaign["allocation_qty"];
    $minOrder = array_key_exists("minOrderQty", $body) ? commercial_money($body["minOrderQty"]) : (int)$campaign["min_order_qty"];
    $price = array_key_exists("bookingPricePkr", $body) ? commercial_money($body["bookingPricePkr"]) : (int)$campaign["booking_price_pkr"];
    $deposit = array_key_exists("depositPercent", $body) ? commercial_money($body["depositPercent"]) : (int)$campaign["deposit_percent"];
    $reserved = commercial_reserved_qty($db, $campaign["id"]);
    if ($allocation < 1 || $minOrder < 1 || $price < 1 || $deposit < 0 || $deposit > 100) {
      json_out(422, ["error" => "Enter a valid allocation, minimum order, booking price and deposit."]);
    }
    if ($allocation < $reserved) {
      json_out(422, ["error" => "Allocation cannot be lower than the quantity already reserved."]);
    }
    if ($minOrder > $allocation) {
      json_out(422, ["error" => "Minimum order cannot be higher than the campaign allocation."]);
    }
    $campaignType = (($body["campaignType"] ?? $campaign["campaign_type"]) === "drop") ? "drop" : "prebook";
    $db->prepare("UPDATE import_campaigns SET campaign_type = ?, status = ?, regulatory_approved = ?, allocation_qty = ?, min_order_qty = ?, deposit_percent = ?, booking_price_pkr = ?, booking_deadline = ?, delivery_estimate = ?, campaign_terms = ?, refund_terms = ?, member_first = ? WHERE id = ?")
      ->execute([
        $campaignType,
        $status,
        $approved,
        $allocation,
        $minOrder,
        $deposit,
        $price,
        $body["bookingDeadline"] ?? $campaign["booking_deadline"],
        $body["deliveryEstimate"] ?? $campaign["delivery_estimate"],
        $body["campaignTerms"] ?? $campaign["campaign_terms"],
        $body["refundTerms"] ?? $campaign["refund_terms"],
        array_key_exists("memberFirst", $body) ? (!empty($body["memberFirst"]) ? 1 : 0) : (int)$campaign["member_first"],
        $campaign["id"],
      ]);
    commercial_audit($db, "admin", "campaign_updated", "import_campaign", $campaign["id"], $status);
    $stmt->execute([$campaign["id"]]);
    json_out(200, ["campaign" => commercial_campaign($db, $stmt->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "GET" && $path === "/admin/bookings") {
    $rows = $db->query("SELECT * FROM pre_bookings ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC);
    json_out(200, ["bookings" => array_map(fn($row) => commercial_booking($db, $row), $rows)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/bookings/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM pre_bookings WHERE id = ?");
    $stmt->execute([$m[1]]);
    $booking = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$booking) json_out(404, ["error" => "Booking not found."]);
    $campaignStmt = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
    $campaignStmt->execute([$booking["campaign_id"]]);
    $campaign = $campaignStmt->fetch(PDO::FETCH_ASSOC);
    $paymentStatus = $booking["payment_status"];
    $bookingStatus = $booking["booking_status"];
    $supplier = (int)$booking["supplier_confirmed"];
    $quantity = array_key_exists("quantity", $body) ? commercial_money($body["quantity"]) : (int)$booking["quantity"];
    $unitPrice = array_key_exists("unitPricePkr", $body) ? commercial_money($body["unitPricePkr"]) : (int)$booking["unit_price_pkr"];
    $paymentReference = array_key_exists("paymentReference", $body) ? (substr(trim((string)$body["paymentReference"]), 0, 80) ?: null) : $booking["payment_reference"];
    if (array_key_exists("paymentStatus", $body) && in_array($body["paymentStatus"], ["unpaid", "submitted", "verified"], true)) $paymentStatus = $body["paymentStatus"];
    if (array_key_exists("bookingStatus", $body) && in_array($body["bookingStatus"], ["submitted", "payment_verified", "confirmed", "cancelled", "refunded"], true)) $bookingStatus = $body["bookingStatus"];
    if (array_key_exists("supplierConfirmed", $body)) $supplier = !empty($body["supplierConfirmed"]) ? 1 : 0;
    if ($quantity < 1 || $unitPrice < 1) json_out(422, ["error" => "Enter a valid booking quantity and unit price."]);
    if ($campaign && !in_array($bookingStatus, ["cancelled", "refunded"], true)) {
      $reserved = commercial_reserved_qty($db, $campaign["id"]);
      if (!in_array($booking["booking_status"], ["cancelled", "refunded"], true)) $reserved -= (int)$booking["quantity"];
      if ($quantity > max(0, (int)$campaign["allocation_qty"] - $reserved)) json_out(422, ["error" => "Requested quantity exceeds the remaining allocation."]);
    }
    $orderValue = $quantity * $unitPrice;
    $deposit = (int)round(($orderValue * (int)($campaign["deposit_percent"] ?? 0)) / 100);
    if (!empty($body["verifyPayment"])) {
      $paymentStatus = "verified";
      $bookingStatus = "payment_verified";
    }
    if (!empty($body["confirmSupplier"])) {
      if ($paymentStatus !== "verified") json_out(422, ["error" => "Verify payment before supplier confirmation."]);
      $supplier = 1;
      $bookingStatus = "confirmed";
    }
    if (!empty($body["cancel"])) $bookingStatus = "cancelled";
    if ($bookingStatus === "confirmed") {
      if ($paymentStatus !== "verified") json_out(422, ["error" => "Verify payment before supplier confirmation."]);
      $supplier = 1;
    }
    $db->prepare("UPDATE pre_bookings SET quantity = ?, unit_price_pkr = ?, order_value_pkr = ?, deposit_pkr = ?, balance_pkr = ?, payment_reference = ?, payment_status = ?, booking_status = ?, supplier_confirmed = ? WHERE id = ?")
      ->execute([$quantity, $unitPrice, $orderValue, $deposit, $orderValue - $deposit, $paymentReference, $paymentStatus, $bookingStatus, $supplier, $booking["id"]]);
    if ($campaign) {
      $reservedAfter = commercial_reserved_qty($db, $campaign["id"]);
      if ($campaign["status"] === "fully_reserved" && $reservedAfter < (int)$campaign["allocation_qty"]) {
        $db->prepare("UPDATE import_campaigns SET status = 'open' WHERE id = ?")->execute([$campaign["id"]]);
      }
      if (in_array($campaign["status"], ["open", "upcoming"], true) && $reservedAfter >= (int)$campaign["allocation_qty"]) {
        $db->prepare("UPDATE import_campaigns SET status = 'fully_reserved' WHERE id = ?")->execute([$campaign["id"]]);
      }
    }
    commercial_audit($db, "admin", "booking_updated", "pre_booking", $booking["id"], $bookingStatus);
    $stmt->execute([$booking["id"]]);
    $updated = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!empty($body["verifyPayment"]) || ($paymentStatus === "verified" && $booking["payment_status"] !== "verified" && $bookingStatus !== "confirmed")) {
      notify_farmer($db, $booking["farmer_id"], "Payment verified", "Finance verified payment for booking " . $booking["reference"] . ". Supplier confirmation is still required.", "booking");
    }
    if ((!empty($body["confirmSupplier"]) || ($bookingStatus === "confirmed" && $booking["booking_status"] !== "confirmed"))) {
      notify_farmer($db, $booking["farmer_id"], "Booking confirmed", "Booking " . $booking["reference"] . " is confirmed after payment verification and supplier confirmation.", "booking");
      create_pending_purchase_reward($db, $updated);
    }
    if (!empty($body["cancel"]) || ($bookingStatus === "cancelled" && $booking["booking_status"] !== "cancelled")) {
      notify_farmer($db, $booking["farmer_id"], "Booking cancelled", "Booking " . $booking["reference"] . " was cancelled.", "booking");
    }
    json_out(200, ["booking" => commercial_booking($db, $updated)]);
  }

  if ($method === "GET" && $path === "/admin/collective") {
    $campaigns = array_map(fn($row) => commercial_collective($db, $row), $db->query("SELECT * FROM collective_campaigns ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC));
    json_out(200, [
      "campaigns" => $campaigns,
      "reservations" => $db->query("SELECT * FROM collective_reservations ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC),
    ]);
  }

  if ($method === "POST" && $path === "/admin/collective") {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $stmt->execute([$body["productId"] ?? ""]);
    $product = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$product) json_out(404, ["error" => "Product not found."]);
    $approved = !empty($body["regulatoryApproved"]);
    $status = $body["status"] ?? "draft";
    if ($status === "open" && (($product["regulatory_status"] ?? "") !== "approved" || !$approved)) {
      json_out(422, ["error" => "A collective campaign cannot open until regulatory checks are approved."]);
    }
    $campaignId = commercial_id();
    $db->prepare("INSERT INTO collective_campaigns (id, product_id, status, target_qty, min_group_qty, proposed_price_pkr, final_price_pkr, booking_deadline, next_steps, refund_terms, regulatory_approved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([
        $campaignId,
        $product["id"],
        $status,
        commercial_money($body["targetQty"] ?? 0),
        commercial_money($body["minGroupQty"] ?? 0),
        commercial_money($body["proposedPricePkr"] ?? 0),
        (!isset($body["finalPricePkr"]) || $body["finalPricePkr"] === null || $body["finalPricePkr"] === "") ? null : commercial_money($body["finalPricePkr"]),
        (string)($body["bookingDeadline"] ?? ""),
        (string)($body["nextSteps"] ?? "If the minimum quantity is not reached, Synergy will publish the approved next steps and refund terms."),
        (string)($body["refundTerms"] ?? "Refunds require finance approval."),
        $approved ? 1 : 0,
        commercial_now(),
      ]);
    commercial_audit($db, "admin", "collective_created", "collective_campaign", $campaignId, $status);
    $saved = $db->prepare("SELECT * FROM collective_campaigns WHERE id = ?");
    $saved->execute([$campaignId]);
    json_out(201, ["campaign" => commercial_collective($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/collective/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM collective_campaigns WHERE id = ?");
    $stmt->execute([$m[1]]);
    $campaign = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$campaign) json_out(404, ["error" => "Campaign not found."]);
    $productStmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $productStmt->execute([$campaign["product_id"]]);
    $product = $productStmt->fetch(PDO::FETCH_ASSOC);
    $status = $body["status"] ?? $campaign["status"];
    $approved = array_key_exists("regulatoryApproved", $body) ? (!empty($body["regulatoryApproved"]) ? 1 : 0) : (int)$campaign["regulatory_approved"];
    if ($status === "open" && (($product["regulatory_status"] ?? "") !== "approved" || !$approved)) {
      json_out(422, ["error" => "A collective campaign cannot open until regulatory checks are approved."]);
    }
    $targetQty = array_key_exists("targetQty", $body) ? commercial_money($body["targetQty"]) : (int)$campaign["target_qty"];
    $minGroupQty = array_key_exists("minGroupQty", $body) ? commercial_money($body["minGroupQty"]) : (int)$campaign["min_group_qty"];
    $proposedPrice = array_key_exists("proposedPricePkr", $body) ? commercial_money($body["proposedPricePkr"]) : (int)$campaign["proposed_price_pkr"];
    if ($targetQty < 1 || $minGroupQty < 1 || $proposedPrice < 1) json_out(422, ["error" => "Enter a valid target quantity, minimum group quantity and proposed price."]);
    if ($minGroupQty > $targetQty) json_out(422, ["error" => "Minimum group quantity cannot be higher than the target quantity."]);
    $finalPrice = array_key_exists("finalPricePkr", $body)
      ? (($body["finalPricePkr"] === "" || $body["finalPricePkr"] === null) ? null : commercial_money($body["finalPricePkr"]))
      : $campaign["final_price_pkr"];
    $db->prepare("UPDATE collective_campaigns SET status = ?, target_qty = ?, min_group_qty = ?, proposed_price_pkr = ?, final_price_pkr = ?, booking_deadline = ?, next_steps = ?, refund_terms = ?, regulatory_approved = ? WHERE id = ?")
      ->execute([
        $status,
        $targetQty,
        $minGroupQty,
        $proposedPrice,
        $finalPrice,
        $body["bookingDeadline"] ?? $campaign["booking_deadline"],
        $body["nextSteps"] ?? $campaign["next_steps"],
        $body["refundTerms"] ?? $campaign["refund_terms"],
        $approved,
        $campaign["id"],
      ]);
    commercial_audit($db, "admin", "collective_updated", "collective_campaign", $campaign["id"], $status);
    $stmt->execute([$campaign["id"]]);
    json_out(200, ["campaign" => commercial_collective($db, $stmt->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/collective/reservations/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM collective_reservations WHERE id = ?");
    $stmt->execute([$m[1]]);
    $reservation = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$reservation) json_out(404, ["error" => "Reservation not found."]);
    $quantity = array_key_exists("quantity", $body) ? commercial_money($body["quantity"]) : (int)$reservation["quantity"];
    if ($quantity < 1) json_out(422, ["error" => "Enter a valid reservation quantity."]);
    $verified = array_key_exists("verified", $body) ? (!empty($body["verified"]) ? 1 : 0) : (int)$reservation["verified"];
    $status = $body["status"] ?? $reservation["status"];
    $db->prepare("UPDATE collective_reservations SET quantity = ?, verified = ?, status = ? WHERE id = ?")
      ->execute([$quantity, $verified, $status, $reservation["id"]]);
    commercial_audit($db, "admin", "collective_reservation_updated", "collective_reservation", $reservation["id"], $body["status"] ?? $reservation["status"]);
    $stmt->execute([$reservation["id"]]);
    json_out(200, ["reservation" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/advances") {
    json_out(200, [
      "transactions" => $db->query("SELECT * FROM advance_transactions ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC),
      "accounts" => $db->query("SELECT * FROM customer_advances")->fetchAll(PDO::FETCH_ASSOC),
      "tiers" => $db->query("SELECT min_balance_pkr AS minBalancePkr, promo_credit_pkr AS promoCreditPkr FROM advance_tiers ORDER BY min_balance_pkr")->fetchAll(PDO::FETCH_ASSOC),
    ]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/advances/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM advance_transactions WHERE id = ?");
    $stmt->execute([$m[1]]);
    $tx = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$tx) json_out(404, ["error" => "Transaction not found."]);
    if (array_key_exists("amountPkr", $body) || array_key_exists("reference", $body) || array_key_exists("notes", $body)) {
      if ($tx["status"] !== "pending") json_out(422, ["error" => "Only a pending advance can be edited. Verify or leave the recorded amount unchanged."]);
      $amount = array_key_exists("amountPkr", $body) ? commercial_money($body["amountPkr"]) : (int)$tx["amount_pkr"];
      if ($amount < 1) json_out(422, ["error" => "Enter a valid advance amount."]);
      $db->prepare("UPDATE advance_transactions SET amount_pkr = ?, reference = ?, notes = ? WHERE id = ?")->execute([
        $amount,
        array_key_exists("reference", $body) ? (substr(trim((string)$body["reference"]), 0, 80) ?: null) : $tx["reference"],
        array_key_exists("notes", $body) ? (substr(trim((string)$body["notes"]), 0, 200) ?: null) : $tx["notes"],
        $tx["id"],
      ]);
      $stmt->execute([$tx["id"]]);
      $tx = $stmt->fetch(PDO::FETCH_ASSOC);
    }
    if (!empty($body["verify"]) && $tx["status"] === "pending" && $tx["kind"] === "advance_received") {
      $db->prepare("UPDATE advance_transactions SET status = 'verified' WHERE id = ?")->execute([$tx["id"]]);
      $accStmt = $db->prepare("SELECT * FROM customer_advances WHERE farmer_id = ?");
      $accStmt->execute([$tx["farmer_id"]]);
      $account = $accStmt->fetch(PDO::FETCH_ASSOC) ?: ["balance_pkr" => 0, "promo_credit_pkr" => 0];
      $balance = (int)$account["balance_pkr"] + (int)$tx["amount_pkr"];
      $db->prepare("INSERT INTO customer_advances (farmer_id, balance_pkr, promo_credit_pkr) VALUES (?, ?, ?) ON CONFLICT(farmer_id) DO UPDATE SET balance_pkr = excluded.balance_pkr")
        ->execute([$tx["farmer_id"], $balance, (int)$account["promo_credit_pkr"]]);
      commercial_audit($db, "admin", "advance_verified", "advance_transaction", $tx["id"], (string)$tx["amount_pkr"]);
    }
    if (!empty($body["approveCredit"])) {
      $accStmt = $db->prepare("SELECT * FROM customer_advances WHERE farmer_id = ?");
      $accStmt->execute([$tx["farmer_id"]]);
      $account = $accStmt->fetch(PDO::FETCH_ASSOC);
      if (!$account) json_out(422, ["error" => "Verify the purchasing advance before approving promotional credit."]);
      $tiers = $db->query("SELECT min_balance_pkr AS minBalancePkr, promo_credit_pkr AS promoCreditPkr FROM advance_tiers")->fetchAll(PDO::FETCH_ASSOC);
      $credit = 0;
      $best = -1;
      foreach ($tiers as $tier) {
        if ((int)$account["balance_pkr"] >= (int)$tier["minBalancePkr"] && (int)$tier["minBalancePkr"] > $best) {
          $best = (int)$tier["minBalancePkr"];
          $credit = (int)$tier["promoCreditPkr"];
        }
      }
      $db->prepare("UPDATE customer_advances SET promo_credit_pkr = ? WHERE farmer_id = ?")->execute([$credit, $tx["farmer_id"]]);
      $db->prepare("INSERT INTO advance_transactions (id, public_ref, farmer_id, kind, amount_pkr, reference, status, notes, created_at) VALUES (?, ?, ?, 'promo_credit', ?, ?, 'verified', ?, ?)")
        ->execute([commercial_id(), commercial_next_ref($db, "AT"), $tx["farmer_id"], $credit, $tx["id"], "Approved promotional purchasing credit. Not cash and not interest.", commercial_now()]);
      commercial_audit($db, "admin", "promo_credit_approved", "customer_advance", $tx["farmer_id"], (string)$credit);
    }
    $stmt->execute([$tx["id"]]);
    json_out(200, ["transaction" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && $path === "/admin/settings") {
    $body = body_json();
    if (!empty($body["bankInstructions"])) {
      $db->prepare("INSERT INTO settings (key, value) VALUES ('bank_instructions', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
        ->execute([(string)$body["bankInstructions"]]);
    }
    json_out(200, ["success" => true]);
  }

  return false;
}
