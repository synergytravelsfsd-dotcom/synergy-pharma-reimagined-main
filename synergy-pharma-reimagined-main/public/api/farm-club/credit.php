<?php
declare(strict_types=1);

function credit_id(): string {
  return bin2hex(random_bytes(8));
}

function credit_now(): string {
  return gmdate("c");
}

function credit_today(): string {
  return gmdate("Y-m-d");
}

function credit_money($value): int {
  return (int)round((float)$value);
}

function credit_date(?string $value): string {
  $text = trim((string)$value);
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $text)) return "";
  return $text;
}

function credit_add_days(string $date, int $days): string {
  if ($date === "") return "";
  $stamp = strtotime($date . " UTC");
  if ($stamp === false) return "";
  return gmdate("Y-m-d", $stamp + ($days * 86400));
}

function credit_setting(PDO $db, string $key, string $fallback = ""): string {
  $stmt = $db->prepare("SELECT value FROM settings WHERE key = ?");
  $stmt->execute([$key]);
  $value = $stmt->fetchColumn();
  return $value === false ? $fallback : (string)$value;
}

function credit_set_setting(PDO $db, string $key, string $value): void {
  $db->prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")->execute([$key, $value]);
}

function credit_audit(PDO $db, string $actor, string $action, string $entity, ?string $entityId, ?string $details): void {
  $db->prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    ->execute([credit_id(), $actor, $action, $entity, $entityId, $details, credit_now()]);
}

