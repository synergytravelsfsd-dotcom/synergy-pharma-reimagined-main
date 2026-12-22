<?php
declare(strict_types=1);

function retention_id(): string {
  return bin2hex(random_bytes(8));
}

function retention_now(): string {
  return gmdate("c");
}

function retention_money($value): int {
  return (int)round((float)$value);
}

function ensure_retention_schema(PDO $db): void {
  $db->exec("
    CREATE TABLE IF NOT EXISTS loyalty_accounts (
      farmer_id TEXT PRIMARY KEY,
      balance_pkr INTEGER NOT NULL,
      earned_pkr INTEGER NOT NULL,
      redeemed_pkr INTEGER NOT NULL,
      expired_pkr INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS loyalty_transactions (
      id TEXT PRIMARY KEY,
      public_ref TEXT,
      farmer_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      status TEXT NOT NULL,
      source TEXT,
      notes TEXT,
      expires_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS loyalty_rules (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      percent REAL NOT NULL,
      fixed_pkr INTEGER NOT NULL,
      enabled INTEGER NOT NULL,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS membership_renewals (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      status TEXT NOT NULL,
      payment_reference TEXT,
      created_at TEXT NOT NULL,
      confirmed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      kind TEXT NOT NULL,
      read_at TEXT,
      created_at TEXT NOT NULL
    );
  ");
  try { $db->exec("ALTER TABLE pre_bookings ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'not_dispatched'"); } catch (Throwable $e) {}
  try { $db->exec("ALTER TABLE products ADD COLUMN reward_eligible INTEGER NOT NULL DEFAULT 0"); } catch (Throwable $e) {}
  $count = (int)$db->query("SELECT COUNT(*) FROM loyalty_rules")->fetchColumn();
  if ($count === 0) {
    $insert = $db->prepare("INSERT INTO loyalty_rules (id, label, percent, fixed_pkr, enabled, notes) VALUES (?, ?, ?, ?, 0, ?)");
    $insert->execute(["qualifying_purchase", "Qualifying confirmed purchase", 0, 0, "Disabled until Synergy publishes an approved reward percentage."]);
    $insert->execute(["repeat_order", "Repeat confirmed order", 0, 0, "Disabled until Synergy publishes an approved reward percentage."]);
    $insert->execute(["campaign_participation", "Approved campaign participation", 0, 0, "Disabled until Synergy publishes an approved credit."]);
    $insert->execute(["renewal", "Farm Club renewal", 0, 0, "Disabled until Synergy publishes an approved renewal credit."]);
    $insert->execute(["referral", "Verified referral", 0, 0, "Disabled until Synergy publishes an approved referral credit."]);
  }
}

function retention_audit(PDO $db, string $actor, string $action, string $entity, ?string $entityId, ?string $details): void {
  try {
    $db->prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      ->execute([retention_id(), $actor, $action, $entity, $entityId, $details, retention_now()]);
  } catch (Throwable $e) {}
}

function notify_farmer(PDO $db, string $farmerId, string $title, string $body, string $kind = "account"): void {
  if ($farmerId === "") return;
  $db->prepare("INSERT INTO notifications (id, farmer_id, title, body, kind, read_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)")
    ->execute([retention_id(), $farmerId, $title, $body, $kind, retention_now()]);
}

function retention_next_ref(PDO $db): string {
  $year = date("Y");
  $stmt = $db->prepare("SELECT public_ref FROM loyalty_transactions WHERE public_ref LIKE ? ORDER BY public_ref DESC LIMIT 1");
  $stmt->execute(["RW-" . $year . "-%"]);
  $last = (string)$stmt->fetchColumn();
  $n = $last !== "" ? ((int)substr($last, strrpos($last, "-") + 1)) + 1 : 1;
  return "RW-" . $year . "-" . str_pad((string)$n, 6, "0", STR_PAD_LEFT);
}

function retention_expire(PDO $db, string $farmerId): void {
  $stmt = $db->prepare("SELECT * FROM loyalty_transactions WHERE farmer_id = ? AND kind = 'earned' AND status = 'approved' AND expires_at IS NOT NULL AND expires_at < ?");
  $stmt->execute([$farmerId, retention_now()]);
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $tx) {
    $db->prepare("UPDATE loyalty_transactions SET status = 'expired' WHERE id = ?")->execute([$tx["id"]]);
    $acc = $db->prepare("SELECT * FROM loyalty_accounts WHERE farmer_id = ?");
    $acc->execute([$farmerId]);
    $account = $acc->fetch(PDO::FETCH_ASSOC);
    if (!$account) continue;
    $expired = min((int)$account["balance_pkr"], (int)$tx["amount_pkr"]);
    $db->prepare("UPDATE loyalty_accounts SET balance_pkr = ?, expired_pkr = ? WHERE farmer_id = ?")
      ->execute([max(0, (int)$account["balance_pkr"] - $expired), (int)$account["expired_pkr"] + $expired, $farmerId]);
  }
}

function retention_account(PDO $db, string $farmerId): array {
  retention_expire($db, $farmerId);
  $stmt = $db->prepare("SELECT * FROM loyalty_accounts WHERE farmer_id = ?");
  $stmt->execute([$farmerId]);
  return $stmt->fetch(PDO::FETCH_ASSOC) ?: ["farmer_id" => $farmerId, "balance_pkr" => 0, "earned_pkr" => 0, "redeemed_pkr" => 0, "expired_pkr" => 0];
}

function retention_ensure_account(PDO $db, string $farmerId): void {
  $db->prepare("INSERT INTO loyalty_accounts (farmer_id, balance_pkr, earned_pkr, redeemed_pkr, expired_pkr) VALUES (?, 0, 0, 0, 0) ON CONFLICT(farmer_id) DO NOTHING")->execute([$farmerId]);
}

function create_pending_purchase_reward(PDO $db, array $booking): void {
  if (($booking["booking_status"] ?? "") !== "confirmed") return;
  $campaignStmt = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
  $campaignStmt->execute([$booking["campaign_id"]]);
  $campaign = $campaignStmt->fetch(PDO::FETCH_ASSOC);
  if (!$campaign) return;
  $productStmt = $db->prepare("SELECT * FROM products WHERE id = ?");
  $productStmt->execute([$campaign["product_id"]]);
  $product = $productStmt->fetch(PDO::FETCH_ASSOC);
  if (!$product || ($product["regulatory_status"] ?? "") !== "approved" || empty($product["reward_eligible"])) return;
  $prior = $db->prepare("SELECT COUNT(*) FROM pre_bookings WHERE farmer_id = ? AND booking_status = 'confirmed' AND id != ?");
  $prior->execute([$booking["farmer_id"], $booking["id"]]);
  $ruleId = ((int)$prior->fetchColumn() > 0) ? "repeat_order" : "qualifying_purchase";
  $ruleStmt = $db->prepare("SELECT * FROM loyalty_rules WHERE id = ?");
  $ruleStmt->execute([$ruleId]);
  $rule = $ruleStmt->fetch(PDO::FETCH_ASSOC);
  if (!$rule || !(int)$rule["enabled"]) return;
  $amount = (int)round(((int)$booking["order_value_pkr"] * (float)$rule["percent"]) / 100) + retention_money($rule["fixed_pkr"]);
  if ($amount < 1) return;
  $existing = $db->prepare("SELECT id FROM loyalty_transactions WHERE farmer_id = ? AND source = ? AND kind = 'earned'");
  $existing->execute([$booking["farmer_id"], $booking["id"]]);
  if ($existing->fetchColumn()) return;
  $db->prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'earned', ?, 'pending', ?, ?, NULL, ?)")
    ->execute([retention_id(), retention_next_ref($db), $booking["farmer_id"], $amount, $booking["id"], "Pending admin approval. Reward credits are purchasing credits, not cash.", retention_now()]);
  notify_farmer($db, $booking["farmer_id"], "Reward pending approval", "A purchasing credit of Rs " . number_format($amount) . " is awaiting Synergy approval for booking " . $booking["reference"] . ".", "rewards");
}

function retention_loyalty_payload(PDO $db, string $farmerId): array {
  $account = retention_account($db, $farmerId);
  $tx = $db->prepare("SELECT * FROM loyalty_transactions WHERE farmer_id = ? ORDER BY created_at DESC");
  $tx->execute([$farmerId]);
  return [
    "balancePkr" => (int)$account["balance_pkr"],
    "earnedPkr" => (int)$account["earned_pkr"],
    "redeemedPkr" => (int)$account["redeemed_pkr"],
    "expiredPkr" => (int)$account["expired_pkr"],
    "transactions" => $tx->fetchAll(PDO::FETCH_ASSOC),
  ];
}

function retention_orders(PDO $db, string $farmerId): array {
  $stmt = $db->prepare("SELECT * FROM pre_bookings WHERE farmer_id = ? ORDER BY created_at DESC");
  $stmt->execute([$farmerId]);
  $orders = [];
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
    $campaignStmt = $db->prepare("SELECT * FROM import_campaigns WHERE id = ?");
    $campaignStmt->execute([$row["campaign_id"]]);
    $campaign = $campaignStmt->fetch(PDO::FETCH_ASSOC) ?: [];
    $productName = "";
    if ($campaign) {
      $productStmt = $db->prepare("SELECT name FROM products WHERE id = ?");
      $productStmt->execute([$campaign["product_id"]]);
      $productName = (string)$productStmt->fetchColumn();
    }
    $orders[] = [
      "id" => $row["id"],
      "reference" => $row["reference"],
      "productName" => $productName,
      "quantity" => (int)$row["quantity"],
      "orderValuePkr" => (int)$row["order_value_pkr"],
      "depositPkr" => (int)$row["deposit_pkr"],
      "balancePkr" => (int)$row["balance_pkr"],
      "paymentStatus" => $row["payment_status"],
      "bookingStatus" => $row["booking_status"],
      "deliveryStatus" => $row["delivery_status"] ?? "not_dispatched",
      "deliveryEstimate" => $campaign["delivery_estimate"] ?? "",
      "campaignStatus" => $campaign["status"] ?? "",
      "createdAt" => $row["created_at"],
    ];
  }
  return $orders;
}

function handle_retention_request(PDO $db, string $method, string $path, ?array $adminSession): bool {
  if ($method === "GET" && $path === "/rewards/public") {
    json_out(200, ["rules" => $db->query("SELECT id, label, percent, fixed_pkr AS fixedPkr, notes FROM loyalty_rules WHERE enabled = 1")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/me/retention") {
    $session = commercial_require_farmer($db);
    $farmerStmt = $db->prepare("SELECT membership_plan_id, membership_status, membership_expires_at FROM farmers WHERE id = ?");
    $farmerStmt->execute([$session["farmer_id"]]);
    $renewals = $db->prepare("SELECT * FROM membership_renewals WHERE farmer_id = ? ORDER BY created_at DESC");
    $renewals->execute([$session["farmer_id"]]);
    $notes = $db->prepare("SELECT * FROM notifications WHERE farmer_id = ? ORDER BY created_at DESC");
    $notes->execute([$session["farmer_id"]]);
    $notifications = $notes->fetchAll(PDO::FETCH_ASSOC);
    $unread = 0;
    foreach ($notifications as $note) if (empty($note["read_at"])) $unread++;
    json_out(200, [
      "membership" => $farmerStmt->fetch(PDO::FETCH_ASSOC),
      "renewals" => $renewals->fetchAll(PDO::FETCH_ASSOC),
      "loyalty" => retention_loyalty_payload($db, $session["farmer_id"]),
      "orders" => retention_orders($db, $session["farmer_id"]),
      "notifications" => $notifications,
      "unreadCount" => $unread,
    ]);
  }

  if ($method === "POST" && $path === "/me/renewals") {
    $session = commercial_require_farmer($db);
    $farmer = commercial_farmer($db, $session["farmer_id"]);
    $body = body_json();
    $planId = in_array($body["planId"] ?? "", ["basic", "plus", "professional", "strategic"], true) ? $body["planId"] : $farmer["membership_plan_id"];
    $planStmt = $db->prepare("SELECT * FROM plans WHERE id = ?");
    $planStmt->execute([$planId]);
    $plan = $planStmt->fetch(PDO::FETCH_ASSOC);
    if (!$plan) json_out(404, ["error" => "Membership plan not found."]);
    $pending = $db->prepare("SELECT id FROM membership_renewals WHERE farmer_id = ? AND status = 'pending_payment'");
    $pending->execute([$session["farmer_id"]]);
    if ($pending->fetchColumn()) json_out(409, ["error" => "A renewal request is already pending."]);
    $paid = $planId !== "basic" && (int)$plan["price_pkr"] !== 0;
    $reference = trim((string)($body["paymentReference"] ?? ""));
    if ($paid && $reference === "") json_out(422, ["error" => "Bank transfer reference is required for a paid renewal."]);
    $renewalId = retention_id();
    $status = $paid ? "pending_payment" : "pending_confirmation";
    $db->prepare("INSERT INTO membership_renewals (id, farmer_id, plan_id, status, payment_reference, created_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, NULL)")
      ->execute([$renewalId, $session["farmer_id"], $planId, $status, $reference !== "" ? $reference : null, retention_now()]);
    notify_farmer($db, $session["farmer_id"], "Renewal request received", $paid ? "Your paid renewal stays pending until finance confirms payment." : "Your Farm Basic renewal is awaiting Synergy confirmation.", "renewal");
    retention_audit($db, $session["farmer_id"], "renewal_requested", "membership_renewal", $renewalId, $planId);
    $saved = $db->prepare("SELECT * FROM membership_renewals WHERE id = ?");
    $saved->execute([$renewalId]);
    json_out(201, ["renewal" => $saved->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/me/rewards/redeem") {
    $session = commercial_require_farmer($db);
    $body = body_json();
    $amount = retention_money($body["amountPkr"] ?? 0);
    $account = retention_account($db, $session["farmer_id"]);
    $pendingStmt = $db->prepare("SELECT COALESCE(SUM(amount_pkr), 0) FROM loyalty_transactions WHERE farmer_id = ? AND kind = 'redeemed' AND status = 'pending'");
    $pendingStmt->execute([$session["farmer_id"]]);
    $pending = (int)$pendingStmt->fetchColumn();
    if ($amount < 1) json_out(422, ["error" => "Enter a redemption amount."]);
    if ($amount > (int)$account["balance_pkr"] - $pending) json_out(422, ["error" => "Redemption exceeds the available reward balance."]);
    $txId = retention_id();
    $db->prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'redeemed', ?, 'pending', NULL, ?, NULL, ?)")
      ->execute([$txId, retention_next_ref($db), $session["farmer_id"], $amount, "Redemption pending admin approval. Credits are not cash.", retention_now()]);
    notify_farmer($db, $session["farmer_id"], "Redemption requested", "A reward redemption of Rs " . number_format($amount) . " is awaiting approval.", "rewards");
    $saved = $db->prepare("SELECT * FROM loyalty_transactions WHERE id = ?");
    $saved->execute([$txId]);
    json_out(201, ["transaction" => $saved->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && preg_match('#^/me/notifications/([a-z0-9]+)/read$#', $path, $m)) {
    $session = commercial_require_farmer($db);
    $stmt = $db->prepare("SELECT * FROM notifications WHERE id = ?");
    $stmt->execute([$m[1]]);
    $note = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$note || $note["farmer_id"] !== $session["farmer_id"]) json_out(404, ["error" => "Notification not found."]);
    $db->prepare("UPDATE notifications SET read_at = ? WHERE id = ?")->execute([retention_now(), $note["id"]]);
    json_out(200, ["success" => true]);
  }

  if (substr($path, 0, 7) !== "/admin/") return false;
  if (!$adminSession || ($adminSession["role"] ?? "") !== "admin") json_out(401, ["error" => "Administrator sign-in required."]);

  if ($method === "GET" && $path === "/admin/loyalty") {
    json_out(200, [
      "rules" => $db->query("SELECT id, label, percent, fixed_pkr AS fixedPkr, enabled, notes FROM loyalty_rules")->fetchAll(PDO::FETCH_ASSOC),
      "transactions" => $db->query("SELECT * FROM loyalty_transactions ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC),
      "accounts" => $db->query("SELECT * FROM loyalty_accounts")->fetchAll(PDO::FETCH_ASSOC),
    ]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/loyalty/rules/([a-z_]+)$#', $path, $m)) {
    $allowed = ["qualifying_purchase", "repeat_order", "campaign_participation", "renewal", "referral"];
    if (!in_array($m[1], $allowed, true)) json_out(404, ["error" => "Reward rule not found."]);
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM loyalty_rules WHERE id = ?");
    $stmt->execute([$m[1]]);
    $rule = $stmt->fetch(PDO::FETCH_ASSOC);
    $db->prepare("UPDATE loyalty_rules SET percent = ?, fixed_pkr = ?, enabled = ?, notes = ? WHERE id = ?")->execute([
      array_key_exists("percent", $body) ? (float)$body["percent"] : $rule["percent"],
      array_key_exists("fixedPkr", $body) ? retention_money($body["fixedPkr"]) : $rule["fixed_pkr"],
      array_key_exists("enabled", $body) ? (!empty($body["enabled"]) ? 1 : 0) : $rule["enabled"],
      array_key_exists("notes", $body) ? (string)$body["notes"] : $rule["notes"],
      $rule["id"],
    ]);
    retention_audit($db, "admin", "loyalty_rule_updated", "loyalty_rule", $rule["id"], (string)($body["enabled"] ?? ""));
    $stmt->execute([$rule["id"]]);
    $updated = $stmt->fetch(PDO::FETCH_ASSOC);
    json_out(200, ["rule" => ["id" => $updated["id"], "label" => $updated["label"], "percent" => $updated["percent"], "fixedPkr" => (int)$updated["fixed_pkr"], "enabled" => (int)$updated["enabled"], "notes" => $updated["notes"]]]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/loyalty/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM loyalty_transactions WHERE id = ?");
    $stmt->execute([$m[1]]);
    $tx = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$tx) json_out(404, ["error" => "Reward transaction not found."]);
    if ((array_key_exists("amountPkr", $body) || array_key_exists("notes", $body)) && $tx["status"] === "pending") {
      $amount = array_key_exists("amountPkr", $body) ? retention_money($body["amountPkr"]) : (int)$tx["amount_pkr"];
      if ($amount < 1) json_out(422, ["error" => "Enter a valid reward amount."]);
      $db->prepare("UPDATE loyalty_transactions SET amount_pkr = ?, notes = ? WHERE id = ?")->execute([
        $amount,
        array_key_exists("notes", $body) ? (substr(trim((string)$body["notes"]), 0, 200) ?: null) : $tx["notes"],
        $tx["id"],
      ]);
      $stmt->execute([$tx["id"]]);
      $tx = $stmt->fetch(PDO::FETCH_ASSOC);
    }
    if (!empty($body["approve"]) && $tx["status"] === "pending" && $tx["kind"] === "earned") {
      retention_ensure_account($db, $tx["farmer_id"]);
      $db->prepare("UPDATE loyalty_transactions SET status = 'approved', expires_at = ? WHERE id = ?")->execute([$body["expiresAt"] ?? null, $tx["id"]]);
      $account = retention_account($db, $tx["farmer_id"]);
      $db->prepare("UPDATE loyalty_accounts SET balance_pkr = ?, earned_pkr = ? WHERE farmer_id = ?")
        ->execute([(int)$account["balance_pkr"] + (int)$tx["amount_pkr"], (int)$account["earned_pkr"] + (int)$tx["amount_pkr"], $tx["farmer_id"]]);
      notify_farmer($db, $tx["farmer_id"], "Reward approved", "Rs " . number_format((int)$tx["amount_pkr"]) . " purchasing credit is now available.", "rewards");
      retention_audit($db, "admin", "loyalty_approved", "loyalty_transaction", $tx["id"], (string)$tx["amount_pkr"]);
    }
    if (!empty($body["approve"]) && $tx["status"] === "pending" && $tx["kind"] === "redeemed") {
      $account = retention_account($db, $tx["farmer_id"]);
      if ((int)$tx["amount_pkr"] > (int)$account["balance_pkr"]) json_out(422, ["error" => "Redemption exceeds the available reward balance."]);
      $db->prepare("UPDATE loyalty_transactions SET status = 'approved' WHERE id = ?")->execute([$tx["id"]]);
      $db->prepare("UPDATE loyalty_accounts SET balance_pkr = ?, redeemed_pkr = ? WHERE farmer_id = ?")
        ->execute([(int)$account["balance_pkr"] - (int)$tx["amount_pkr"], (int)$account["redeemed_pkr"] + (int)$tx["amount_pkr"], $tx["farmer_id"]]);
      notify_farmer($db, $tx["farmer_id"], "Redemption approved", "Rs " . number_format((int)$tx["amount_pkr"]) . " reward credit was redeemed.", "rewards");
      retention_audit($db, "admin", "loyalty_redeemed", "loyalty_transaction", $tx["id"], (string)$tx["amount_pkr"]);
    }
    if (!empty($body["reject"]) && $tx["status"] === "pending") {
      $db->prepare("UPDATE loyalty_transactions SET status = 'rejected' WHERE id = ?")->execute([$tx["id"]]);
      notify_farmer($db, $tx["farmer_id"], "Reward request declined", "Synergy did not approve this reward transaction.", "rewards");
    }
    $stmt->execute([$tx["id"]]);
    json_out(200, ["transaction" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/loyalty/adjust") {
    $body = body_json();
    $farmerStmt = $db->prepare("SELECT id FROM farmers WHERE id = ?");
    $farmerStmt->execute([$body["farmerId"] ?? ""]);
    $farmerId = $farmerStmt->fetchColumn();
    if (!$farmerId) json_out(404, ["error" => "Farmer not found."]);
    $amount = retention_money($body["amountPkr"] ?? 0);
    if (!$amount) json_out(422, ["error" => "Enter an adjustment amount."]);
    retention_ensure_account($db, $farmerId);
    $account = retention_account($db, $farmerId);
    $nextBalance = (int)$account["balance_pkr"] + $amount;
    if ($nextBalance < 0) json_out(422, ["error" => "Adjustment would make the reward balance negative."]);
    $txId = retention_id();
    $db->prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'adjusted', ?, 'approved', NULL, ?, NULL, ?)")
      ->execute([$txId, retention_next_ref($db), $farmerId, $amount, (string)($body["notes"] ?? "Administrative adjustment"), retention_now()]);
    $db->prepare("UPDATE loyalty_accounts SET balance_pkr = ? WHERE farmer_id = ?")->execute([$nextBalance, $farmerId]);
    notify_farmer($db, $farmerId, "Reward balance adjusted", "Synergy recorded an authorised reward adjustment on your account.", "rewards");
    retention_audit($db, "admin", "loyalty_adjusted", "loyalty_account", $farmerId, (string)$amount);
    $saved = $db->prepare("SELECT * FROM loyalty_transactions WHERE id = ?");
    $saved->execute([$txId]);
    json_out(201, ["transaction" => $saved->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "GET" && $path === "/admin/renewals") {
    json_out(200, ["renewals" => $db->query("SELECT * FROM membership_renewals ORDER BY created_at DESC")->fetchAll(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/renewals/([a-z0-9]+)$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM membership_renewals WHERE id = ?");
    $stmt->execute([$m[1]]);
    $renewal = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$renewal) json_out(404, ["error" => "Renewal not found."]);
    if (array_key_exists("planId", $body) || array_key_exists("paymentReference", $body) || array_key_exists("status", $body)) {
      $planId = array_key_exists("planId", $body) ? trim((string)$body["planId"]) : $renewal["plan_id"];
      $planStmt = $db->prepare("SELECT id FROM plans WHERE id = ?");
      $planStmt->execute([$planId]);
      if (!$planStmt->fetch()) json_out(422, ["error" => "Select a valid membership plan."]);
      $status = in_array($body["status"] ?? "", ["pending_payment", "pending_confirmation", "confirmed", "rejected"], true) ? $body["status"] : $renewal["status"];
      $db->prepare("UPDATE membership_renewals SET plan_id = ?, payment_reference = ?, status = ? WHERE id = ?")->execute([
        $planId,
        array_key_exists("paymentReference", $body) ? (substr(trim((string)$body["paymentReference"]), 0, 80) ?: null) : $renewal["payment_reference"],
        $status,
        $renewal["id"],
      ]);
      $stmt->execute([$renewal["id"]]);
      $renewal = $stmt->fetch(PDO::FETCH_ASSOC);
    }
    if (!empty($body["confirm"])) {
      if ($renewal["status"] === "pending_payment" && empty($renewal["payment_reference"])) {
        json_out(422, ["error" => "A paid renewal needs a bank reference before confirmation."]);
      }
      $farmer = commercial_farmer($db, $renewal["farmer_id"]);
      $current = !empty($farmer["membership_expires_at"]) ? strtotime($farmer["membership_expires_at"]) : false;
      $start = ($current && $current > time()) ? $current : time();
      $expires = gmdate("c", $start + 365 * 24 * 3600);
      $db->prepare("UPDATE farmers SET membership_plan_id = ?, membership_status = 'active', membership_expires_at = ? WHERE id = ?")
        ->execute([$renewal["plan_id"], $expires, $farmer["id"]]);
      $db->prepare("UPDATE membership_renewals SET status = 'confirmed', confirmed_at = ? WHERE id = ?")->execute([retention_now(), $renewal["id"]]);
      notify_farmer($db, $farmer["id"], "Membership renewed", "Your Farm Club membership is active until " . date("d/m/Y", $start + 365 * 24 * 3600) . ".", "renewal");
      $ruleStmt = $db->prepare("SELECT * FROM loyalty_rules WHERE id = 'renewal'");
      $ruleStmt->execute();
      $rule = $ruleStmt->fetch(PDO::FETCH_ASSOC);
      if ($rule && (int)$rule["enabled"]) {
        $planStmt = $db->prepare("SELECT price_pkr FROM plans WHERE id = ?");
        $planStmt->execute([$renewal["plan_id"]]);
        $price = (int)$planStmt->fetchColumn();
        $amount = retention_money($rule["fixed_pkr"]) + (int)round(($price * (float)$rule["percent"]) / 100);
        if ($amount > 0) {
          $db->prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'earned', ?, 'pending', ?, ?, NULL, ?)")
            ->execute([retention_id(), retention_next_ref($db), $farmer["id"], $amount, $renewal["id"], "Renewal reward pending admin approval.", retention_now()]);
        }
      }
      retention_audit($db, "admin", "renewal_confirmed", "membership_renewal", $renewal["id"], $renewal["plan_id"]);
    }
    if (!empty($body["reject"])) {
      $db->prepare("UPDATE membership_renewals SET status = 'rejected' WHERE id = ?")->execute([$renewal["id"]]);
      notify_farmer($db, $renewal["farmer_id"], "Renewal not confirmed", "Synergy did not confirm this renewal request.", "renewal");
    }
    $stmt->execute([$renewal["id"]]);
    json_out(200, ["renewal" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "POST" && $path === "/admin/notifications") {
    $body = body_json();
    $title = trim((string)($body["title"] ?? ""));
    $message = trim((string)($body["body"] ?? ""));
    if ($title === "" || $message === "") json_out(422, ["error" => "Notification title and message are required."]);
    if (!empty($body["farmerId"])) {
      $stmt = $db->prepare("SELECT id FROM farmers WHERE id = ?");
      $stmt->execute([$body["farmerId"]]);
      $farmers = $stmt->fetchAll(PDO::FETCH_ASSOC);
    } else {
      $farmers = $db->query("SELECT id FROM farmers")->fetchAll(PDO::FETCH_ASSOC);
    }
    if (!$farmers) json_out(404, ["error" => "No matching farmers."]);
    foreach ($farmers as $farmer) notify_farmer($db, $farmer["id"], $title, $message, "admin");
    retention_audit($db, "admin", "notification_sent", "notification", $body["farmerId"] ?? "all", $title);
    json_out(201, ["sent" => count($farmers)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/bookings/([a-z0-9]+)/delivery$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM pre_bookings WHERE id = ?");
    $stmt->execute([$m[1]]);
    $booking = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$booking) json_out(404, ["error" => "Booking not found."]);
    if ($booking["booking_status"] !== "confirmed") json_out(422, ["error" => "Delivery updates are available only after the booking is confirmed."]);
    $status = $body["deliveryStatus"] ?? "";
    if (!in_array($status, ["not_dispatched", "dispatched", "delivered"], true)) json_out(422, ["error" => "Select a valid delivery status."]);
    $db->prepare("UPDATE pre_bookings SET delivery_status = ? WHERE id = ?")->execute([$status, $booking["id"]]);
    notify_farmer($db, $booking["farmer_id"], "Delivery update", "Booking " . $booking["reference"] . " is now " . str_replace("_", " ", $status) . ".", "delivery");
    retention_audit($db, "admin", "delivery_updated", "pre_booking", $booking["id"], $status);
    $stmt->execute([$booking["id"]]);
    json_out(200, ["booking" => $stmt->fetch(PDO::FETCH_ASSOC)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/products/([a-z0-9]+)/reward$#', $path, $m)) {
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
    $stmt->execute([$m[1]]);
    $product = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$product) json_out(404, ["error" => "Product not found."]);
    $db->prepare("UPDATE products SET reward_eligible = ? WHERE id = ?")->execute([!empty($body["rewardEligible"]) ? 1 : 0, $product["id"]]);
    retention_audit($db, "admin", "product_reward_eligibility", "product", $product["id"], !empty($body["rewardEligible"]) ? "eligible" : "ineligible");
    json_out(200, ["success" => true]);
  }

  return false;
}
