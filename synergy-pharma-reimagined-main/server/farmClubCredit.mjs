import { randomBytes } from "node:crypto";

function id() {
  return randomBytes(8).toString("hex");
}

function now() {
  return new Date().toISOString();
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function money(value) {
  return Math.round(Number(value) || 0);
}

function dateValue(value) {
  const text = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

function addDays(date, days) {
  if (!date) return "";
  const start = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return "";
  start.setUTCDate(start.getUTCDate() + Number(days || 0));
  return start.toISOString().slice(0, 10);
}

function setting(db, key, fallback = "") {
  return db.prepare("SELECT value FROM settings WHERE key = ?").get(key)?.value ?? fallback;
}

function setSetting(db, key, value) {
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}

function audit(db, actor, action, entity, entityId, details) {
  db.prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id(), actor, action, entity, entityId, details, now());
}

function reply(json, res, status, body) {
  json(res, status, body);
  return true;
}

export function ensureCreditSchema(db) {
  db.exec(`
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
  `);
  const shipmentColumns = db.prepare("PRAGMA table_info(import_shipments)").all().map((column) => column.name);
  if (!shipmentColumns.includes("paid_value")) db.exec("ALTER TABLE import_shipments ADD COLUMN paid_value REAL");
  if (!shipmentColumns.includes("paid_pkr")) db.exec("ALTER TABLE import_shipments ADD COLUMN paid_pkr INTEGER");
  const defaults = {
    credit_default_poultry_days: "60",
    credit_default_import_days: "120",
    credit_local_facility_pkr: "",
    credit_monthly_repayment_pkr: "",
    credit_working_capital_reserve_pkr: "",
    credit_safe_exposure_ceiling_pkr: "",
    credit_local_facility_kind: "",
    credit_poultry_start_basis: "delivery_date",
    credit_import_start_basis: "bl_date",
    credit_import_prearrival_charges: "none",
  };
  for (const [key, value] of Object.entries(defaults)) {
    if (db.prepare("SELECT value FROM settings WHERE key = ?").get(key) == null) setSetting(db, key, value);
  }
  applyConfirmedCreditTerms(db);
}

function applyConfirmedCreditTerms(db) {
  if (setting(db, "credit_confirmed_terms_2026_12_23")) return;
  if (!setting(db, "credit_local_facility_pkr")) setSetting(db, "credit_local_facility_pkr", "13000000");
  setSetting(db, "credit_local_facility_kind", "original_facility");
  setSetting(db, "credit_default_poultry_days", "60");
  setSetting(db, "credit_poultry_start_basis", "delivery_date");
  setSetting(db, "credit_default_import_days", "120");
  setSetting(db, "credit_import_start_basis", "bl_date");
  setSetting(db, "credit_import_prearrival_charges", "none");
  setSetting(db, "credit_confirmed_terms_2026_12_23", "1");
}

function roleOf(adminSession) {
  return adminSession?.staff_role || "super_administrator";
}

function canApprove(role) {
  return ["super_administrator", "ceo", "finance", "credit_controller"].includes(role);
}

function canWriteMoney(role) {
  return ["super_administrator", "finance", "credit_controller"].includes(role);
}

function canManageShipments(role) {
  return ["super_administrator", "finance", "credit_controller", "procurement"].includes(role);
}

function paidAmount(db, invoiceId) {
  return db.prepare("SELECT COALESCE(SUM(amount_pkr), 0) AS paid FROM credit_payments WHERE invoice_id = ?").get(invoiceId).paid;
}

function invoiceRow(db, row) {
  const paid = paidAmount(db, row.id);
  const outstanding = Math.max(0, row.amount_pkr - paid);
  let status = row.status;
  if (outstanding === 0) status = "paid";
  else if (paid > 0 && status !== "restructured") status = "partial";
  else if (today() > row.due_on && status !== "restructured") status = "overdue";
  else if (status === "overdue" && today() <= row.due_on) status = "open";
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    farmerId: row.farmer_id,
    shipmentId: row.shipment_id,
    productName: row.product_name,
    amountPkr: row.amount_pkr,
    costPkr: row.cost_pkr,
    paidPkr: paid,
    outstandingPkr: outstanding,
    issuedOn: row.issued_on,
    deliveredOn: row.delivered_on,
    dueOn: row.due_on,
    startBasis: row.start_basis,
    status,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

function accountRow(db, row, farmerId) {
  const invoices = db.prepare("SELECT * FROM credit_invoices WHERE farmer_id = ?").all(farmerId).map((invoice) => invoiceRow(db, invoice));
  const outstanding = invoices.reduce((sum, invoice) => sum + invoice.outstandingPkr, 0);
  const limit = row ? row.credit_limit_pkr : 0;
  const status = row?.status || "not_approved";
  return {
    farmerId,
    category: row?.category || "registered_member",
    status,
    creditLimitPkr: limit,
    availableCreditPkr: status === "approved" ? Math.max(0, limit - outstanding) : 0,
    outstandingPkr: outstanding,
    paymentDays: row?.payment_days ?? null,
    creditStartBasis: row?.credit_start_basis ?? null,
    notes: row?.notes ?? null,
    approvedBy: row?.approved_by ?? null,
    approvedAt: row?.approved_at ?? null,
    updatedAt: row?.updated_at ?? null,
    membershipApprovesCredit: false,
  };
}

function overdueCount(db, farmerId) {
  return db.prepare("SELECT * FROM credit_invoices WHERE farmer_id = ?").all(farmerId)
    .map((invoice) => invoiceRow(db, invoice))
    .filter((invoice) => invoice.outstandingPkr > 0 && invoice.dueOn < today()).length;
}

function outstandingForFarmer(db, farmerId) {
  return db.prepare("SELECT * FROM credit_invoices WHERE farmer_id = ?").all(farmerId)
    .map((invoice) => invoiceRow(db, invoice))
    .reduce((sum, invoice) => sum + invoice.outstandingPkr, 0);
}

function daysSinceLastCollection(db, farmerId) {
  const last = db.prepare("SELECT MAX(paid_on) AS paid_on FROM credit_payments WHERE farmer_id = ?").get(farmerId)?.paid_on;
  if (!last) return null;
  return Math.floor((Date.parse(`${today()}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86400000);
}

export function creditBookingBlock(db, farmerId) {
  const account = db.prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?").get(farmerId);
  const status = account?.status || "not_approved";
  if (status === "suspended" || status === "withdrawn") {
    return "Credit supply is suspended on this account. Contact Synergy before placing a new reservation.";
  }
  if (overdueCount(db, farmerId) > 0) {
    return "A Farm Club invoice is overdue. New unsecured supply is blocked until the account is brought current or management approves an exception.";
  }
  const outstanding = outstandingForFarmer(db, farmerId);
  const idleDays = daysSinceLastCollection(db, farmerId);
  if (outstanding > 0 && (idleDays === null || idleDays > 60)) {
    return "This account has an outstanding balance and no collection in the last 60 days. New unsecured supply is blocked until a collection is recorded or management approves an exception.";
  }
  return null;
}

function overdueImportBlock(db) {
  const overdue = db.prepare("SELECT * FROM import_shipments WHERE due_on < ? AND status NOT IN ('paid', 'closed', 'settled')").all(today()).find((row) => {
    const mapped = shipmentRow(db, row);
    return mapped.remainingLiabilityPkr == null || mapped.remainingLiabilityPkr > 0;
  });
  if (overdue) {
    return "An import balance is overdue. A new import order stays blocked until the overdue import is paid or management approves an exception.";
  }
  return null;
}

function supplierBalance(db, supplier) {
  const entries = db.prepare("SELECT * FROM local_supplier_entries WHERE supplier_id = ? ORDER BY entry_on, created_at").all(supplier.id);
  let balance = supplier.opening_balance_pkr;
  const mapped = entries.map((entry) => {
    if (entry.kind === "payment") balance -= entry.amount_pkr;
    else balance += entry.amount_pkr;
    return { id: entry.id, kind: entry.kind, amountPkr: entry.amount_pkr, entryOn: entry.entry_on, invoiceRef: entry.invoice_ref, notes: entry.notes };
  });
  return {
    id: supplier.id,
    name: supplier.name,
    openingBalancePkr: supplier.opening_balance_pkr,
    monthlyRepaymentPkr: supplier.monthly_repayment_pkr,
    nextPaymentOn: supplier.next_payment_on,
    notes: supplier.notes,
    outstandingPkr: balance,
    entries: mapped,
  };
}

function shipmentRow(db, row) {
  const invoices = db.prepare("SELECT * FROM credit_invoices WHERE shipment_id = ?").all(row.id).map((invoice) => invoiceRow(db, invoice));
  const sales = invoices.reduce((sum, invoice) => sum + invoice.amountPkr, 0);
  const collected = invoices.reduce((sum, invoice) => sum + invoice.paidPkr, 0);
  const landed = row.landed_cost_pkr;
  const paidPkr = row.paid_pkr == null ? 0 : Number(row.paid_pkr);
  const remaining = landed == null ? null : Math.max(0, landed - paidPkr);
  return {
    id: row.id,
    supplierName: row.supplier_name,
    purchaseOrder: row.purchase_order,
    invoiceNumber: row.invoice_number,
    productDetails: row.product_details,
    currency: row.currency,
    invoiceValue: row.invoice_value,
    paidValue: row.paid_value == null ? 0 : Number(row.paid_value),
    paidPkr,
    blDate: row.bl_date,
    creditDays: row.credit_days,
    dueOn: row.due_on,
    expectedArrival: row.expected_arrival,
    actualArrival: row.actual_arrival,
    clearanceStatus: row.clearance_status,
    landedCostPkr: landed,
    stockReceived: row.stock_received,
    status: row.status,
    salesPkr: sales,
    collectedPkr: collected,
    remainingLiabilityPkr: remaining,
    grossMarginPkr: landed == null ? null : sales - landed,
    collectionGapPkr: remaining == null ? null : Math.max(0, remaining - collected),
    daysToSupplierDue: Math.floor((Date.parse(`${row.due_on}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86400000),
  };
}

function booksPartyRows(db) {
  return db.prepare("SELECT * FROM books_party_balances ORDER BY party_name").all().map((row) => {
    const entries = db.prepare("SELECT * FROM books_party_entries WHERE party_id = ? ORDER BY entry_on, created_at").all(row.id);
    const collected = entries.filter((entry) => entry.kind === "collection").reduce((sum, entry) => sum + entry.amount_pkr, 0);
    const transferred = entries.filter((entry) => entry.kind === "transfer").reduce((sum, entry) => sum + entry.amount_pkr, 0);
    const paid = entries.filter((entry) => entry.kind === "payment").reduce((sum, entry) => sum + entry.amount_pkr, 0);
    return {
      id: row.id,
      asOf: row.as_of,
      partyName: row.party_name,
      phone: row.phone,
      receivablePkr: row.receivable_pkr,
      payablePkr: row.payable_pkr,
      collectedPkr: collected,
      transferredPkr: transferred,
      paidPkr: paid,
      receivableOutstandingPkr: Math.max(0, row.receivable_pkr - collected - transferred),
      payableOutstandingPkr: Math.max(0, row.payable_pkr - paid),
      source: row.source,
      notes: row.notes,
      entries: entries.map((entry) => ({ id: entry.id, kind: entry.kind, amountPkr: entry.amount_pkr, entryOn: entry.entry_on, reference: entry.reference, notes: entry.notes })),
    };
  });
}

function dashboard(db) {
  const invoices = db.prepare("SELECT * FROM credit_invoices").all().map((row) => invoiceRow(db, row));
  let receivables = 0;
  let current = 0;
  let overdue = 0;
  let due7 = 0;
  let due15 = 0;
  let due30 = 0;
  let collectedDue = 0;
  let invoicedDue = 0;
  for (const invoice of invoices) {
    receivables += invoice.outstandingPkr;
    if (invoice.outstandingPkr > 0 && invoice.dueOn < today()) overdue += invoice.outstandingPkr;
    else current += invoice.outstandingPkr;
    if (invoice.dueOn >= today() && invoice.dueOn <= addDays(today(), 7)) due7 += invoice.outstandingPkr;
    if (invoice.dueOn >= today() && invoice.dueOn <= addDays(today(), 15)) due15 += invoice.outstandingPkr;
    if (invoice.dueOn >= today() && invoice.dueOn <= addDays(today(), 30)) due30 += invoice.outstandingPkr;
    if (invoice.dueOn <= today()) {
      invoicedDue += invoice.amountPkr;
      collectedDue += invoice.paidPkr;
    }
  }
  const books = booksPartyRows(db);
  const openingReceivables = books.reduce((sum, row) => sum + row.receivableOutstandingPkr, 0);
  const suppliers = db.prepare("SELECT * FROM local_suppliers ORDER BY name").all().map((row) => supplierBalance(db, row));
  const manufacturerNames = suppliers.map((row) => row.name.toLowerCase());
  const otherPayables = books
    .filter((row) => !manufacturerNames.some((name) => row.partyName.toLowerCase().includes(name) || name.includes(row.partyName.toLowerCase())))
    .reduce((sum, row) => sum + row.payableOutstandingPkr, 0);
  receivables += openingReceivables;
  current += openingReceivables;
  const localBalance = suppliers.reduce((sum, row) => sum + row.outstandingPkr, 0) + otherPayables;
  const monthly = suppliers.reduce((sum, row) => sum + (row.monthlyRepaymentPkr || 0), 0);
  const shipments = db.prepare("SELECT * FROM import_shipments ORDER BY due_on").all().map((row) => shipmentRow(db, row));
  let importLiability = 0;
  let inventory = 0;
  const risks = [];
  for (const shipment of shipments) {
    if (shipment.status !== "paid" && shipment.remainingLiabilityPkr != null) importLiability += shipment.remainingLiabilityPkr;
    if (shipment.landedCostPkr != null && shipment.salesPkr === 0) inventory += shipment.landedCostPkr;
    if (shipment.status !== "paid" && shipment.daysToSupplierDue <= 30) {
      risks.push({
        shipmentId: shipment.id,
        supplierName: shipment.supplierName,
        dueOn: shipment.dueOn,
        collectionGapPkr: shipment.collectionGapPkr,
        message: shipment.collectionGapPkr ? "Collections on this shipment do not yet cover the recorded landed cost." : "Supplier payment date is approaching. Confirm collections against this shipment.",
      });
    }
  }
  let advances = 0;
  try {
    advances = db.prepare("SELECT COALESCE(SUM(amount_pkr), 0) AS total FROM advance_transactions WHERE status = 'verified'").get().total;
  } catch {
    advances = 0;
  }
  return {
    asOf: today(),
    totalFarmerReceivablesPkr: receivables,
    openingVyaparReceivablesPkr: openingReceivables,
    currentReceivablesPkr: current,
    overdueReceivablesPkr: overdue,
    collectionsDue7Pkr: due7,
    collectionsDue15Pkr: due15,
    collectionsDue30Pkr: due30,
    localSupplierBalancePkr: localBalance,
    otherPartyPayablesPkr: otherPayables,
    monthlyManufacturerRepaymentPkr: monthly || null,
    importLiabilitiesPkr: importLiability,
    inventoryPkr: inventory,
    customerAdvancesPkr: advances,
    netWorkingCapitalExposurePkr: receivables + inventory - localBalance - importLiability,
    collectionRatio: invoicedDue > 0 ? Math.round((collectedDue / invoicedDue) * 1000) / 10 : null,
    cashFlowRisks: risks,
    creditUtilisation: db.prepare("SELECT * FROM credit_accounts").all().map((account) => {
      const mapped = accountRow(db, account, account.farmer_id);
      return { farmerId: account.farmer_id, status: mapped.status, creditLimitPkr: mapped.creditLimitPkr, outstandingPkr: mapped.outstandingPkr, availableCreditPkr: mapped.availableCreditPkr };
    }),
    supplierCreditIsLiability: true,
    advancesAreNotRevenue: true,
    illustrativeImportBuffer: "If product is delivered around day 30-45 from BL and collected 60 days later, collection may fall around day 90-105. That 15-30 day buffer is an illustration only. Live calculations use actual BL, delivery and due dates.",
  };
}

function settingsPayload(db) {
  return {
    defaultPoultryDays: Number(setting(db, "credit_default_poultry_days", "60")),
    defaultImportDays: Number(setting(db, "credit_default_import_days", "120")),
    localFacilityPkr: setting(db, "credit_local_facility_pkr"),
    localFacilityKind: setting(db, "credit_local_facility_kind", "original_facility"),
    monthlyRepaymentPkr: setting(db, "credit_monthly_repayment_pkr"),
    workingCapitalReservePkr: setting(db, "credit_working_capital_reserve_pkr"),
    safeExposureCeilingPkr: setting(db, "credit_safe_exposure_ceiling_pkr"),
    poultryStartBasis: setting(db, "credit_poultry_start_basis", "delivery_date"),
    importStartBasis: setting(db, "credit_import_start_basis", "bl_date"),
    importPrearrivalCharges: setting(db, "credit_import_prearrival_charges", "none"),
    facilityFiguresConfirmed: setting(db, "credit_local_facility_pkr") !== "",
  };
}

function csv(res, rows, filename) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
  const header = Object.keys(rows[0] || { empty: "" }).join(",");
  const body = rows.map((row) => Object.values(row).map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","));
  res.end([header, ...body].join("\n"));
  return true;
}

export async function handleCreditRequest({ req, res, db, pathname, url, json, readBody, currentSession, adminSession }) {
  if (req.method === "GET" && pathname === "/api/farm-club/me/credit") {
    const session = currentSession(db, req);
    if (!session?.farmer_id) return reply(json, res, 401, { error: "Please sign in to continue." });
    const account = accountRow(db, db.prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?").get(session.farmer_id) || null, session.farmer_id);
    return reply(json, res, 200, {
      account,
      invoices: db.prepare("SELECT * FROM credit_invoices WHERE farmer_id = ? ORDER BY due_on").all(session.farmer_id).map((row) => invoiceRow(db, row)),
      payments: db.prepare("SELECT id, invoice_id AS invoiceId, amount_pkr AS amountPkr, paid_on AS paidOn, reference FROM credit_payments WHERE farmer_id = ? ORDER BY paid_on DESC").all(session.farmer_id),
      events: db.prepare("SELECT id, invoice_id AS invoiceId, kind, status, details, requested_due_on AS requestedDueOn, created_at AS createdAt FROM credit_events WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id),
      notice: "Membership does not approve credit. A flock result does not cancel an invoice. Any extension requires written management approval.",
    });
  }

  if (req.method === "POST" && (pathname === "/api/farm-club/me/credit/flock-loss" || pathname === "/api/farm-club/me/credit/extension")) {
    const session = currentSession(db, req);
    if (!session?.farmer_id) return reply(json, res, 401, { error: "Please sign in to continue." });
    const body = await readBody(req);
    const details = String(body.details || "").trim();
    if (!details) return reply(json, res, 422, { error: "Describe the flock loss or requested extension." });
    const invoiceId = String(body.invoiceId || "").trim();
    if (invoiceId && !db.prepare("SELECT id FROM credit_invoices WHERE id = ? AND farmer_id = ?").get(invoiceId, session.farmer_id)) {
      return reply(json, res, 404, { error: "Invoice not found." });
    }
    const kind = pathname.endsWith("flock-loss") ? "flock_loss" : "extension_request";
    const eventId = id();
    db.prepare("INSERT INTO credit_events (id, farmer_id, invoice_id, kind, status, details, requested_due_on, created_at) VALUES (?, ?, ?, ?, 'submitted', ?, ?, ?)").run(eventId, session.farmer_id, invoiceId || null, kind, details.slice(0, 1000), dateValue(body.requestedDueOn) || null, now());
    audit(db, session.farmer_id, `${kind}_submitted`, "credit_event", eventId, details);
    return reply(json, res, 201, { event: { id: eventId, kind, status: "submitted" }, notice: "The invoice remains payable until management records a written decision." });
  }

  if (!pathname.startsWith("/api/farm-club/admin/credit")) return false;
  if (!adminSession) return reply(json, res, 401, { error: "Administrator sign-in required." });
  const role = roleOf(adminSession);

  if (req.method === "GET" && pathname === "/api/farm-club/admin/credit") {
    const accounts = db.prepare("SELECT f.id, f.membership_number, f.farm_name, f.full_name, f.farm_category, f.verification_status, a.category, a.status, a.credit_limit_pkr, a.payment_days, a.credit_start_basis, a.notes, a.approved_by, a.approved_at, a.updated_at FROM farmers f LEFT JOIN credit_accounts a ON a.farmer_id = f.id ORDER BY f.farm_name").all().map((row) => ({
      ...accountRow(db, row.status ? { ...row, farmer_id: row.id } : null, row.id),
      membershipNumber: row.membership_number,
      farmName: row.farm_name,
      fullName: row.full_name,
      farmCategory: row.farm_category,
      verificationStatus: row.verification_status,
    }));
    return reply(json, res, 200, {
      dashboard: dashboard(db),
      settings: settingsPayload(db),
      accounts,
      invoices: db.prepare("SELECT i.*, f.farm_name, f.membership_number FROM credit_invoices i JOIN farmers f ON f.id = i.farmer_id ORDER BY i.due_on").all().map((row) => ({ ...invoiceRow(db, row), farmName: row.farm_name, membershipNumber: row.membership_number })),
      payments: db.prepare("SELECT id, invoice_id AS invoiceId, farmer_id AS farmerId, amount_pkr AS amountPkr, paid_on AS paidOn, reference FROM credit_payments ORDER BY paid_on DESC").all(),
      events: db.prepare("SELECT e.*, f.farm_name FROM credit_events e JOIN farmers f ON f.id = e.farmer_id ORDER BY e.created_at DESC").all(),
      suppliers: db.prepare("SELECT * FROM local_suppliers ORDER BY name").all().map((row) => supplierBalance(db, row)),
      booksParties: booksPartyRows(db),
      shipments: db.prepare("SELECT * FROM import_shipments ORDER BY due_on").all().map((row) => shipmentRow(db, row)),
      pilotGuidance: [
        { category: "New verified farm", limit: "Rs 100,000-250,000", terms: "Short credit or cash initially" },
        { category: "Established farm", limit: "Rs 250,000-500,000", terms: "Up to agreed 60-day terms" },
        { category: "Preferred farm", limit: "Rs 500,000-1,000,000", terms: "Management approval" },
        { category: "Strategic farm", limit: "Above Rs 1,000,000", terms: "Credit committee approval" },
      ],
      role,
      canApproveCredit: canApprove(role),
    });
  }

  if (req.method === "PATCH" && pathname === "/api/farm-club/admin/credit/settings") {
    if (!canWriteMoney(role) && role !== "ceo") return reply(json, res, 403, { error: "This staff role cannot change credit settings." });
    const body = await readBody(req);
    if (body.defaultPoultryDays != null) setSetting(db, "credit_default_poultry_days", String(Math.max(0, money(body.defaultPoultryDays))));
    if (body.defaultImportDays != null) setSetting(db, "credit_default_import_days", String(Math.max(0, money(body.defaultImportDays))));
    for (const [field, key] of [["localFacilityPkr", "credit_local_facility_pkr"], ["monthlyRepaymentPkr", "credit_monthly_repayment_pkr"], ["workingCapitalReservePkr", "credit_working_capital_reserve_pkr"], ["safeExposureCeilingPkr", "credit_safe_exposure_ceiling_pkr"]]) {
      if (Object.prototype.hasOwnProperty.call(body, field)) setSetting(db, key, body[field] === "" || body[field] == null ? "" : String(money(body[field])));
    }
    audit(db, role, "credit_settings_updated", "settings", "credit", JSON.stringify(body));
    return reply(json, res, 200, { settings: settingsPayload(db) });
  }

  const accountMatch = pathname.match(/^\/api\/farm-club\/admin\/credit\/accounts\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && accountMatch) {
    if (!canApprove(role)) return reply(json, res, 403, { error: "Farm relationship officers cannot approve credit limits or change financial records." });
    const farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(accountMatch[1]);
    if (!farmer) return reply(json, res, 404, { error: "Farm not found." });
    const body = await readBody(req);
    const existing = db.prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?").get(farmer.id);
    const status = ["not_approved", "pending", "approved", "suspended", "withdrawn"].includes(body.status) ? body.status : (existing?.status || "pending");
    const category = ["registered_member", "verified_credit", "preferred_partner", "strategic"].includes(body.category) ? body.category : (existing?.category || "registered_member");
    const limit = Object.prototype.hasOwnProperty.call(body, "creditLimitPkr") ? Math.max(0, money(body.creditLimitPkr)) : (existing?.credit_limit_pkr || 0);
    if (status === "approved" && farmer.verification_status !== "verified") return reply(json, res, 422, { error: "Credit can be approved only after the farm is verified." });
    if (status === "approved" && limit <= 0) return reply(json, res, 422, { error: "Enter an approved credit limit before activating credit." });
    if (limit > 1000000 && !["super_administrator", "ceo"].includes(role)) return reply(json, res, 403, { error: "Limits above Rs 1,000,000 require CEO or super administrator approval." });
    const days = Object.prototype.hasOwnProperty.call(body, "paymentDays") ? money(body.paymentDays) : (existing?.payment_days ?? Number(setting(db, "credit_default_poultry_days", "60")));
    const basis = farmer.farm_category === "poultry" ? "delivery_date" : (["delivery_date", "invoice_date"].includes(body.creditStartBasis) ? body.creditStartBasis : (existing?.credit_start_basis || "delivery_date"));
    db.prepare(`INSERT INTO credit_accounts (farmer_id, category, status, credit_limit_pkr, payment_days, credit_start_basis, notes, approved_by, approved_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(farmer_id) DO UPDATE SET category = excluded.category, status = excluded.status, credit_limit_pkr = excluded.credit_limit_pkr, payment_days = excluded.payment_days, credit_start_basis = excluded.credit_start_basis, notes = excluded.notes, approved_by = excluded.approved_by, approved_at = excluded.approved_at, updated_at = excluded.updated_at`)
      .run(farmer.id, category, status, limit, days, basis, String(body.notes ?? existing?.notes ?? "").slice(0, 500), status === "approved" ? role : existing?.approved_by || null, status === "approved" ? now() : existing?.approved_at || null, now());
    audit(db, role, "credit_account_updated", "credit_account", farmer.id, `${status} ${limit}`);
    return reply(json, res, 200, { account: accountRow(db, db.prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?").get(farmer.id), farmer.id) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/credit/invoices") {
    if (!canWriteMoney(role)) return reply(json, res, 403, { error: "This staff role cannot issue credit invoices." });
    const body = await readBody(req);
    const account = db.prepare("SELECT * FROM credit_accounts WHERE farmer_id = ?").get(body.farmerId);
    if (!account || account.status !== "approved") return reply(json, res, 422, { error: "Issue credit only against an approved credit account." });
    const block = creditBookingBlock(db, body.farmerId);
    if (block && !body.authorisedOverride) return reply(json, res, 409, { error: block });
    const amount = money(body.amountPkr);
    if (amount <= 0) return reply(json, res, 422, { error: "Enter an invoice amount." });
    const mapped = accountRow(db, account, body.farmerId);
    if (amount > mapped.availableCreditPkr && !body.authorisedOverride) return reply(json, res, 409, { error: "This invoice would exceed the approved credit limit." });
    const farmer = db.prepare("SELECT farm_category FROM farmers WHERE id = ?").get(body.farmerId);
    const basis = farmer?.farm_category === "poultry" ? "delivery_date" : (["delivery_date", "invoice_date"].includes(body.startBasis) ? body.startBasis : (account.credit_start_basis || "delivery_date"));
    const issuedOn = dateValue(body.issuedOn) || today();
    const deliveredOn = dateValue(body.deliveredOn);
    const startDate = basis === "delivery_date" ? deliveredOn : issuedOn;
    if (!startDate) return reply(json, res, 422, { error: farmer?.farm_category === "poultry" ? "Poultry credit of 60 days starts on the product delivery date." : "A credit term needs an explicit delivery or invoice date." });
    const days = account.payment_days ?? Number(setting(db, "credit_default_poultry_days", "60"));
    const dueOn = dateValue(body.dueOn) || addDays(startDate, days);
    const invoiceId = id();
    const number = `INV-${new Date().getUTCFullYear()}-${invoiceId.slice(0, 6).toUpperCase()}`;
    db.prepare("INSERT INTO credit_invoices (id, invoice_number, farmer_id, shipment_id, product_name, amount_pkr, cost_pkr, issued_on, delivered_on, due_on, start_basis, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)").run(invoiceId, number, body.farmerId, String(body.shipmentId || "").trim() || null, String(body.productName || "Farm Club supply").slice(0, 160), amount, body.costPkr === "" || body.costPkr == null ? null : money(body.costPkr), issuedOn, deliveredOn || null, dueOn, basis, String(body.notes || "").slice(0, 400), now());
    audit(db, role, "credit_invoice_issued", "credit_invoice", invoiceId, number);
    return reply(json, res, 201, { invoice: invoiceRow(db, db.prepare("SELECT * FROM credit_invoices WHERE id = ?").get(invoiceId)) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/credit/payments") {
    if (!canWriteMoney(role)) return reply(json, res, 403, { error: "This staff role cannot record collections." });
    const body = await readBody(req);
    const invoice = db.prepare("SELECT * FROM credit_invoices WHERE id = ?").get(body.invoiceId);
    if (!invoice) return reply(json, res, 404, { error: "Invoice not found." });
    const amount = money(body.amountPkr);
    if (amount <= 0) return reply(json, res, 422, { error: "Enter a collection amount." });
    const paymentId = id();
    db.prepare("INSERT INTO credit_payments (id, invoice_id, farmer_id, amount_pkr, paid_on, reference, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(paymentId, invoice.id, invoice.farmer_id, amount, dateValue(body.paidOn) || today(), String(body.reference || "").slice(0, 80), role, now());
    audit(db, role, "credit_payment_recorded", "credit_payment", paymentId, String(amount));
    return reply(json, res, 201, { invoice: invoiceRow(db, db.prepare("SELECT * FROM credit_invoices WHERE id = ?").get(invoice.id)) });
  }

  const eventMatch = pathname.match(/^\/api\/farm-club\/admin\/credit\/events\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && eventMatch) {
    if (!canApprove(role)) return reply(json, res, 403, { error: "Only authorised management can approve an extension or restructuring." });
    const event = db.prepare("SELECT * FROM credit_events WHERE id = ?").get(eventMatch[1]);
    if (!event) return reply(json, res, 404, { error: "Credit event not found." });
    const body = await readBody(req);
    const status = ["submitted", "verified", "approved", "declined"].includes(body.status) ? body.status : event.status;
    db.prepare("UPDATE credit_events SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?").run(status, role, now(), event.id);
    if (status === "approved" && event.invoice_id && body.newDueOn) {
      const newDue = dateValue(body.newDueOn);
      if (!newDue) return reply(json, res, 422, { error: "Enter the approved repayment date." });
      db.prepare("UPDATE credit_invoices SET due_on = ?, status = 'restructured' WHERE id = ?").run(newDue, event.invoice_id);
    }
    audit(db, role, "credit_event_decided", "credit_event", event.id, status);
    return reply(json, res, 200, { success: true, notice: "A flock loss does not cancel the invoice unless management records a written restructuring." });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/credit/books-parties") {
    if (!canWriteMoney(role)) return reply(json, res, 403, { error: "This staff role cannot change opening party books." });
    const body = await readBody(req);
    const partyName = String(body.partyName || "").trim();
    const asOf = dateValue(body.asOf) || today();
    if (!partyName) return reply(json, res, 422, { error: "Enter the party name from the books." });
    const receivable = money(body.receivablePkr);
    const payable = money(body.payablePkr);
    if (receivable < 0 || payable < 0) return reply(json, res, 422, { error: "Opening balances cannot be negative." });
    if (receivable === 0 && payable === 0) return reply(json, res, 422, { error: "Enter a receivable or payable opening balance." });
    const existing = db.prepare("SELECT id FROM books_party_balances WHERE party_name = ? AND as_of = ?").get(partyName, asOf);
    if (existing) return reply(json, res, 409, { error: "This party opening balance is already recorded for that date." });
    const partyId = id();
    db.prepare("INSERT INTO books_party_balances (id, as_of, party_name, phone, receivable_pkr, payable_pkr, source, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(partyId, asOf, partyName.slice(0, 160), String(body.phone || "").slice(0, 40), receivable, payable, String(body.source || "Vyapar party report").slice(0, 120), String(body.notes || "").slice(0, 400), now());
    audit(db, role, "books_party_opened", "books_party", partyId, partyName);
    return reply(json, res, 201, { party: booksPartyRows(db).find((row) => row.id === partyId) });
  }

  const booksEntryMatch = pathname.match(/^\/api\/farm-club\/admin\/credit\/books-parties\/([a-z0-9]+)\/entries$/);
  if (req.method === "POST" && booksEntryMatch) {
    if (!canWriteMoney(role)) return reply(json, res, 403, { error: "This staff role cannot record books collections or payments." });
    const party = db.prepare("SELECT * FROM books_party_balances WHERE id = ?").get(booksEntryMatch[1]);
    if (!party) return reply(json, res, 404, { error: "Opening party balance not found." });
    const body = await readBody(req);
    const kind = ["payment", "collection", "transfer"].includes(body.kind) ? body.kind : "";
    if (!kind) return reply(json, res, 422, { error: "Select collection, payment or transfer." });
    const amount = money(body.amountPkr);
    if (amount <= 0) return reply(json, res, 422, { error: "Enter an amount." });
    const mapped = booksPartyRows(db).find((row) => row.id === party.id);
    if ((kind === "collection" || kind === "transfer") && amount > mapped.receivableOutstandingPkr) return reply(json, res, 422, { error: "This amount is larger than the remaining receivable." });
    if (kind === "payment" && amount > mapped.payableOutstandingPkr) return reply(json, res, 422, { error: "This payment is larger than the remaining payable." });
    db.prepare("INSERT INTO books_party_entries (id, party_id, kind, amount_pkr, entry_on, reference, notes, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(id(), party.id, kind, amount, dateValue(body.entryOn) || today(), String(body.reference || "").slice(0, 80), String(body.notes || "").slice(0, 400), role, now());
    audit(db, role, `books_party_${kind}`, "books_party", party.id, String(amount));
    return reply(json, res, 201, { party: booksPartyRows(db).find((row) => row.id === party.id) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/credit/suppliers") {
    if (!canWriteMoney(role)) return reply(json, res, 403, { error: "This staff role cannot change supplier ledgers." });
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    if (!name) return reply(json, res, 422, { error: "Enter the manufacturer name." });
    const supplierId = id();
    db.prepare("INSERT INTO local_suppliers (id, name, opening_balance_pkr, monthly_repayment_pkr, next_payment_on, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(supplierId, name.slice(0, 120), money(body.openingBalancePkr), body.monthlyRepaymentPkr === "" || body.monthlyRepaymentPkr == null ? null : money(body.monthlyRepaymentPkr), dateValue(body.nextPaymentOn) || null, String(body.notes || "").slice(0, 400), now());
    audit(db, role, "local_supplier_created", "local_supplier", supplierId, name);
    return reply(json, res, 201, { supplier: supplierBalance(db, db.prepare("SELECT * FROM local_suppliers WHERE id = ?").get(supplierId)) });
  }

  const supplierEntryMatch = pathname.match(/^\/api\/farm-club\/admin\/credit\/suppliers\/([a-z0-9]+)\/entries$/);
  if (req.method === "POST" && supplierEntryMatch) {
    if (!canWriteMoney(role)) return reply(json, res, 403, { error: "This staff role cannot change supplier ledgers." });
    const supplier = db.prepare("SELECT * FROM local_suppliers WHERE id = ?").get(supplierEntryMatch[1]);
    if (!supplier) return reply(json, res, 404, { error: "Supplier not found." });
    const body = await readBody(req);
    if (!["supply", "payment", "adjustment"].includes(body.kind)) return reply(json, res, 422, { error: "Select supply, payment or adjustment." });
    const amount = money(body.amountPkr);
    if (amount <= 0) return reply(json, res, 422, { error: "Enter an amount." });
    db.prepare("INSERT INTO local_supplier_entries (id, supplier_id, kind, amount_pkr, entry_on, invoice_ref, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(id(), supplier.id, body.kind, amount, dateValue(body.entryOn) || today(), String(body.invoiceRef || "").slice(0, 80), String(body.notes || "").slice(0, 400), now());
    audit(db, role, "local_supplier_entry", "local_supplier", supplier.id, body.kind);
    return reply(json, res, 201, { supplier: supplierBalance(db, supplier) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/credit/shipments") {
    if (!canManageShipments(role)) return reply(json, res, 403, { error: "This staff role cannot record import shipments." });
    const body = await readBody(req);
    const supplier = String(body.supplierName || "").trim();
    const product = String(body.productDetails || "").trim();
    const blDate = dateValue(body.blDate);
    if (!supplier || !product || !blDate) return reply(json, res, 422, { error: "Enter the overseas supplier, product details and Bill of Lading date." });
    const importBlock = overdueImportBlock(db);
    if (importBlock && !body.authorisedOverride) return reply(json, res, 409, { error: importBlock });
    const days = body.creditDays === "" || body.creditDays == null ? Number(setting(db, "credit_default_import_days", "120")) : money(body.creditDays);
    const shipmentId = id();
    db.prepare("INSERT INTO import_shipments (id, supplier_name, purchase_order, invoice_number, product_details, currency, invoice_value, bl_date, credit_days, due_on, expected_arrival, actual_arrival, clearance_status, landed_cost_pkr, stock_received, paid_value, paid_pkr, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(shipmentId, supplier.slice(0, 120), String(body.purchaseOrder || "").slice(0, 80), String(body.invoiceNumber || "").slice(0, 80), product.slice(0, 400), String(body.currency || "USD").slice(0, 8), Number(body.invoiceValue || 0), blDate, days, addDays(blDate, days), dateValue(body.expectedArrival) || null, dateValue(body.actualArrival) || null, String(body.clearanceStatus || "pending").slice(0, 40), body.landedCostPkr === "" || body.landedCostPkr == null ? null : money(body.landedCostPkr), body.stockReceived === "" || body.stockReceived == null ? null : money(body.stockReceived), body.paidValue === "" || body.paidValue == null ? 0 : Number(body.paidValue), body.paidPkr === "" || body.paidPkr == null ? 0 : money(body.paidPkr), "open", now());
    audit(db, role, "import_shipment_created", "import_shipment", shipmentId, blDate);
    return reply(json, res, 201, { shipment: shipmentRow(db, db.prepare("SELECT * FROM import_shipments WHERE id = ?").get(shipmentId)) });
  }

  const shipmentMatch = pathname.match(/^\/api\/farm-club\/admin\/credit\/shipments\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && shipmentMatch) {
    if (!canManageShipments(role)) return reply(json, res, 403, { error: "This staff role cannot update import shipments." });
    const shipment = db.prepare("SELECT * FROM import_shipments WHERE id = ?").get(shipmentMatch[1]);
    if (!shipment) return reply(json, res, 404, { error: "Shipment not found." });
    const body = await readBody(req);
    const blDate = Object.prototype.hasOwnProperty.call(body, "blDate") ? dateValue(body.blDate) : shipment.bl_date;
    const days = Object.prototype.hasOwnProperty.call(body, "creditDays") ? money(body.creditDays) : shipment.credit_days;
    if (!blDate) return reply(json, res, 422, { error: "Bill of Lading date is required." });
    db.prepare("UPDATE import_shipments SET supplier_name = ?, purchase_order = ?, invoice_number = ?, product_details = ?, currency = ?, invoice_value = ?, bl_date = ?, credit_days = ?, due_on = ?, expected_arrival = ?, actual_arrival = ?, clearance_status = ?, landed_cost_pkr = ?, stock_received = ?, paid_value = ?, paid_pkr = ?, status = ? WHERE id = ?").run(
      String(body.supplierName ?? shipment.supplier_name).slice(0, 120),
      body.purchaseOrder ?? shipment.purchase_order,
      body.invoiceNumber ?? shipment.invoice_number,
      String(body.productDetails ?? shipment.product_details).slice(0, 400),
      body.currency ?? shipment.currency,
      Object.prototype.hasOwnProperty.call(body, "invoiceValue") ? Number(body.invoiceValue) : shipment.invoice_value,
      blDate,
      days,
      addDays(blDate, days),
      Object.prototype.hasOwnProperty.call(body, "expectedArrival") ? dateValue(body.expectedArrival) || null : shipment.expected_arrival,
      Object.prototype.hasOwnProperty.call(body, "actualArrival") ? dateValue(body.actualArrival) || null : shipment.actual_arrival,
      body.clearanceStatus ?? shipment.clearance_status,
      Object.prototype.hasOwnProperty.call(body, "landedCostPkr") ? (body.landedCostPkr === "" || body.landedCostPkr == null ? null : money(body.landedCostPkr)) : shipment.landed_cost_pkr,
      Object.prototype.hasOwnProperty.call(body, "stockReceived") ? (body.stockReceived === "" || body.stockReceived == null ? null : money(body.stockReceived)) : shipment.stock_received,
      Object.prototype.hasOwnProperty.call(body, "paidValue") ? Number(body.paidValue || 0) : shipment.paid_value,
      Object.prototype.hasOwnProperty.call(body, "paidPkr") ? money(body.paidPkr) : shipment.paid_pkr,
      ["open", "arrived", "cleared", "paid"].includes(body.status) ? body.status : shipment.status,
      shipment.id,
    );
    audit(db, role, "import_shipment_updated", "import_shipment", shipment.id, blDate);
    return reply(json, res, 200, { shipment: shipmentRow(db, db.prepare("SELECT * FROM import_shipments WHERE id = ?").get(shipment.id)) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/credit/export") {
    const type = url.searchParams.get("type") || "receivables";
    if (type === "suppliers") {
      const rows = db.prepare("SELECT * FROM local_suppliers ORDER BY name").all().map((supplier) => {
        const mapped = supplierBalance(db, supplier);
        return { supplier: mapped.name, opening_balance_pkr: mapped.openingBalancePkr, outstanding_pkr: mapped.outstandingPkr, monthly_repayment_pkr: mapped.monthlyRepaymentPkr, next_payment_on: mapped.nextPaymentOn };
      });
      return csv(res, rows.length ? rows : [{ supplier: "", opening_balance_pkr: "", outstanding_pkr: "", monthly_repayment_pkr: "", next_payment_on: "" }], "farm-club-supplier-credit.csv");
    }
    if (type === "shipments") {
      const rows = db.prepare("SELECT * FROM import_shipments ORDER BY due_on").all().map((shipment) => {
        const mapped = shipmentRow(db, shipment);
        return { supplier: mapped.supplierName, bl_date: mapped.blDate, due_on: mapped.dueOn, landed_cost_pkr: mapped.landedCostPkr, sales_pkr: mapped.salesPkr, collected_pkr: mapped.collectedPkr, collection_gap_pkr: mapped.collectionGapPkr };
      });
      return csv(res, rows.length ? rows : [{ supplier: "", bl_date: "", due_on: "", landed_cost_pkr: "", sales_pkr: "", collected_pkr: "", collection_gap_pkr: "" }], "farm-club-import-shipments.csv");
    }
    const rows = db.prepare("SELECT i.*, f.farm_name, f.membership_number FROM credit_invoices i JOIN farmers f ON f.id = i.farmer_id ORDER BY i.due_on").all()
      .map((invoice) => {
        const mapped = invoiceRow(db, invoice);
        return { membership_number: invoice.membership_number, farm_name: invoice.farm_name, invoice_number: mapped.invoiceNumber, amount_pkr: mapped.amountPkr, paid_pkr: mapped.paidPkr, outstanding_pkr: mapped.outstandingPkr, due_on: mapped.dueOn, status: mapped.status };
      })
      .filter((row) => type !== "overdue" || row.status === "overdue");
    return csv(res, rows.length ? rows : [{ membership_number: "", farm_name: "", invoice_number: "", amount_pkr: "", paid_pkr: "", outstanding_pkr: "", due_on: "", status: "" }], type === "overdue" ? "farm-club-overdue-receivables.csv" : "farm-club-receivables.csv");
  }

  return reply(json, res, 404, { error: "Farm Club credit endpoint not found." });
}