function ensure_credit_schema(PDO $db): void {
  $db->exec("
    CREATE TABLE IF NOT EXISTS credit_accounts (
      farmer_id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      status TEXT NOT NULL,
      credit_limit_pkr INTEGER NOT NULL,
      payment_days INTEGER,
      credit_start_basis TEXT,
      notes TEXT,
      approved_by TEXT,
      approved_at TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credit_invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT UNIQUE NOT NULL,
      farmer_id TEXT NOT NULL,
      shipment_id TEXT,
      product_name TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      cost_pkr INTEGER,
      issued_on TEXT NOT NULL,
      delivered_on TEXT,
      due_on TEXT NOT NULL,
      start_basis TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credit_payments (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL,
      farmer_id TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      paid_on TEXT NOT NULL,
      reference TEXT,
      recorded_by TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credit_events (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL,
      invoice_id TEXT,
      kind TEXT NOT NULL,
      status TEXT NOT NULL,
      details TEXT,
      requested_due_on TEXT,
      decided_by TEXT,
      decided_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      opening_balance_pkr INTEGER NOT NULL,
      monthly_repayment_pkr INTEGER,
      next_payment_on TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_supplier_entries (
      id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      entry_on TEXT NOT NULL,
      invoice_ref TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS import_shipments (
      id TEXT PRIMARY KEY,
      supplier_name TEXT NOT NULL,
      purchase_order TEXT,
      invoice_number TEXT,
      product_details TEXT NOT NULL,
      currency TEXT NOT NULL,
      invoice_value REAL NOT NULL,
      bl_date TEXT NOT NULL,
      credit_days INTEGER NOT NULL,
      due_on TEXT NOT NULL,
      expected_arrival TEXT,
      actual_arrival TEXT,
      clearance_status TEXT NOT NULL,
      landed_cost_pkr INTEGER,
      stock_received INTEGER,
      paid_value REAL,
      paid_pkr INTEGER,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS books_party_balances (
      id TEXT PRIMARY KEY,
      as_of TEXT NOT NULL,
      party_name TEXT NOT NULL,
      phone TEXT,
      receivable_pkr INTEGER NOT NULL,
      payable_pkr INTEGER NOT NULL,
      source TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS books_party_entries (
      id TEXT PRIMARY KEY,
      party_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      entry_on TEXT NOT NULL,
      reference TEXT,
      notes TEXT,
      recorded_by TEXT,
      created_at TEXT NOT NULL
    );
  ");
  $shipmentColumns = array_column($db->query("PRAGMA table_info(import_shipments)")->fetchAll(PDO::FETCH_ASSOC), "name");
  if (!in_array("paid_value", $shipmentColumns, true)) $db->exec("ALTER TABLE import_shipments ADD COLUMN paid_value REAL");
  if (!in_array("paid_pkr", $shipmentColumns, true)) $db->exec("ALTER TABLE import_shipments ADD COLUMN paid_pkr INTEGER");
  $defaults = [
    "credit_default_poultry_days" => "60",
    "credit_default_import_days" => "120",
    "credit_local_facility_pkr" => "",
    "credit_monthly_repayment_pkr" => "",
    "credit_working_capital_reserve_pkr" => "",
    "credit_safe_exposure_ceiling_pkr" => "",
    "credit_local_facility_kind" => "",
    "credit_poultry_start_basis" => "delivery_date",
    "credit_import_start_basis" => "bl_date",
    "credit_import_prearrival_charges" => "none",
  ];
  foreach ($defaults as $key => $value) {
    $stmt = $db->prepare("SELECT value FROM settings WHERE key = ?");
    $stmt->execute([$key]);
    if ($stmt->fetchColumn() === false) credit_set_setting($db, $key, $value);
  }
  apply_confirmed_credit_terms($db);
}

function apply_confirmed_credit_terms(PDO $db): void {
  if (credit_setting($db, "credit_confirmed_terms_2026_12_23") !== "") return;
  if (credit_setting($db, "credit_local_facility_pkr") === "") {
    credit_set_setting($db, "credit_local_facility_pkr", "13000000");
  }
  credit_set_setting($db, "credit_local_facility_kind", "original_facility");
  credit_set_setting($db, "credit_default_poultry_days", "60");
  credit_set_setting($db, "credit_poultry_start_basis", "delivery_date");
  credit_set_setting($db, "credit_default_import_days", "120");
  credit_set_setting($db, "credit_import_start_basis", "bl_date");
  credit_set_setting($db, "credit_import_prearrival_charges", "none");
  credit_set_setting($db, "credit_confirmed_terms_2026_12_23", "1");
}

function credit_role(?array $adminSession): string {
  $role = $adminSession["staff_role"] ?? "super_administrator";
  return $role === "" ? "super_administrator" : $role;
}

function credit_can_approve(string $role): bool {
  return in_array($role, ["super_administrator", "ceo", "finance", "credit_controller"], true);
}

function credit_can_write_money(string $role): bool {
  return in_array($role, ["super_administrator", "finance", "credit_controller"], true);
}

function credit_can_manage_shipments(string $role): bool {
  return in_array($role, ["super_administrator", "finance", "credit_controller", "procurement"], true);
}

function credit_paid(PDO $db, string $invoiceId): int {
  $stmt = $db->prepare("SELECT COALESCE(SUM(amount_pkr), 0) FROM credit_payments WHERE invoice_id = ?");
  $stmt->execute([$invoiceId]);
  return (int)$stmt->fetchColumn();
}

function credit_invoice_row(PDO $db, array $row): array {
  $paid = credit_paid($db, $row["id"]);
  $outstanding = max(0, (int)$row["amount_pkr"] - $paid);
  $status = $row["status"];
  if ($outstanding === 0) $status = "paid";
  elseif ($paid > 0 && $status !== "restructured") $status = "partial";
  elseif (credit_today() > $row["due_on"] && $status !== "restructured") $status = "overdue";
  elseif ($status === "overdue" && credit_today() <= $row["due_on"]) $status = "open";
  return [
    "id" => $row["id"],
    "invoiceNumber" => $row["invoice_number"],
    "farmerId" => $row["farmer_id"],
    "shipmentId" => $row["shipment_id"],
    "productName" => $row["product_name"],
    "amountPkr" => (int)$row["amount_pkr"],
    "costPkr" => $row["cost_pkr"] === null ? null : (int)$row["cost_pkr"],
    "paidPkr" => $paid,
    "outstandingPkr" => $outstanding,
    "issuedOn" => $row["issued_on"],
    "deliveredOn" => $row["delivered_on"],
    "dueOn" => $row["due_on"],
    "startBasis" => $row["start_basis"],
    "status" => $status,
    "notes" => $row["notes"],
    "createdAt" => $row["created_at"],
  ];
}

function credit_account_row(PDO $db, ?array $row, string $farmerId): array {
  $invoices = [];
  $stmt = $db->prepare("SELECT * FROM credit_invoices WHERE farmer_id = ?");
  $stmt->execute([$farmerId]);
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $invoice) $invoices[] = credit_invoice_row($db, $invoice);
  $outstanding = array_sum(array_column($invoices, "outstandingPkr"));
  $limit = $row ? (int)$row["credit_limit_pkr"] : 0;
  $status = $row["status"] ?? "not_approved";
  return [
    "farmerId" => $farmerId,
    "category" => $row["category"] ?? "registered_member",
    "status" => $status,
    "creditLimitPkr" => $limit,
    "availableCreditPkr" => $status === "approved" ? max(0, $limit - $outstanding) : 0,
    "outstandingPkr" => $outstanding,
    "paymentDays" => $row && $row["payment_days"] !== null ? (int)$row["payment_days"] : null,
    "creditStartBasis" => $row["credit_start_basis"] ?? null,
    "notes" => $row["notes"] ?? null,
    "approvedBy" => $row["approved_by"] ?? null,
    "approvedAt" => $row["approved_at"] ?? null,
    "updatedAt" => $row["updated_at"] ?? null,
    "membershipApprovesCredit" => false,
  ];
}

function credit_overdue_count(PDO $db, string $farmerId): int {
  $stmt = $db->prepare("SELECT * FROM credit_invoices WHERE farmer_id = ?");
  $stmt->execute([$farmerId]);
  $count = 0;
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $invoice) {
    $row = credit_invoice_row($db, $invoice);
    if ($row["outstandingPkr"] > 0 && $row["dueOn"] < credit_today()) $count++;
  }
  return $count;
}

function credit_outstanding_for_farmer(PDO $db, string $farmerId): int {
  $stmt = $db->prepare("SELECT * FROM credit_invoices WHERE farmer_id = ?");
  $stmt->execute([$farmerId]);
  $total = 0;
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $invoice) {
    $total += credit_invoice_row($db, $invoice)["outstandingPkr"];
  }
  return $total;
}

function credit_days_since_last_collection(PDO $db, string $farmerId): ?int {
  $stmt = $db->prepare("SELECT MAX(paid_on) FROM credit_payments WHERE farmer_id = ?");
  $stmt->execute([$farmerId]);
  $last = $stmt->fetchColumn();
  if (!$last) return null;
  return (int)floor((strtotime(credit_today() . " UTC") - strtotime($last . " UTC")) / 86400);
}

function credit_booking_block(PDO $db, string $farmerId): ?string {
  $stmt = $db->prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?");
  $stmt->execute([$farmerId]);
  $account = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
  $status = $account["status"] ?? "not_approved";
  if ($status === "suspended" || $status === "withdrawn") {
    return "Credit supply is suspended on this account. Contact Synergy before placing a new reservation.";
  }
  if (credit_overdue_count($db, $farmerId) > 0) {
    return "A Farm Club invoice is overdue. New unsecured supply is blocked until the account is brought current or management approves an exception.";
  }
  $outstanding = credit_outstanding_for_farmer($db, $farmerId);
  $idleDays = credit_days_since_last_collection($db, $farmerId);
  if ($outstanding > 0 && ($idleDays === null || $idleDays > 60)) {
    return "This account has an outstanding balance and no collection in the last 60 days. New unsecured supply is blocked until a collection is recorded or management approves an exception.";
  }
  return null;
}

function credit_overdue_import_block(PDO $db): ?string {
  $stmt = $db->prepare("SELECT * FROM import_shipments WHERE due_on < ? AND status NOT IN ('paid', 'closed', 'settled')");
  $stmt->execute([credit_today()]);
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $shipment) {
    $mapped = credit_shipment_row($db, $shipment);
    if ($mapped["remainingLiabilityPkr"] === null || $mapped["remainingLiabilityPkr"] > 0) {
      return "An import balance is overdue. A new import order stays blocked until the overdue import is paid or management approves an exception.";
    }
  }
  return null;
}

function credit_supplier_balance(PDO $db, array $supplier): array {
  $stmt = $db->prepare("SELECT * FROM local_supplier_entries WHERE supplier_id = ? ORDER BY entry_on, created_at");
  $stmt->execute([$supplier["id"]]);
  $entries = $stmt->fetchAll(PDO::FETCH_ASSOC);
  $balance = (int)$supplier["opening_balance_pkr"];
  $mapped = [];
  foreach ($entries as $entry) {
    $amount = (int)$entry["amount_pkr"];
    if ($entry["kind"] === "payment") $balance -= $amount;
    else $balance += $amount;
    $mapped[] = [
      "id" => $entry["id"],
      "kind" => $entry["kind"],
      "amountPkr" => $amount,
      "entryOn" => $entry["entry_on"],
      "invoiceRef" => $entry["invoice_ref"],
      "notes" => $entry["notes"],
    ];
  }
  return [
    "id" => $supplier["id"],
    "name" => $supplier["name"],
    "openingBalancePkr" => (int)$supplier["opening_balance_pkr"],
    "monthlyRepaymentPkr" => $supplier["monthly_repayment_pkr"] === null ? null : (int)$supplier["monthly_repayment_pkr"],
    "nextPaymentOn" => $supplier["next_payment_on"],
    "notes" => $supplier["notes"],
    "outstandingPkr" => $balance,
    "entries" => $mapped,
  ];
}

function credit_shipment_row(PDO $db, array $row): array {
  $stmt = $db->prepare("SELECT * FROM credit_invoices WHERE shipment_id = ?");
  $stmt->execute([$row["id"]]);
  $sales = 0;
  $collected = 0;
  $cost = 0;
  foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $invoice) {
    $mapped = credit_invoice_row($db, $invoice);
    $sales += $mapped["amountPkr"];
    $collected += $mapped["paidPkr"];
    $cost += (int)($mapped["costPkr"] ?? 0);
  }
  $landed = $row["landed_cost_pkr"] === null ? null : (int)$row["landed_cost_pkr"];
  $paidPkr = isset($row["paid_pkr"]) && $row["paid_pkr"] !== null ? (int)$row["paid_pkr"] : 0;
  $remaining = $landed === null ? null : max(0, $landed - $paidPkr);
  return [
    "id" => $row["id"],
    "supplierName" => $row["supplier_name"],
    "purchaseOrder" => $row["purchase_order"],
    "invoiceNumber" => $row["invoice_number"],
    "productDetails" => $row["product_details"],
    "currency" => $row["currency"],
    "invoiceValue" => (float)$row["invoice_value"],
    "paidValue" => isset($row["paid_value"]) && $row["paid_value"] !== null ? (float)$row["paid_value"] : 0,
    "paidPkr" => $paidPkr,
    "blDate" => $row["bl_date"],
    "creditDays" => (int)$row["credit_days"],
    "dueOn" => $row["due_on"],
    "expectedArrival" => $row["expected_arrival"],
    "actualArrival" => $row["actual_arrival"],
    "clearanceStatus" => $row["clearance_status"],
    "landedCostPkr" => $landed,
    "stockReceived" => $row["stock_received"] === null ? null : (int)$row["stock_received"],
    "status" => $row["status"],
    "salesPkr" => $sales,
    "collectedPkr" => $collected,
    "remainingLiabilityPkr" => $remaining,
    "grossMarginPkr" => $landed === null ? null : $sales - $landed,
    "collectionGapPkr" => $remaining === null ? null : max(0, $remaining - $collected),
    "daysToSupplierDue" => (int)floor((strtotime($row["due_on"] . " UTC") - strtotime(credit_today() . " UTC")) / 86400),
  ];
}

function credit_books_party_rows(PDO $db): array {
  $rows = [];
  foreach ($db->query("SELECT * FROM books_party_balances ORDER BY party_name")->fetchAll(PDO::FETCH_ASSOC) as $row) {
    $entryStmt = $db->prepare("SELECT * FROM books_party_entries WHERE party_id = ? ORDER BY entry_on, created_at");
    $entryStmt->execute([$row["id"]]);
    $entries = $entryStmt->fetchAll(PDO::FETCH_ASSOC);
    $collected = 0;
    $transferred = 0;
    $paid = 0;
    $mappedEntries = [];
    foreach ($entries as $entry) {
      $amount = (int)$entry["amount_pkr"];
      if ($entry["kind"] === "collection") $collected += $amount;
      if ($entry["kind"] === "transfer") $transferred += $amount;
      if ($entry["kind"] === "payment") $paid += $amount;
      $mappedEntries[] = [
        "id" => $entry["id"],
        "kind" => $entry["kind"],
        "amountPkr" => $amount,
        "entryOn" => $entry["entry_on"],
        "reference" => $entry["reference"],
        "notes" => $entry["notes"],
      ];
    }
    $rows[] = [
      "id" => $row["id"],
      "asOf" => $row["as_of"],
      "partyName" => $row["party_name"],
      "phone" => $row["phone"],
      "receivablePkr" => (int)$row["receivable_pkr"],
      "payablePkr" => (int)$row["payable_pkr"],
      "collectedPkr" => $collected,
      "transferredPkr" => $transferred,
      "paidPkr" => $paid,
      "receivableOutstandingPkr" => max(0, (int)$row["receivable_pkr"] - $collected - $transferred),
      "payableOutstandingPkr" => max(0, (int)$row["payable_pkr"] - $paid),
      "source" => $row["source"],
      "notes" => $row["notes"],
      "entries" => $mappedEntries,
    ];
  }
  return $rows;
}

function credit_dashboard(PDO $db): array {
  $today = credit_today();
  $invoices = array_map(fn($row) => credit_invoice_row($db, $row), $db->query("SELECT * FROM credit_invoices")->fetchAll(PDO::FETCH_ASSOC));
  $receivables = 0;
  $current = 0;
  $overdue = 0;
  $due7 = 0;
  $due15 = 0;
  $due30 = 0;
  $collectedDue = 0;
  $invoicedDue = 0;
  foreach ($invoices as $invoice) {
    $receivables += $invoice["outstandingPkr"];
    if ($invoice["outstandingPkr"] > 0 && $invoice["dueOn"] < $today) $overdue += $invoice["outstandingPkr"];
    else $current += $invoice["outstandingPkr"];
    if ($invoice["dueOn"] >= $today && $invoice["dueOn"] <= credit_add_days($today, 7)) $due7 += $invoice["outstandingPkr"];
    if ($invoice["dueOn"] >= $today && $invoice["dueOn"] <= credit_add_days($today, 15)) $due15 += $invoice["outstandingPkr"];
    if ($invoice["dueOn"] >= $today && $invoice["dueOn"] <= credit_add_days($today, 30)) $due30 += $invoice["outstandingPkr"];
    if ($invoice["dueOn"] <= $today) {
      $invoicedDue += $invoice["amountPkr"];
      $collectedDue += $invoice["paidPkr"];
    }
  }
  $books = credit_books_party_rows($db);
  $openingReceivables = array_sum(array_column($books, "receivableOutstandingPkr"));
  $suppliers = array_map(fn($row) => credit_supplier_balance($db, $row), $db->query("SELECT * FROM local_suppliers ORDER BY name")->fetchAll(PDO::FETCH_ASSOC));
  $manufacturerNames = array_map(fn($row) => strtolower($row["name"]), $suppliers);
  $otherPayables = 0;
  foreach ($books as $book) {
    $party = strtolower($book["partyName"]);
    $matched = false;
    foreach ($manufacturerNames as $name) {
      if (str_contains($party, $name) || str_contains($name, $party)) $matched = true;
    }
    if (!$matched) $otherPayables += $book["payableOutstandingPkr"];
  }
  $receivables += $openingReceivables;
  $current += $openingReceivables;
  $localBalance = array_sum(array_column($suppliers, "outstandingPkr")) + $otherPayables;
  $monthly = array_sum(array_map(fn($row) => (int)($row["monthlyRepaymentPkr"] ?? 0), $suppliers));
  $shipments = array_map(fn($row) => credit_shipment_row($db, $row), $db->query("SELECT * FROM import_shipments ORDER BY due_on")->fetchAll(PDO::FETCH_ASSOC));
  $importLiability = 0;
  $inventory = 0;
  $risks = [];
  foreach ($shipments as $shipment) {
    if ($shipment["status"] !== "paid" && $shipment["remainingLiabilityPkr"] !== null) $importLiability += $shipment["remainingLiabilityPkr"];
    if ($shipment["landedCostPkr"] !== null) $inventory += max(0, $shipment["landedCostPkr"] - (int)round($shipment["salesPkr"] > 0 ? 0 : $shipment["landedCostPkr"]));
    if ($shipment["status"] !== "paid" && $shipment["daysToSupplierDue"] <= 30) {
      $risks[] = [
        "shipmentId" => $shipment["id"],
        "supplierName" => $shipment["supplierName"],
        "dueOn" => $shipment["dueOn"],
        "collectionGapPkr" => $shipment["collectionGapPkr"],
        "message" => $shipment["collectionGapPkr"] ? "Collections on this shipment do not yet cover the recorded landed cost." : "Supplier payment date is approaching. Confirm collections against this shipment.",
      ];
    }
  }
  $accounts = $db->query("SELECT * FROM credit_accounts")->fetchAll(PDO::FETCH_ASSOC);
  $utilisation = [];
  foreach ($accounts as $account) {
    $mapped = credit_account_row($db, $account, $account["farmer_id"]);
    $utilisation[] = [
      "farmerId" => $account["farmer_id"],
      "status" => $mapped["status"],
      "creditLimitPkr" => $mapped["creditLimitPkr"],
      "outstandingPkr" => $mapped["outstandingPkr"],
      "availableCreditPkr" => $mapped["availableCreditPkr"],
    ];
  }
  $advances = 0;
  try {
    $advances = (int)$db->query("SELECT COALESCE(SUM(amount_pkr), 0) FROM advance_transactions WHERE status = 'verified'")->fetchColumn();
  } catch (Throwable $e) {
    $advances = 0;
  }
  return [
    "asOf" => $today,
    "totalFarmerReceivablesPkr" => $receivables,
    "openingVyaparReceivablesPkr" => $openingReceivables,
    "currentReceivablesPkr" => $current,
    "overdueReceivablesPkr" => $overdue,
    "collectionsDue7Pkr" => $due7,
    "collectionsDue15Pkr" => $due15,
    "collectionsDue30Pkr" => $due30,
    "localSupplierBalancePkr" => $localBalance,
    "otherPartyPayablesPkr" => $otherPayables,
    "monthlyManufacturerRepaymentPkr" => $monthly ?: null,
    "importLiabilitiesPkr" => $importLiability,
    "inventoryPkr" => $inventory,
    "customerAdvancesPkr" => $advances,
    "netWorkingCapitalExposurePkr" => $receivables + $inventory - $localBalance - $importLiability,
    "collectionRatio" => $invoicedDue > 0 ? round(($collectedDue / $invoicedDue) * 1000) / 10 : null,
    "cashFlowRisks" => $risks,
    "creditUtilisation" => $utilisation,
    "supplierCreditIsLiability" => true,
    "advancesAreNotRevenue" => true,
    "illustrativeImportBuffer" => "If product is delivered around day 30-45 from BL and collected 60 days later, collection may fall around day 90-105. That 15-30 day buffer is an illustration only. Live calculations use actual BL, delivery and due dates.",
  ];
}

function credit_settings_payload(PDO $db): array {
  return [
    "defaultPoultryDays" => (int)credit_setting($db, "credit_default_poultry_days", "60"),
    "defaultImportDays" => (int)credit_setting($db, "credit_default_import_days", "120"),
    "localFacilityPkr" => credit_setting($db, "credit_local_facility_pkr"),
    "localFacilityKind" => credit_setting($db, "credit_local_facility_kind", "original_facility"),
    "monthlyRepaymentPkr" => credit_setting($db, "credit_monthly_repayment_pkr"),
    "workingCapitalReservePkr" => credit_setting($db, "credit_working_capital_reserve_pkr"),
    "safeExposureCeilingPkr" => credit_setting($db, "credit_safe_exposure_ceiling_pkr"),
    "poultryStartBasis" => credit_setting($db, "credit_poultry_start_basis", "delivery_date"),
    "importStartBasis" => credit_setting($db, "credit_import_start_basis", "bl_date"),
    "importPrearrivalCharges" => credit_setting($db, "credit_import_prearrival_charges", "none"),
    "facilityFiguresConfirmed" => credit_setting($db, "credit_local_facility_pkr") !== "",
  ];
}

function credit_csv(array $rows, string $filename): void {
  header("Content-Type: text/csv; charset=utf-8");
  header("Content-Disposition: attachment; filename={$filename}");
  $out = fopen("php://output", "w");
  if ($rows) fputcsv($out, array_keys($rows[0]));
  foreach ($rows as $row) fputcsv($out, array_map("csv_cell", $row));
  fclose($out);
  exit;
}

function handle_credit_request(PDO $db, string $method, string $path, ?array $adminSession): bool {
  if ($method === "GET" && $path === "/me/credit") {
    $session = commercial_require_farmer($db);
    $stmt = $db->prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?");
    $stmt->execute([$session["farmer_id"]]);
    $account = credit_account_row($db, $stmt->fetch(PDO::FETCH_ASSOC) ?: null, $session["farmer_id"]);
    $invoices = [];
    $invoiceStmt = $db->prepare("SELECT * FROM credit_invoices WHERE farmer_id = ? ORDER BY due_on");
    $invoiceStmt->execute([$session["farmer_id"]]);
    foreach ($invoiceStmt->fetchAll(PDO::FETCH_ASSOC) as $invoice) $invoices[] = credit_invoice_row($db, $invoice);
    $payStmt = $db->prepare("SELECT id, invoice_id AS invoiceId, amount_pkr AS amountPkr, paid_on AS paidOn, reference FROM credit_payments WHERE farmer_id = ? ORDER BY paid_on DESC");
    $payStmt->execute([$session["farmer_id"]]);
    $eventStmt = $db->prepare("SELECT id, invoice_id AS invoiceId, kind, status, details, requested_due_on AS requestedDueOn, created_at AS createdAt FROM credit_events WHERE farmer_id = ? ORDER BY created_at DESC");
    $eventStmt->execute([$session["farmer_id"]]);
    json_out(200, [
      "account" => $account,
      "invoices" => $invoices,
      "payments" => $payStmt->fetchAll(PDO::FETCH_ASSOC),
      "events" => $eventStmt->fetchAll(PDO::FETCH_ASSOC),
      "notice" => "Membership does not approve credit. A flock result does not cancel an invoice. Any extension requires written management approval.",
    ]);
  }

  if ($method === "POST" && ($path === "/me/credit/flock-loss" || $path === "/me/credit/extension")) {
    $session = commercial_require_farmer($db);
    $body = body_json();
    $details = trim((string)($body["details"] ?? ""));
    if ($details === "") json_out(422, ["error" => "Describe the flock loss or requested extension."]);
    $invoiceId = trim((string)($body["invoiceId"] ?? ""));
    if ($invoiceId !== "") {
      $check = $db->prepare("SELECT id FROM credit_invoices WHERE id = ? AND farmer_id = ?");
      $check->execute([$invoiceId, $session["farmer_id"]]);
      if (!$check->fetch()) json_out(404, ["error" => "Invoice not found."]);
    }
    $kind = $path === "/me/credit/flock-loss" ? "flock_loss" : "extension_request";
    $eventId = credit_id();
    $db->prepare("INSERT INTO credit_events (id, farmer_id, invoice_id, kind, status, details, requested_due_on, created_at) VALUES (?, ?, ?, ?, 'submitted', ?, ?, ?)")
      ->execute([$eventId, $session["farmer_id"], $invoiceId !== "" ? $invoiceId : null, $kind, substr($details, 0, 1000), credit_date($body["requestedDueOn"] ?? "") ?: null, credit_now()]);
    credit_audit($db, $session["farmer_id"], $kind . "_submitted", "credit_event", $eventId, $details);
    json_out(201, ["event" => ["id" => $eventId, "kind" => $kind, "status" => "submitted"], "notice" => "The invoice remains payable until management records a written decision."]);
  }

  if (strpos($path, "/admin/credit") !== 0) return false;
  if (!$adminSession || ($adminSession["role"] ?? "") !== "admin") json_out(401, ["error" => "Administrator sign-in required."]);
  $role = credit_role($adminSession);

  if ($method === "GET" && $path === "/admin/credit") {
    $accounts = [];
    foreach ($db->query("SELECT f.id, f.membership_number, f.farm_name, f.full_name, f.farm_category, f.verification_status, a.category, a.status, a.credit_limit_pkr, a.payment_days, a.credit_start_basis, a.notes, a.approved_by, a.approved_at, a.updated_at FROM farmers f LEFT JOIN credit_accounts a ON a.farmer_id = f.id ORDER BY f.farm_name")->fetchAll(PDO::FETCH_ASSOC) as $row) {
      $account = credit_account_row($db, $row["status"] ? $row + ["farmer_id" => $row["id"]] : null, $row["id"]);
      $accounts[] = $account + [
        "membershipNumber" => $row["membership_number"],
        "farmName" => $row["farm_name"],
        "fullName" => $row["full_name"],
        "farmCategory" => $row["farm_category"],
        "verificationStatus" => $row["verification_status"],
      ];
    }
    $invoices = [];
    foreach ($db->query("SELECT i.*, f.farm_name, f.membership_number FROM credit_invoices i JOIN farmers f ON f.id = i.farmer_id ORDER BY i.due_on")->fetchAll(PDO::FETCH_ASSOC) as $row) {
      $invoices[] = credit_invoice_row($db, $row) + ["farmName" => $row["farm_name"], "membershipNumber" => $row["membership_number"]];
    }
    json_out(200, [
      "dashboard" => credit_dashboard($db),
      "settings" => credit_settings_payload($db),
      "accounts" => $accounts,
      "invoices" => $invoices,
      "payments" => $db->query("SELECT id, invoice_id AS invoiceId, farmer_id AS farmerId, amount_pkr AS amountPkr, paid_on AS paidOn, reference FROM credit_payments ORDER BY paid_on DESC")->fetchAll(PDO::FETCH_ASSOC),
      "events" => $db->query("SELECT e.*, f.farm_name FROM credit_events e JOIN farmers f ON f.id = e.farmer_id ORDER BY e.created_at DESC")->fetchAll(PDO::FETCH_ASSOC),
      "suppliers" => array_map(fn($row) => credit_supplier_balance($db, $row), $db->query("SELECT * FROM local_suppliers ORDER BY name")->fetchAll(PDO::FETCH_ASSOC)),
      "booksParties" => credit_books_party_rows($db),
      "shipments" => array_map(fn($row) => credit_shipment_row($db, $row), $db->query("SELECT * FROM import_shipments ORDER BY due_on")->fetchAll(PDO::FETCH_ASSOC)),
      "pilotGuidance" => [
        ["category" => "New verified farm", "limit" => "Rs 100,000-250,000", "terms" => "Short credit or cash initially"],
        ["category" => "Established farm", "limit" => "Rs 250,000-500,000", "terms" => "Up to agreed 60-day terms"],
        ["category" => "Preferred farm", "limit" => "Rs 500,000-1,000,000", "terms" => "Management approval"],
        ["category" => "Strategic farm", "limit" => "Above Rs 1,000,000", "terms" => "Credit committee approval"],
      ],
      "role" => $role,
      "canApproveCredit" => credit_can_approve($role),
    ]);
  }

  if ($method === "PATCH" && $path === "/admin/credit/settings") {
    if (!credit_can_write_money($role) && $role !== "ceo") json_out(403, ["error" => "This staff role cannot change credit settings."]);
    $body = body_json();
    if (isset($body["defaultPoultryDays"])) credit_set_setting($db, "credit_default_poultry_days", (string)max(0, credit_money($body["defaultPoultryDays"])));
    if (isset($body["defaultImportDays"])) credit_set_setting($db, "credit_default_import_days", (string)max(0, credit_money($body["defaultImportDays"])));
    foreach (["localFacilityPkr" => "credit_local_facility_pkr", "monthlyRepaymentPkr" => "credit_monthly_repayment_pkr", "workingCapitalReservePkr" => "credit_working_capital_reserve_pkr", "safeExposureCeilingPkr" => "credit_safe_exposure_ceiling_pkr"] as $field => $key) {
      if (array_key_exists($field, $body)) credit_set_setting($db, $key, $body[$field] === null || $body[$field] === "" ? "" : (string)credit_money($body[$field]));
    }
    credit_audit($db, $role, "credit_settings_updated", "settings", "credit", json_encode($body));
    json_out(200, ["settings" => credit_settings_payload($db)]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/credit/accounts/([a-z0-9]+)$#', $path, $m)) {
    if (!credit_can_approve($role)) json_out(403, ["error" => "Farm relationship officers cannot approve credit limits or change financial records."]);
    $farmerStmt = $db->prepare("SELECT * FROM farmers WHERE id = ?");
    $farmerStmt->execute([$m[1]]);
    $farmer = $farmerStmt->fetch(PDO::FETCH_ASSOC);
    if (!$farmer) json_out(404, ["error" => "Farm not found."]);
    $body = body_json();
    $existingStmt = $db->prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?");
    $existingStmt->execute([$farmer["id"]]);
    $existing = $existingStmt->fetch(PDO::FETCH_ASSOC) ?: null;
    $status = in_array($body["status"] ?? "", ["not_approved", "pending", "approved", "suspended", "withdrawn"], true) ? $body["status"] : ($existing["status"] ?? "pending");
    $category = in_array($body["category"] ?? "", ["registered_member", "verified_credit", "preferred_partner", "strategic"], true) ? $body["category"] : ($existing["category"] ?? "registered_member");
    $limit = array_key_exists("creditLimitPkr", $body) ? max(0, credit_money($body["creditLimitPkr"])) : (int)($existing["credit_limit_pkr"] ?? 0);
    if ($status === "approved" && ($farmer["verification_status"] ?? "") !== "verified") json_out(422, ["error" => "Credit can be approved only after the farm is verified."]);
    if ($status === "approved" && $limit <= 0) json_out(422, ["error" => "Enter an approved credit limit before activating credit."]);
    if ($limit > 1000000 && !in_array($role, ["super_administrator", "ceo"], true)) json_out(403, ["error" => "Limits above Rs 1,000,000 require CEO or super administrator approval."]);
    $days = array_key_exists("paymentDays", $body) ? credit_money($body["paymentDays"]) : ($existing["payment_days"] ?? (int)credit_setting($db, "credit_default_poultry_days", "60"));
    $basis = ($farmer["farm_category"] ?? "") === "poultry" ? "delivery_date" : (in_array($body["creditStartBasis"] ?? "", ["delivery_date", "invoice_date"], true) ? $body["creditStartBasis"] : ($existing["credit_start_basis"] ?? "delivery_date"));
    if ($status === "approved" && $basis === "") json_out(422, ["error" => "State whether the credit period starts on delivery or invoice date."]);
    $approvedBy = $status === "approved" ? $role : ($existing["approved_by"] ?? null);
    $approvedAt = $status === "approved" ? credit_now() : ($existing["approved_at"] ?? null);
    $db->prepare("INSERT INTO credit_accounts (farmer_id, category, status, credit_limit_pkr, payment_days, credit_start_basis, notes, approved_by, approved_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(farmer_id) DO UPDATE SET category = excluded.category, status = excluded.status, credit_limit_pkr = excluded.credit_limit_pkr, payment_days = excluded.payment_days, credit_start_basis = excluded.credit_start_basis, notes = excluded.notes, approved_by = excluded.approved_by, approved_at = excluded.approved_at, updated_at = excluded.updated_at")
      ->execute([$farmer["id"], $category, $status, $limit, $days, $basis, substr(trim((string)($body["notes"] ?? ($existing["notes"] ?? ""))), 0, 500), $approvedBy, $approvedAt, credit_now()]);
    credit_audit($db, $role, "credit_account_updated", "credit_account", $farmer["id"], $status . " " . $limit);
    $saved = $db->prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?");
    $saved->execute([$farmer["id"]]);
    json_out(200, ["account" => credit_account_row($db, $saved->fetch(PDO::FETCH_ASSOC), $farmer["id"])]);
  }

  if ($method === "POST" && $path === "/admin/credit/invoices") {
    if (!credit_can_write_money($role)) json_out(403, ["error" => "This staff role cannot issue credit invoices."]);
    $body = body_json();
    $farmerId = trim((string)($body["farmerId"] ?? ""));
    $accountStmt = $db->prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?");
    $accountStmt->execute([$farmerId]);
    $account = $accountStmt->fetch(PDO::FETCH_ASSOC);
    if (!$account || $account["status"] !== "approved") json_out(422, ["error" => "Issue credit only against an approved credit account."]);
    $block = credit_booking_block($db, $farmerId);
    if ($block && empty($body["authorisedOverride"])) json_out(409, ["error" => $block]);
    if ($block && empty($body["authorisedOverride"]) === false && !credit_can_approve($role)) json_out(403, ["error" => "Only authorised management can override an overdue credit block."]);
    $amount = credit_money($body["amountPkr"] ?? 0);
    if ($amount <= 0) json_out(422, ["error" => "Enter an invoice amount."]);
    $mapped = credit_account_row($db, $account, $farmerId);
    if ($amount > $mapped["availableCreditPkr"] && empty($body["authorisedOverride"])) json_out(409, ["error" => "This invoice would exceed the approved credit limit."]);
    $farmerStmt = $db->prepare("SELECT farm_category FROM farmers WHERE id = ?");
    $farmerStmt->execute([$farmerId]);
    $farmCategory = (string)$farmerStmt->fetchColumn();
    $basis = $farmCategory === "poultry" ? "delivery_date" : (in_array($body["startBasis"] ?? "", ["delivery_date", "invoice_date"], true) ? $body["startBasis"] : ($account["credit_start_basis"] ?: "delivery_date"));
    $issuedOn = credit_date($body["issuedOn"] ?? "") ?: credit_today();
    $deliveredOn = credit_date($body["deliveredOn"] ?? "");
    $startDate = $basis === "delivery_date" ? $deliveredOn : $issuedOn;
    if ($startDate === "") json_out(422, ["error" => $farmCategory === "poultry" ? "Poultry credit of 60 days starts on the product delivery date." : "A credit term needs an explicit delivery or invoice date."]);
    $days = $account["payment_days"] !== null ? (int)$account["payment_days"] : (int)credit_setting($db, "credit_default_poultry_days", "60");
    $dueOn = credit_date($body["dueOn"] ?? "") ?: credit_add_days($startDate, $days);
    $invoiceId = credit_id();
    $number = "INV-" . gmdate("Y") . "-" . strtoupper(substr($invoiceId, 0, 6));
    $db->prepare("INSERT INTO credit_invoices (id, invoice_number, farmer_id, shipment_id, product_name, amount_pkr, cost_pkr, issued_on, delivered_on, due_on, start_basis, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)")
      ->execute([$invoiceId, $number, $farmerId, trim((string)($body["shipmentId"] ?? "")) ?: null, substr(trim((string)($body["productName"] ?? "")), 0, 160) ?: "Farm Club supply", $amount, array_key_exists("costPkr", $body) && $body["costPkr"] !== "" ? credit_money($body["costPkr"]) : null, $issuedOn, $deliveredOn ?: null, $dueOn, $basis, substr(trim((string)($body["notes"] ?? "")), 0, 400), credit_now()]);
    credit_audit($db, $role, "credit_invoice_issued", "credit_invoice", $invoiceId, $number);
    $saved = $db->prepare("SELECT * FROM credit_invoices WHERE id = ?");
    $saved->execute([$invoiceId]);
    json_out(201, ["invoice" => credit_invoice_row($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "POST" && $path === "/admin/credit/payments") {
    if (!credit_can_write_money($role)) json_out(403, ["error" => "This staff role cannot record collections."]);
    $body = body_json();
    $stmt = $db->prepare("SELECT * FROM credit_invoices WHERE id = ?");
    $stmt->execute([$body["invoiceId"] ?? ""]);
    $invoice = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$invoice) json_out(404, ["error" => "Invoice not found."]);
    $amount = credit_money($body["amountPkr"] ?? 0);
    if ($amount <= 0) json_out(422, ["error" => "Enter a collection amount."]);
    $paidOn = credit_date($body["paidOn"] ?? "") ?: credit_today();
    $paymentId = credit_id();
    $db->prepare("INSERT INTO credit_payments (id, invoice_id, farmer_id, amount_pkr, paid_on, reference, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([$paymentId, $invoice["id"], $invoice["farmer_id"], $amount, $paidOn, substr(trim((string)($body["reference"] ?? "")), 0, 80), $role, credit_now()]);
    credit_audit($db, $role, "credit_payment_recorded", "credit_payment", $paymentId, (string)$amount);
    $saved = $db->prepare("SELECT * FROM credit_invoices WHERE id = ?");
    $saved->execute([$invoice["id"]]);
    json_out(201, ["invoice" => credit_invoice_row($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/credit/events/([a-z0-9]+)$#', $path, $m)) {
    if (!credit_can_approve($role)) json_out(403, ["error" => "Only authorised management can approve an extension or restructuring."]);
    $stmt = $db->prepare("SELECT * FROM credit_events WHERE id = ?");
    $stmt->execute([$m[1]]);
    $event = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$event) json_out(404, ["error" => "Credit event not found."]);
    $body = body_json();
    $status = in_array($body["status"] ?? "", ["submitted", "verified", "approved", "declined"], true) ? $body["status"] : $event["status"];
    $db->prepare("UPDATE credit_events SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?")->execute([$status, $role, credit_now(), $event["id"]]);
    if ($status === "approved" && !empty($event["invoice_id"]) && !empty($body["newDueOn"])) {
      $newDue = credit_date($body["newDueOn"]);
      if ($newDue === "") json_out(422, ["error" => "Enter the approved repayment date."]);
      $db->prepare("UPDATE credit_invoices SET due_on = ?, status = 'restructured' WHERE id = ?")->execute([$newDue, $event["invoice_id"]]);
    }
    credit_audit($db, $role, "credit_event_decided", "credit_event", $event["id"], $status);
    json_out(200, ["success" => true, "notice" => "A flock loss does not cancel the invoice unless management records a written restructuring."]);
  }

  if ($method === "POST" && $path === "/admin/credit/books-parties") {
    if (!credit_can_write_money($role)) json_out(403, ["error" => "This staff role cannot change opening party books."]);
    $body = body_json();
    $partyName = trim((string)($body["partyName"] ?? ""));
    $asOf = credit_date($body["asOf"] ?? "") ?: credit_today();
    if ($partyName === "") json_out(422, ["error" => "Enter the party name from the books."]);
    $receivable = credit_money($body["receivablePkr"] ?? 0);
    $payable = credit_money($body["payablePkr"] ?? 0);
    if ($receivable < 0 || $payable < 0) json_out(422, ["error" => "Opening balances cannot be negative."]);
    if ($receivable === 0 && $payable === 0) json_out(422, ["error" => "Enter a receivable or payable opening balance."]);
    $existing = $db->prepare("SELECT id FROM books_party_balances WHERE party_name = ? AND as_of = ?");
    $existing->execute([$partyName, $asOf]);
    if ($existing->fetchColumn()) json_out(409, ["error" => "This party opening balance is already recorded for that date."]);
    $partyId = credit_id();
    $db->prepare("INSERT INTO books_party_balances (id, as_of, party_name, phone, receivable_pkr, payable_pkr, source, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([$partyId, $asOf, substr($partyName, 0, 160), substr(trim((string)($body["phone"] ?? "")), 0, 40), $receivable, $payable, substr(trim((string)($body["source"] ?? "Vyapar party report")), 0, 120), substr(trim((string)($body["notes"] ?? "")), 0, 400), credit_now()]);
    credit_audit($db, $role, "books_party_opened", "books_party", $partyId, $partyName);
    $saved = null;
    foreach (credit_books_party_rows($db) as $row) if ($row["id"] === $partyId) $saved = $row;
    json_out(201, ["party" => $saved]);
  }

  if ($method === "POST" && preg_match('#^/admin/credit/books-parties/([a-z0-9]+)/entries$#', $path, $m)) {
    if (!credit_can_write_money($role)) json_out(403, ["error" => "This staff role cannot record books collections or payments."]);
    $stmt = $db->prepare("SELECT * FROM books_party_balances WHERE id = ?");
    $stmt->execute([$m[1]]);
    $party = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$party) json_out(404, ["error" => "Opening party balance not found."]);
    $body = body_json();
    $kind = in_array($body["kind"] ?? "", ["payment", "collection", "transfer"], true) ? $body["kind"] : "";
    if ($kind === "") json_out(422, ["error" => "Select collection, payment or transfer."]);
    $amount = credit_money($body["amountPkr"] ?? 0);
    if ($amount <= 0) json_out(422, ["error" => "Enter an amount."]);
    $mapped = null;
    foreach (credit_books_party_rows($db) as $row) if ($row["id"] === $party["id"]) $mapped = $row;
    if (($kind === "collection" || $kind === "transfer") && $amount > $mapped["receivableOutstandingPkr"]) json_out(422, ["error" => "This amount is larger than the remaining receivable."]);
    if ($kind === "payment" && $amount > $mapped["payableOutstandingPkr"]) json_out(422, ["error" => "This payment is larger than the remaining payable."]);
    $db->prepare("INSERT INTO books_party_entries (id, party_id, kind, amount_pkr, entry_on, reference, notes, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([credit_id(), $party["id"], $kind, $amount, credit_date($body["entryOn"] ?? "") ?: credit_today(), substr(trim((string)($body["reference"] ?? "")), 0, 80), substr(trim((string)($body["notes"] ?? "")), 0, 400), $role, credit_now()]);
    credit_audit($db, $role, "books_party_" . $kind, "books_party", $party["id"], (string)$amount);
    $saved = null;
    foreach (credit_books_party_rows($db) as $row) if ($row["id"] === $party["id"]) $saved = $row;
    json_out(201, ["party" => $saved]);
  }

  if ($method === "POST" && $path === "/admin/credit/suppliers") {
    if (!credit_can_write_money($role)) json_out(403, ["error" => "This staff role cannot change supplier ledgers."]);
    $body = body_json();
    $name = trim((string)($body["name"] ?? ""));
    if ($name === "") json_out(422, ["error" => "Enter the manufacturer name."]);
    $id = credit_id();
    $db->prepare("INSERT INTO local_suppliers (id, name, opening_balance_pkr, monthly_repayment_pkr, next_payment_on, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      ->execute([$id, substr($name, 0, 120), credit_money($body["openingBalancePkr"] ?? 0), array_key_exists("monthlyRepaymentPkr", $body) && $body["monthlyRepaymentPkr"] !== "" ? credit_money($body["monthlyRepaymentPkr"]) : null, credit_date($body["nextPaymentOn"] ?? "") ?: null, substr(trim((string)($body["notes"] ?? "")), 0, 400), credit_now()]);
    credit_audit($db, $role, "local_supplier_created", "local_supplier", $id, $name);
    $saved = $db->prepare("SELECT * FROM local_suppliers WHERE id = ?");
    $saved->execute([$id]);
    json_out(201, ["supplier" => credit_supplier_balance($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "POST" && preg_match('#^/admin/credit/suppliers/([a-z0-9]+)/entries$#', $path, $m)) {
    if (!credit_can_write_money($role)) json_out(403, ["error" => "This staff role cannot change supplier ledgers."]);
    $stmt = $db->prepare("SELECT * FROM local_suppliers WHERE id = ?");
    $stmt->execute([$m[1]]);
    $supplier = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$supplier) json_out(404, ["error" => "Supplier not found."]);
    $body = body_json();
    $kind = in_array($body["kind"] ?? "", ["supply", "payment", "adjustment"], true) ? $body["kind"] : "";
    if ($kind === "") json_out(422, ["error" => "Select supply, payment or adjustment."]);
    $amount = credit_money($body["amountPkr"] ?? 0);
    if ($amount <= 0) json_out(422, ["error" => "Enter an amount."]);
    $entryId = credit_id();
    $db->prepare("INSERT INTO local_supplier_entries (id, supplier_id, kind, amount_pkr, entry_on, invoice_ref, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([$entryId, $supplier["id"], $kind, $amount, credit_date($body["entryOn"] ?? "") ?: credit_today(), substr(trim((string)($body["invoiceRef"] ?? "")), 0, 80), substr(trim((string)($body["notes"] ?? "")), 0, 400), credit_now()]);
    credit_audit($db, $role, "local_supplier_entry", "local_supplier", $supplier["id"], $kind);
    json_out(201, ["supplier" => credit_supplier_balance($db, $supplier)]);
  }

  if ($method === "POST" && $path === "/admin/credit/shipments") {
    if (!credit_can_manage_shipments($role)) json_out(403, ["error" => "This staff role cannot record import shipments."]);
    $body = body_json();
    $supplier = trim((string)($body["supplierName"] ?? ""));
    $product = trim((string)($body["productDetails"] ?? ""));
    $blDate = credit_date($body["blDate"] ?? "");
    if ($supplier === "" || $product === "" || $blDate === "") json_out(422, ["error" => "Enter the overseas supplier, product details and Bill of Lading date."]);
    $importBlock = credit_overdue_import_block($db);
    if ($importBlock && empty($body["authorisedOverride"])) json_out(409, ["error" => $importBlock]);
    if ($importBlock && empty($body["authorisedOverride"]) === false && !credit_can_approve($role)) json_out(403, ["error" => "Only authorised management can override an overdue import block."]);
    $days = array_key_exists("creditDays", $body) && $body["creditDays"] !== "" ? credit_money($body["creditDays"]) : (int)credit_setting($db, "credit_default_import_days", "120");
    $id = credit_id();
    $db->prepare("INSERT INTO import_shipments (id, supplier_name, purchase_order, invoice_number, product_details, currency, invoice_value, bl_date, credit_days, due_on, expected_arrival, actual_arrival, clearance_status, landed_cost_pkr, stock_received, paid_value, paid_pkr, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      ->execute([$id, substr($supplier, 0, 120), substr(trim((string)($body["purchaseOrder"] ?? "")), 0, 80), substr(trim((string)($body["invoiceNumber"] ?? "")), 0, 80), substr($product, 0, 400), substr(trim((string)($body["currency"] ?? "USD")), 0, 8), (float)($body["invoiceValue"] ?? 0), $blDate, $days, credit_add_days($blDate, $days), credit_date($body["expectedArrival"] ?? "") ?: null, credit_date($body["actualArrival"] ?? "") ?: null, substr(trim((string)($body["clearanceStatus"] ?? "pending")), 0, 40), array_key_exists("landedCostPkr", $body) && $body["landedCostPkr"] !== "" ? credit_money($body["landedCostPkr"]) : null, array_key_exists("stockReceived", $body) && $body["stockReceived"] !== "" ? credit_money($body["stockReceived"]) : null, array_key_exists("paidValue", $body) && $body["paidValue"] !== "" ? (float)$body["paidValue"] : 0, array_key_exists("paidPkr", $body) && $body["paidPkr"] !== "" ? credit_money($body["paidPkr"]) : 0, "open", credit_now()]);
    credit_audit($db, $role, "import_shipment_created", "import_shipment", $id, $blDate);
    $saved = $db->prepare("SELECT * FROM import_shipments WHERE id = ?");
    $saved->execute([$id]);
    json_out(201, ["shipment" => credit_shipment_row($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "PATCH" && preg_match('#^/admin/credit/shipments/([a-z0-9]+)$#', $path, $m)) {
    if (!credit_can_manage_shipments($role)) json_out(403, ["error" => "This staff role cannot update import shipments."]);
    $stmt = $db->prepare("SELECT * FROM import_shipments WHERE id = ?");
    $stmt->execute([$m[1]]);
    $shipment = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$shipment) json_out(404, ["error" => "Shipment not found."]);
    $body = body_json();
    $blDate = array_key_exists("blDate", $body) ? credit_date($body["blDate"]) : $shipment["bl_date"];
    $days = array_key_exists("creditDays", $body) ? credit_money($body["creditDays"]) : (int)$shipment["credit_days"];
    if ($blDate === "") json_out(422, ["error" => "Bill of Lading date is required."]);
    $db->prepare("UPDATE import_shipments SET supplier_name = ?, purchase_order = ?, invoice_number = ?, product_details = ?, currency = ?, invoice_value = ?, bl_date = ?, credit_days = ?, due_on = ?, expected_arrival = ?, actual_arrival = ?, clearance_status = ?, landed_cost_pkr = ?, stock_received = ?, paid_value = ?, paid_pkr = ?, status = ? WHERE id = ?")
      ->execute([
        substr(trim((string)($body["supplierName"] ?? $shipment["supplier_name"])), 0, 120),
        $body["purchaseOrder"] ?? $shipment["purchase_order"],
        $body["invoiceNumber"] ?? $shipment["invoice_number"],
        substr(trim((string)($body["productDetails"] ?? $shipment["product_details"])), 0, 400),
        $body["currency"] ?? $shipment["currency"],
        array_key_exists("invoiceValue", $body) ? (float)$body["invoiceValue"] : (float)$shipment["invoice_value"],
        $blDate,
        $days,
        credit_add_days($blDate, $days),
        array_key_exists("expectedArrival", $body) ? (credit_date($body["expectedArrival"]) ?: null) : $shipment["expected_arrival"],
        array_key_exists("actualArrival", $body) ? (credit_date($body["actualArrival"]) ?: null) : $shipment["actual_arrival"],
        $body["clearanceStatus"] ?? $shipment["clearance_status"],
        array_key_exists("landedCostPkr", $body) ? ($body["landedCostPkr"] === "" || $body["landedCostPkr"] === null ? null : credit_money($body["landedCostPkr"])) : $shipment["landed_cost_pkr"],
        array_key_exists("stockReceived", $body) ? ($body["stockReceived"] === "" || $body["stockReceived"] === null ? null : credit_money($body["stockReceived"])) : $shipment["stock_received"],
        array_key_exists("paidValue", $body) ? (float)$body["paidValue"] : ($shipment["paid_value"] ?? 0),
        array_key_exists("paidPkr", $body) ? credit_money($body["paidPkr"]) : ($shipment["paid_pkr"] ?? 0),
        in_array($body["status"] ?? "", ["open", "arrived", "cleared", "paid"], true) ? $body["status"] : $shipment["status"],
        $shipment["id"],
      ]);
    credit_audit($db, $role, "import_shipment_updated", "import_shipment", $shipment["id"], $blDate);
    $saved = $db->prepare("SELECT * FROM import_shipments WHERE id = ?");
    $saved->execute([$shipment["id"]]);
    json_out(200, ["shipment" => credit_shipment_row($db, $saved->fetch(PDO::FETCH_ASSOC))]);
  }

  if ($method === "GET" && $path === "/admin/credit/export") {
    $type = trim((string)($_GET["type"] ?? "receivables"));
    if ($type === "suppliers") {
      $rows = [];
      foreach ($db->query("SELECT * FROM local_suppliers ORDER BY name")->fetchAll(PDO::FETCH_ASSOC) as $supplier) {
        $mapped = credit_supplier_balance($db, $supplier);
        $rows[] = ["supplier" => $mapped["name"], "opening_balance_pkr" => $mapped["openingBalancePkr"], "outstanding_pkr" => $mapped["outstandingPkr"], "monthly_repayment_pkr" => $mapped["monthlyRepaymentPkr"], "next_payment_on" => $mapped["nextPaymentOn"]];
      }
      credit_csv($rows ?: [["supplier" => "", "opening_balance_pkr" => "", "outstanding_pkr" => "", "monthly_repayment_pkr" => "", "next_payment_on" => ""]], "farm-club-supplier-credit.csv");
    }
    if ($type === "shipments") {
      $rows = [];
      foreach ($db->query("SELECT * FROM import_shipments ORDER BY due_on")->fetchAll(PDO::FETCH_ASSOC) as $shipment) {
        $mapped = credit_shipment_row($db, $shipment);
        $rows[] = ["supplier" => $mapped["supplierName"], "bl_date" => $mapped["blDate"], "due_on" => $mapped["dueOn"], "landed_cost_pkr" => $mapped["landedCostPkr"], "sales_pkr" => $mapped["salesPkr"], "collected_pkr" => $mapped["collectedPkr"], "collection_gap_pkr" => $mapped["collectionGapPkr"]];
      }
      credit_csv($rows ?: [["supplier" => "", "bl_date" => "", "due_on" => "", "landed_cost_pkr" => "", "sales_pkr" => "", "collected_pkr" => "", "collection_gap_pkr" => ""]], "farm-club-import-shipments.csv");
    }
    $rows = [];
    foreach ($db->query("SELECT i.*, f.farm_name, f.membership_number FROM credit_invoices i JOIN farmers f ON f.id = i.farmer_id ORDER BY i.due_on")->fetchAll(PDO::FETCH_ASSOC) as $invoice) {
      $mapped = credit_invoice_row($db, $invoice);
      if ($type === "overdue" && $mapped["status"] !== "overdue") continue;
      $rows[] = ["membership_number" => $invoice["membership_number"], "farm_name" => $invoice["farm_name"], "invoice_number" => $mapped["invoiceNumber"], "amount_pkr" => $mapped["amountPkr"], "paid_pkr" => $mapped["paidPkr"], "outstanding_pkr" => $mapped["outstandingPkr"], "due_on" => $mapped["dueOn"], "status" => $mapped["status"]];
    }
    credit_csv($rows ?: [["membership_number" => "", "farm_name" => "", "invoice_number" => "", "amount_pkr" => "", "paid_pkr" => "", "outstanding_pkr" => "", "due_on" => "", "status" => ""]], $type === "overdue" ? "farm-club-overdue-receivables.csv" : "farm-club-receivables.csv");
  }

  json_out(404, ["error" => "Farm Club credit endpoint not found."]);
}
