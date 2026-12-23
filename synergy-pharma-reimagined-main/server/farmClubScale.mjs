import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { notifyFarmer } from "./farmClubRetention.mjs";

const STAFF_ROLES = ["super_administrator", "ceo", "finance", "sales", "procurement", "regulatory", "technical_support", "customer_support", "credit_controller", "farm_relationship"];
const TICKET_KINDS = ["technical", "commercial", "order", "account"];
const EVENT_TYPES = ["page_view", "whatsapp_click"];

const TERRITORIES = [
  ["central_punjab", "Central Punjab"],
  ["south_punjab", "South Punjab"],
  ["north_punjab", "North Punjab"],
  ["sindh", "Sindh"],
  ["kpk", "Khyber Pakhtunkhwa"],
  ["balochistan", "Balochistan"],
  ["islamabad", "Islamabad Capital Territory"],
  ["gilgit_baltistan", "Gilgit-Baltistan"],
  ["ajk", "Azad Jammu & Kashmir"],
];

const DISTRICT_MAP = [
  ...["Faisalabad", "Lahore", "Sheikhupura", "Okara", "Kasur", "Jhang", "Sahiwal", "Gujranwala", "Sialkot", "Gujrat"].map((d) => ["Punjab", d, "central_punjab"]),
  ...["Multan", "Bahawalpur", "Rahim Yar Khan", "Khanewal", "Muzaffargarh", "Dera Ghazi Khan"].map((d) => ["Punjab", d, "south_punjab"]),
  ...["Rawalpindi", "Sargodha", "Mianwali", "Attock"].map((d) => ["Punjab", d, "north_punjab"]),
  ...["Karachi", "Hyderabad", "Sukkur", "Larkana", "Mirpurkhas", "Nawabshah", "Thatta", "Badin"].map((d) => ["Sindh", d, "sindh"]),
  ...["Peshawar", "Mardan", "Abbottabad", "Swat", "Mansehra", "Kohat", "Dera Ismail Khan", "Charsadda"].map((d) => ["Khyber Pakhtunkhwa", d, "kpk"]),
  ...["Quetta", "Gwadar", "Khuzdar", "Turbat", "Sibi", "Loralai", "Chaman"].map((d) => ["Balochistan", d, "balochistan"]),
  ["Islamabad Capital Territory", "Islamabad", "islamabad"],
  ...["Gilgit", "Skardu", "Hunza", "Ghizer"].map((d) => ["Gilgit-Baltistan", d, "gilgit_baltistan"]),
  ...["Muzaffarabad", "Mirpur", "Kotli", "Rawalakot"].map((d) => ["Azad Jammu & Kashmir", d, "ajk"]),
];

function id() {
  return randomBytes(8).toString("hex");
}

function now() {
  return new Date().toISOString();
}

function money(value) {
  const amount = Math.round(Number(value));
  return Number.isFinite(amount) ? amount : 0;
}

function reply(json, res, status, body) {
  json(res, status, body);
  return true;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  return prev.length === next.length && timingSafeEqual(prev, next);
}

function audit(db, actor, action, entity, entityId, details) {
  try {
    db.prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      id(), actor, action, entity, entityId || null, details || null, now(),
    );
  } catch {
    // Audit table is created by the commercial schema.
  }
}

function setting(db, key, fallback = "") {
  return db.prepare("SELECT value FROM settings WHERE key = ?").get(key)?.value ?? fallback;
}

function setSetting(db, key, value) {
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, String(value ?? ""));
}

export function canAccessAdminPath(role, pathname, method = "GET") {
  const path = String(pathname || "").replace(/^\/api\/farm-club/, "") || pathname;
  if (path === "/admin/me" || path === "/admin/login") return true;
  if (role === "super_administrator") return true;
  const starts = (...prefixes) => prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(prefix));
  if (role === "ceo") return starts("/admin/reports", "/admin/analytics", "/admin/targets", "/admin/farmers", "/admin/export", "/admin/plans", "/admin/regions", "/admin/marketing-spend", "/admin/deletions", "/admin/credit");
  if (role === "finance") return starts("/admin/reports", "/admin/advances", "/admin/renewals", "/admin/loyalty", "/admin/bookings", "/admin/expenses", "/admin/farmers", "/admin/settings", "/admin/marketing-spend", "/admin/credit");
  if (role === "sales") return starts("/admin/farmers", "/admin/export", "/admin/regions", "/admin/officers", "/admin/ambassadors", "/admin/referrals", "/admin/directory", "/admin/analytics", "/admin/campaigns") || (method === "GET" && starts("/admin/credit"));
  if (role === "procurement") return starts("/admin/products", "/admin/campaigns", "/admin/collective", "/admin/bookings", "/admin/costs", "/admin/uploads") || starts("/admin/credit/shipments") || (method === "GET" && path === "/admin/credit");
  if (role === "credit_controller") return starts("/admin/credit", "/admin/farmers", "/admin/bookings");
  if (role === "farm_relationship") return starts("/admin/farmers") || (method === "GET" && starts("/admin/credit"));
  if (role === "regulatory") return starts("/admin/products", "/admin/campaigns", "/admin/knowledge") && (method === "GET" || method === "PATCH" || method === "POST");
  if (role === "technical_support") return starts("/admin/tickets", "/admin/farmers", "/admin/notifications", "/admin/knowledge");
  if (role === "customer_support") return starts("/admin/tickets", "/admin/farmers", "/admin/notifications", "/admin/deletions");
  return false;
}

export function ensureScaleSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS territories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      active INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS territory_districts (
      territory_id TEXT NOT NULL,
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      PRIMARY KEY (province, district)
    );
    CREATE TABLE IF NOT EXISTS sales_officers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      mobile TEXT,
      territory_id TEXT NOT NULL,
      active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS farm_ambassadors (
      id TEXT PRIMARY KEY,
      farmer_id TEXT UNIQUE NOT NULL,
      code TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS referral_records (
      id TEXT PRIMARY KEY,
      ambassador_id TEXT NOT NULL,
      referred_farmer_id TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      verified_at TEXT
    );
    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      path TEXT,
      utm_source TEXT,
      utm_medium TEXT,
      utm_campaign TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS growth_targets (
      year INTEGER PRIMARY KEY,
      registered_farms INTEGER NOT NULL,
      paid_members INTEGER NOT NULL,
      active_purchasing_farms INTEGER NOT NULL,
      annual_product_sales_pkr INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS operating_expenses (
      id TEXT PRIMARY KEY,
      period TEXT NOT NULL,
      amount_pkr INTEGER NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS product_costs (
      product_id TEXT PRIMARY KEY,
      unit_cost_pkr INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS staff_users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  try { db.exec("ALTER TABLE farmers ADD COLUMN territory_id TEXT"); } catch { /* exists */ }
  try { db.exec("ALTER TABLE farmers ADD COLUMN sales_officer_id TEXT"); } catch { /* exists */ }
  try { db.exec("ALTER TABLE sessions ADD COLUMN staff_role TEXT"); } catch { /* exists */ }
  try { db.exec("ALTER TABLE import_campaigns ADD COLUMN territory_id TEXT"); } catch { /* exists */ }
  try { db.exec("ALTER TABLE collective_campaigns ADD COLUMN territory_id TEXT"); } catch { /* exists */ }

  const territoryCount = db.prepare("SELECT COUNT(*) AS c FROM territories").get().c;
  if (!territoryCount) {
    const insertTerritory = db.prepare("INSERT INTO territories (id, name, active) VALUES (?, ?, 1)");
    for (const [tid, name] of TERRITORIES) insertTerritory.run(tid, name);
    const insertDistrict = db.prepare("INSERT OR IGNORE INTO territory_districts (territory_id, province, district) VALUES (?, ?, ?)");
    for (const [province, district, territoryId] of DISTRICT_MAP) insertDistrict.run(territoryId, province, district);
  }
  const targetCount = db.prepare("SELECT COUNT(*) AS c FROM growth_targets").get().c;
  if (!targetCount) {
    const insert = db.prepare("INSERT INTO growth_targets (year, registered_farms, paid_members, active_purchasing_farms, annual_product_sales_pkr) VALUES (?, ?, ?, ?, ?)");
    insert.run(2027, 500, 150, 250, 300000000);
    insert.run(2028, 1500, 600, 800, 1200000000);
    insert.run(2029, 3500, 1500, 1800, 3240000000);
  }
  if (!setting(db, "payment_provider")) setSetting(db, "payment_provider", "manual_bank_transfer");
  if (!setting(db, "messaging_provider")) setSetting(db, "messaging_provider", "whatsapp_click_to_chat");
  const unassigned = db.prepare("SELECT id, province, district FROM farmers WHERE territory_id IS NULL OR territory_id = ''").all();
  for (const farmer of unassigned) assignFarmerTerritory(db, farmer.id, farmer.province, farmer.district);
}

export function assignFarmerTerritory(db, farmerId, province, district) {
  const mapped = db.prepare("SELECT territory_id FROM territory_districts WHERE province = ? AND district = ?").get(province, district);
  if (mapped?.territory_id) {
    db.prepare("UPDATE farmers SET territory_id = ? WHERE id = ?").run(mapped.territory_id, farmerId);
  }
  return mapped?.territory_id || null;
}

export function recordAnalyticsEvent(db, eventType, payload = {}) {
  if (!EVENT_TYPES.includes(eventType) && eventType !== "registration" && eventType !== "booking_submitted" && eventType !== "booking_confirmed") return;
  db.prepare("INSERT INTO analytics_events (id, event_type, path, utm_source, utm_medium, utm_campaign, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    id(),
    eventType,
    String(payload.path || "").slice(0, 200) || null,
    String(payload.utmSource || "").slice(0, 80) || null,
    String(payload.utmMedium || "").slice(0, 80) || null,
    String(payload.utmCampaign || "").slice(0, 80) || null,
    now(),
  );
}

export function applyReferral(db, farmer, referralCode) {
  const code = String(referralCode || "").trim().toUpperCase();
  if (!code) return null;
  const ambassador = db.prepare("SELECT * FROM farm_ambassadors WHERE code = ? AND status = 'active'").get(code);
  if (!ambassador) return null;
  if (ambassador.farmer_id === farmer.id) return null;
  const ambassadorFarmer = db.prepare("SELECT mobile FROM farmers WHERE id = ?").get(ambassador.farmer_id);
  if (ambassadorFarmer?.mobile && ambassadorFarmer.mobile === farmer.mobile) return null;
  const existing = db.prepare("SELECT id FROM referral_records WHERE referred_farmer_id = ?").get(farmer.id);
  if (existing) return existing.id;
  const referralId = id();
  db.prepare("INSERT INTO referral_records (id, ambassador_id, referred_farmer_id, status, created_at, verified_at) VALUES (?, ?, ?, 'pending', ?, NULL)").run(
    referralId, ambassador.id, farmer.id, now(),
  );
  return referralId;
}

export function authenticateStaff(db, username, password) {
  const staff = db.prepare("SELECT * FROM staff_users WHERE username = ? AND active = 1").get(String(username || "").trim());
  if (!staff || !verifyPassword(String(password || ""), staff.password_hash)) return null;
  return staff;
}

function requireFarmer(db, currentSession, req, json, res) {
  const session = currentSession(db, req);
  if (!session?.farmer_id) {
    reply(json, res, 401, { error: "Please sign in." });
    return null;
  }
  return session;
}

function periodBounds(period) {
  const current = new Date();
  const year = current.getUTCFullYear();
  const month = current.getUTCMonth();
  if (period === "year") return { from: new Date(Date.UTC(year, 0, 1)).toISOString(), to: new Date(Date.UTC(year + 1, 0, 1)).toISOString() };
  if (period === "quarter") {
    const startMonth = Math.floor(month / 3) * 3;
    return { from: new Date(Date.UTC(year, startMonth, 1)).toISOString(), to: new Date(Date.UTC(year, startMonth + 3, 1)).toISOString() };
  }
  return { from: new Date(Date.UTC(year, month, 1)).toISOString(), to: new Date(Date.UTC(year, month + 1, 1)).toISOString() };
}

function inPeriod(iso, from, to) {
  return Boolean(iso) && iso >= from && iso < to;
}

function reportPayload(db, period) {
  const { from, to } = periodBounds(period);
  const farmers = db.prepare("SELECT * FROM farmers").all();
  const bookings = db.prepare("SELECT * FROM pre_bookings").all();
  const advances = db.prepare("SELECT * FROM customer_advances").all();
  const advanceTx = db.prepare("SELECT * FROM advance_transactions").all();
  const plans = Object.fromEntries(db.prepare("SELECT * FROM plans").all().map((plan) => [plan.id, plan]));
  const loyalty = db.prepare("SELECT * FROM loyalty_accounts").all();
  const costs = Object.fromEntries(db.prepare("SELECT * FROM product_costs").all().map((row) => [row.product_id, row.unit_cost_pkr]));
  const expenses = db.prepare("SELECT * FROM operating_expenses").all().filter((row) => {
    const stamp = `${row.period}-01T00:00:00.000Z`;
    return stamp >= from.slice(0, 7) + "-01T00:00:00.000Z" && stamp < to;
  });
  const confirmed = bookings.filter((row) => row.booking_status === "confirmed");
  const periodConfirmed = confirmed.filter((row) => inPeriod(row.created_at, from, to));
  const periodBookings = bookings.filter((row) => inPeriod(row.created_at, from, to));
  const paidMembers = farmers.filter((farmer) => farmer.membership_plan_id !== "basic" && farmer.membership_status === "active");
  const membershipRevenue = paidMembers.reduce((sum, farmer) => sum + money(plans[farmer.membership_plan_id]?.price_pkr), 0);
  const salesRevenue = periodConfirmed.reduce((sum, row) => sum + money(row.order_value_pkr), 0);
  const cashReceived = periodBookings.filter((row) => row.payment_status === "verified").reduce((sum, row) => sum + money(row.deposit_pkr), 0)
    + advanceTx.filter((row) => row.kind === "advance_received" && row.status === "verified" && inPeriod(row.created_at, from, to)).reduce((sum, row) => sum + money(row.amount_pkr), 0);
  const advanceLiabilities = advances.reduce((sum, row) => sum + money(row.balance_pkr), 0);
  const promoLiabilities = advances.reduce((sum, row) => sum + money(row.promo_credit_pkr), 0) + loyalty.reduce((sum, row) => sum + money(row.balance_pkr), 0);
  const refundLiabilities = bookings.filter((row) => row.booking_status === "cancelled" && row.payment_status === "verified").reduce((sum, row) => sum + money(row.deposit_pkr), 0);
  const confirmedByFarmer = {};
  for (const row of confirmed) confirmedByFarmer[row.farmer_id] = (confirmedByFarmer[row.farmer_id] || 0) + 1;
  const purchasingFarms = Object.keys(confirmedByFarmer).length;
  const repeatFarms = Object.values(confirmedByFarmer).filter((count) => count > 1).length;
  let cogs = 0;
  let costed = 0;
  for (const row of periodConfirmed) {
    const campaign = db.prepare("SELECT product_id FROM import_campaigns WHERE id = ?").get(row.campaign_id);
    if (campaign && costs[campaign.product_id] != null) {
      cogs += money(costs[campaign.product_id]) * money(row.quantity);
      costed += 1;
    }
  }
  const grossProfit = periodConfirmed.length && costed === periodConfirmed.length ? salesRevenue - cogs : null;
  const opex = expenses.reduce((sum, row) => sum + money(row.amount_pkr), 0);
  let marketingSpend = 0;
  try {
    marketingSpend = db.prepare("SELECT * FROM marketing_spend").all()
      .filter((row) => `${row.period}-01T00:00:00.000Z` >= `${from.slice(0, 7)}-01T00:00:00.000Z` && `${row.period}-01T00:00:00.000Z` < to)
      .reduce((sum, row) => sum + money(row.amount_pkr), 0);
  } catch {
    marketingSpend = 0;
  }
  const newFarms = farmers.filter((farmer) => inPeriod(farmer.created_at, from, to)).length;
  const cac = marketingSpend > 0 && newFarms > 0 ? Math.round(marketingSpend / newFarms) : null;
  const territories = db.prepare("SELECT * FROM territories WHERE active = 1").all().map((territory) => {
    const regionalFarmers = farmers.filter((farmer) => farmer.territory_id === territory.id);
    const farmerIds = new Set(regionalFarmers.map((farmer) => farmer.id));
    const regionalSales = periodConfirmed.filter((row) => farmerIds.has(row.farmer_id)).reduce((sum, row) => sum + money(row.order_value_pkr), 0);
    return {
      id: territory.id,
      name: territory.name,
      registeredFarms: regionalFarmers.length,
      paidMembers: regionalFarmers.filter((farmer) => farmer.membership_plan_id !== "basic" && farmer.membership_status === "active").length,
      salesRevenuePkr: regionalSales,
    };
  });
  return {
    period,
    from,
    to,
    kpis: {
      totalRegisteredFarms: farmers.length,
      activePurchasingFarms: purchasingFarms,
      paidMembers: paidMembers.length,
      membershipRevenuePkr: membershipRevenue,
      monthlyRecurringMembershipPkr: Math.round(membershipRevenue / 12),
      productSalesPkr: salesRevenue,
      cashReceivedPkr: cashReceived,
      earnedRevenuePkr: salesRevenue,
      customerAdvanceLiabilitiesPkr: advanceLiabilities,
      promotionalCreditLiabilitiesPkr: promoLiabilities,
      refundLiabilitiesPkr: refundLiabilities,
      repeatPurchaseRate: purchasingFarms ? Math.round((repeatFarms / purchasingFarms) * 1000) / 10 : 0,
      averageOrderValuePkr: periodConfirmed.length ? Math.round(salesRevenue / periodConfirmed.length) : 0,
      campaignConversionRate: periodBookings.length ? Math.round((periodConfirmed.length / periodBookings.length) * 1000) / 10 : 0,
      grossProfitPkr: grossProfit,
      operatingExpensesPkr: opex,
      ebitdaPkr: grossProfit == null ? null : grossProfit - opex,
      customerAcquisitionCostPkr: cac,
    },
    notes: {
      membershipRevenue: "Membership revenue is estimated from currently active paid plans. It is not cash until finance records the transfer.",
      advances: "Customer advances are liabilities, not sales revenue or EBITDA.",
      grossProfit: grossProfit == null ? "Gross profit stays unavailable until every confirmed product in the period has an administrator-entered unit cost." : "Gross profit uses administrator-entered unit costs.",
      cac: cac == null ? "Customer acquisition cost stays blank until marketing spend is recorded. No spend figure is invented." : "Customer acquisition cost uses recorded marketing spend divided by farms registered in the period.",
      ebitda: "EBITDA uses earned sales margin minus recorded operating expenses. Advances are excluded.",
    },
    regions: territories,
    targets: db.prepare("SELECT * FROM growth_targets ORDER BY year").all(),
  };
}

function csvEscape(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function handleScaleRequest({ req, res, db, pathname, url, json, readBody, currentSession, parseCookies }) {
  if (req.method === "GET" && pathname === "/api/farm-club/settings/analytics") {
    const ga4 = setting(db, "ga4_measurement_id");
    return reply(json, res, 200, {
      ga4MeasurementId: /^G-[A-Z0-9]+$/.test(ga4) ? ga4 : "",
      searchConsoleToken: setting(db, "search_console_token"),
      paymentProvider: setting(db, "payment_provider", "manual_bank_transfer"),
      messagingProvider: setting(db, "messaging_provider", "whatsapp_click_to_chat"),
    });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/analytics/events") {
    const body = await readBody(req);
    const eventType = String(body.eventType || "");
    if (!EVENT_TYPES.includes(eventType)) return reply(json, res, 422, { error: "Unsupported analytics event." });
    recordAnalyticsEvent(db, eventType, body);
    return reply(json, res, 201, { success: true });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/me/scale") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const ambassador = db.prepare("SELECT id, code, status, created_at FROM farm_ambassadors WHERE farmer_id = ?").get(session.farmer_id) || null;
    const referrals = ambassador
      ? db.prepare("SELECT id, status, created_at, verified_at FROM referral_records WHERE ambassador_id = ? ORDER BY created_at DESC").all(ambassador.id)
      : [];
    const tickets = db.prepare("SELECT * FROM support_tickets WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id);
    const farmer = db.prepare("SELECT territory_id, sales_officer_id FROM farmers WHERE id = ?").get(session.farmer_id);
    return reply(json, res, 200, { ambassador, referrals, tickets, territoryId: farmer?.territory_id || null, salesOfficerId: farmer?.sales_officer_id || null });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/me/ambassador") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(session.farmer_id);
    if (!farmer || farmer.verification_status !== "verified") return reply(json, res, 422, { error: "Ambassador applications open after Synergy verifies the farm." });
    const existing = db.prepare("SELECT * FROM farm_ambassadors WHERE farmer_id = ?").get(farmer.id);
    if (existing) return reply(json, res, 200, { ambassador: existing });
    const ambassador = { id: id(), farmer_id: farmer.id, code: `AMB-${randomBytes(3).toString("hex").toUpperCase()}`, status: "pending", created_at: now() };
    db.prepare("INSERT INTO farm_ambassadors (id, farmer_id, code, status, created_at) VALUES (?, ?, ?, ?, ?)").run(
      ambassador.id, ambassador.farmer_id, ambassador.code, ambassador.status, ambassador.created_at,
    );
    notifyFarmer(db, farmer.id, "Ambassador application received", "Your farm ambassador application is pending Synergy approval.", "account");
    return reply(json, res, 201, { ambassador });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/me/tickets") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const body = await readBody(req);
    const kind = TICKET_KINDS.includes(body.kind) ? body.kind : "";
    const subject = String(body.subject || "").trim().slice(0, 120);
    const text = String(body.body || "").trim().slice(0, 1000);
    if (!kind || !subject || !text) return reply(json, res, 422, { error: "Enter a support type, subject and message." });
    const ticketId = id();
    db.prepare("INSERT INTO support_tickets (id, farmer_id, kind, subject, body, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)").run(
      ticketId, session.farmer_id, kind, subject, text, now(),
    );
    return reply(json, res, 201, { ticket: db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(ticketId) });
  }

  const adminToken = parseCookies(req).sfc_admin;
  const adminSession = adminToken ? db.prepare("SELECT * FROM sessions WHERE token = ? AND role = 'admin'").get(adminToken) : null;
  if (!pathname.startsWith("/api/farm-club/admin/")) return false;
  const scaleAdmin = pathname.startsWith("/api/farm-club/admin/regions")
    || pathname.startsWith("/api/farm-club/admin/officers")
    || pathname.startsWith("/api/farm-club/admin/directory")
    || pathname.startsWith("/api/farm-club/admin/ambassadors")
    || pathname.startsWith("/api/farm-club/admin/referrals")
    || pathname.startsWith("/api/farm-club/admin/reports")
    || pathname.startsWith("/api/farm-club/admin/analytics")
    || pathname.startsWith("/api/farm-club/admin/targets")
    || pathname.startsWith("/api/farm-club/admin/expenses")
    || pathname.startsWith("/api/farm-club/admin/costs")
    || pathname.startsWith("/api/farm-club/admin/staff")
    || pathname.startsWith("/api/farm-club/admin/tickets")
    || pathname.startsWith("/api/farm-club/admin/providers")
    || pathname.startsWith("/api/farm-club/admin/assignments");
  if (!scaleAdmin) return false;
  if (!adminSession) return reply(json, res, 401, { error: "Administrator sign-in required." });
  const role = adminSession.staff_role || "super_administrator";
  if (!canAccessAdminPath(role, pathname, req.method)) return reply(json, res, 403, { error: "This staff role cannot use that Farm Club module." });

  if (req.method === "GET" && pathname === "/api/farm-club/admin/regions") {
    const farmers = db.prepare("SELECT id, territory_id, membership_plan_id, membership_status, verification_status FROM farmers").all();
    const officers = db.prepare("SELECT * FROM sales_officers ORDER BY name").all();
    const territories = db.prepare("SELECT * FROM territories ORDER BY name").all().map((territory) => ({
      ...territory,
      districts: db.prepare("SELECT province, district FROM territory_districts WHERE territory_id = ? ORDER BY district").all(territory.id),
      registeredFarms: farmers.filter((farmer) => farmer.territory_id === territory.id).length,
      officers: officers.filter((officer) => officer.territory_id === territory.id),
    }));
    return reply(json, res, 200, { territories, officers, unassignedFarms: farmers.filter((farmer) => !farmer.territory_id).length });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/regions") {
    const body = await readBody(req);
    const name = String(body.name || "").trim().slice(0, 80);
    const territoryId = String(body.id || name.toLowerCase().replace(/[^a-z0-9]+/g, "_")).replace(/^_|_$/g, "").slice(0, 40);
    if (!name || !territoryId) return reply(json, res, 422, { error: "Enter a territory name." });
    db.prepare("INSERT INTO territories (id, name, active) VALUES (?, ?, 1)").run(territoryId, name);
    audit(db, role, "territory_created", "territory", territoryId, name);
    return reply(json, res, 201, { territory: db.prepare("SELECT * FROM territories WHERE id = ?").get(territoryId) });
  }

  const territoryMatch = pathname.match(/^\/api\/farm-club\/admin\/regions\/([a-z0-9_]+)$/);
  if (req.method === "PATCH" && territoryMatch) {
    const body = await readBody(req);
    const territory = db.prepare("SELECT * FROM territories WHERE id = ?").get(territoryMatch[1]);
    if (!territory) return reply(json, res, 404, { error: "Territory not found." });
    const name = body.name != null ? String(body.name).trim().slice(0, 80) : territory.name;
    const active = body.active == null ? territory.active : (body.active ? 1 : 0);
    if (!name) return reply(json, res, 422, { error: "Enter a territory name." });
    db.prepare("UPDATE territories SET name = ?, active = ? WHERE id = ?").run(name, active, territory.id);
    return reply(json, res, 200, { territory: db.prepare("SELECT * FROM territories WHERE id = ?").get(territory.id) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/regions/districts") {
    const body = await readBody(req);
    const territory = db.prepare("SELECT * FROM territories WHERE id = ?").get(body.territoryId);
    if (!territory) return reply(json, res, 404, { error: "Territory not found." });
    db.prepare("INSERT OR REPLACE INTO territory_districts (territory_id, province, district) VALUES (?, ?, ?)").run(
      territory.id, String(body.province || "").trim(), String(body.district || "").trim(),
    );
    return reply(json, res, 200, { success: true });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/officers") {
    const body = await readBody(req);
    const name = String(body.name || "").trim().slice(0, 80);
    const territory = db.prepare("SELECT * FROM territories WHERE id = ?").get(body.territoryId);
    if (!name || !territory) return reply(json, res, 422, { error: "Enter a sales officer name and territory." });
    const officerId = id();
    db.prepare("INSERT INTO sales_officers (id, name, mobile, territory_id, active, created_at) VALUES (?, ?, ?, ?, 1, ?)").run(
      officerId, name, String(body.mobile || "").trim() || null, territory.id, now(),
    );
    return reply(json, res, 201, { officer: db.prepare("SELECT * FROM sales_officers WHERE id = ?").get(officerId) });
  }

  const officerMatch = pathname.match(/^\/api\/farm-club\/admin\/officers\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && officerMatch) {
    const body = await readBody(req);
    const officer = db.prepare("SELECT * FROM sales_officers WHERE id = ?").get(officerMatch[1]);
    if (!officer) return reply(json, res, 404, { error: "Sales officer not found." });
    const name = body.name != null ? String(body.name).trim().slice(0, 80) : officer.name;
    const territoryId = body.territoryId || officer.territory_id;
    const territory = db.prepare("SELECT * FROM territories WHERE id = ?").get(territoryId);
    if (!name || !territory) return reply(json, res, 422, { error: "Enter a sales officer name and territory." });
    const active = body.active == null ? officer.active : (body.active ? 1 : 0);
    db.prepare("UPDATE sales_officers SET name = ?, mobile = ?, territory_id = ?, active = ? WHERE id = ?").run(
      name,
      body.mobile == null ? officer.mobile : (String(body.mobile).trim() || null),
      territoryId,
      active,
      officer.id,
    );
    return reply(json, res, 200, { officer: db.prepare("SELECT * FROM sales_officers WHERE id = ?").get(officer.id) });
  }

  if (req.method === "PATCH" && pathname === "/api/farm-club/admin/assignments") {
    const body = await readBody(req);
    const farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(body.farmerId);
    if (!farmer) return reply(json, res, 404, { error: "Farmer not found." });
    const territoryId = body.territoryId || farmer.territory_id;
    const officerId = body.salesOfficerId === "" ? null : (body.salesOfficerId || farmer.sales_officer_id);
    db.prepare("UPDATE farmers SET territory_id = ?, sales_officer_id = ? WHERE id = ?").run(territoryId || null, officerId || null, farmer.id);
    audit(db, role, "farmer_assigned", "farmer", farmer.id, `${territoryId || ""}:${officerId || ""}`);
    return reply(json, res, 200, { success: true });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/directory") {
    const city = String(url.searchParams.get("city") || "").trim().toLowerCase();
    const province = String(url.searchParams.get("province") || "").trim();
    let farms = db.prepare("SELECT membership_number, farm_name, farm_category, city, district, province, territory_id, verification_status FROM farmers ORDER BY city, farm_name").all();
    if (city) farms = farms.filter((farm) => String(farm.city || "").toLowerCase().includes(city));
    if (province) farms = farms.filter((farm) => farm.province === province);
    return reply(json, res, 200, { farms });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/ambassadors") {
    return reply(json, res, 200, {
      ambassadors: db.prepare(`
        SELECT farm_ambassadors.*, farmers.membership_number, farmers.farm_name
        FROM farm_ambassadors JOIN farmers ON farmers.id = farm_ambassadors.farmer_id
        ORDER BY farm_ambassadors.created_at DESC
      `).all(),
    });
  }

  const ambassadorMatch = pathname.match(/^\/api\/farm-club\/admin\/ambassadors\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && ambassadorMatch) {
    const body = await readBody(req);
    const ambassador = db.prepare("SELECT * FROM farm_ambassadors WHERE id = ?").get(ambassadorMatch[1]);
    if (!ambassador) return reply(json, res, 404, { error: "Ambassador not found." });
    const status = ["pending", "active", "suspended"].includes(body.status) ? body.status : ambassador.status;
    db.prepare("UPDATE farm_ambassadors SET status = ? WHERE id = ?").run(status, ambassador.id);
    notifyFarmer(db, ambassador.farmer_id, "Ambassador status updated", `Your farm ambassador status is now ${status}.`, "account");
    return reply(json, res, 200, { ambassador: db.prepare("SELECT * FROM farm_ambassadors WHERE id = ?").get(ambassador.id) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/referrals") {
    return reply(json, res, 200, {
      referrals: db.prepare(`
        SELECT referral_records.*, farm_ambassadors.code, farmers.membership_number, farmers.farm_name
        FROM referral_records
        JOIN farm_ambassadors ON farm_ambassadors.id = referral_records.ambassador_id
        JOIN farmers ON farmers.id = referral_records.referred_farmer_id
        ORDER BY referral_records.created_at DESC
      `).all(),
    });
  }

  const referralMatch = pathname.match(/^\/api\/farm-club\/admin\/referrals\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && referralMatch) {
    const body = await readBody(req);
    const referral = db.prepare("SELECT * FROM referral_records WHERE id = ?").get(referralMatch[1]);
    if (!referral) return reply(json, res, 404, { error: "Referral not found." });
    const status = ["pending", "verified", "rejected"].includes(body.status) ? body.status : referral.status;
    db.prepare("UPDATE referral_records SET status = ?, verified_at = ? WHERE id = ?").run(status, status === "verified" ? now() : null, referral.id);
    if (status === "verified") {
      const ambassador = db.prepare("SELECT * FROM farm_ambassadors WHERE id = ?").get(referral.ambassador_id);
      const rule = db.prepare("SELECT * FROM loyalty_rules WHERE id = 'referral'").get();
      if (ambassador && rule?.enabled && (rule.fixed_pkr > 0 || rule.percent > 0)) {
        const amount = money(rule.fixed_pkr);
        if (amount > 0) {
          db.prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'earned', ?, 'pending', ?, ?, NULL, ?)").run(
            id(), `RW-${new Date().getFullYear()}-${randomBytes(2).toString("hex")}`, ambassador.farmer_id, amount, referral.id, "Verified referral credit pending approval.", now(),
          );
        }
      }
      if (ambassador) notifyFarmer(db, ambassador.farmer_id, "Referral verified", "A referred farm was verified. Any referral credit stays pending until Synergy approves it.", "rewards");
    }
    return reply(json, res, 200, { referral: db.prepare("SELECT * FROM referral_records WHERE id = ?").get(referral.id) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/reports") {
    const period = ["month", "quarter", "year"].includes(url.searchParams.get("period")) ? url.searchParams.get("period") : "month";
    return reply(json, res, 200, reportPayload(db, period));
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/reports/export") {
    const period = ["month", "quarter", "year"].includes(url.searchParams.get("period")) ? url.searchParams.get("period") : "month";
    const report = reportPayload(db, period);
    const rows = Object.entries(report.kpis).map(([key, value]) => `${csvEscape(key)},${csvEscape(value ?? "")}`);
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=farm-club-report.csv");
    res.end(`\uFEFFMetric,Value\n${rows.join("\n")}`);
    return true;
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/reports/export.xls") {
    const period = ["month", "quarter", "year"].includes(url.searchParams.get("period")) ? url.searchParams.get("period") : "month";
    const report = reportPayload(db, period);
    const cells = Object.entries(report.kpis).map(([key, value]) => `<Row><Cell><Data ss:Type="String">${String(key).replace(/[<>&]/g, "")}</Data></Cell><Cell><Data ss:Type="String">${String(value ?? "").replace(/[<>&]/g, "")}</Data></Cell></Row>`).join("");
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/vnd.ms-excel");
    res.setHeader("Content-Disposition", "attachment; filename=farm-club-report.xls");
    res.end(`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table><Row><Cell><Data ss:Type="String">Metric</Data></Cell><Cell><Data ss:Type="String">Value</Data></Cell></Row>${cells}</Table></Worksheet></Workbook>`);
    return true;
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/analytics") {
    const events = db.prepare("SELECT event_type, COUNT(*) AS c FROM analytics_events GROUP BY event_type").all();
    const counts = Object.fromEntries(events.map((row) => [row.event_type, row.c]));
    const farmers = db.prepare("SELECT requested_plan_id, membership_plan_id, membership_status, utm_source, utm_campaign FROM farmers").all();
    const bookings = db.prepare("SELECT booking_status, order_value_pkr FROM pre_bookings").all();
    return reply(json, res, 200, {
      visitors: counts.page_view || 0,
      whatsappClicks: counts.whatsapp_click || 0,
      registrations: farmers.length,
      membershipConversions: farmers.filter((farmer) => farmer.membership_plan_id !== "basic" && farmer.membership_status === "active").length,
      prebookSubmissions: bookings.length,
      confirmedReservations: bookings.filter((row) => row.booking_status === "confirmed").length,
      campaignRevenuePkr: bookings.filter((row) => row.booking_status === "confirmed").reduce((sum, row) => sum + money(row.order_value_pkr), 0),
      sources: farmers.reduce((acc, farmer) => {
        const key = farmer.utm_source || "direct";
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {}),
    });
  }

  if (req.method === "PATCH" && pathname === "/api/farm-club/admin/targets") {
    const body = await readBody(req);
    const year = Number(body.year);
    if (![2027, 2028, 2029].includes(year) && (year < 2027 || year > 2035)) return reply(json, res, 422, { error: "Enter a planning year." });
    db.prepare(`
      INSERT INTO growth_targets (year, registered_farms, paid_members, active_purchasing_farms, annual_product_sales_pkr)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(year) DO UPDATE SET
        registered_farms = excluded.registered_farms,
        paid_members = excluded.paid_members,
        active_purchasing_farms = excluded.active_purchasing_farms,
        annual_product_sales_pkr = excluded.annual_product_sales_pkr
    `).run(year, money(body.registeredFarms), money(body.paidMembers), money(body.activePurchasingFarms), money(body.annualProductSalesPkr));
    return reply(json, res, 200, { targets: db.prepare("SELECT * FROM growth_targets ORDER BY year").all() });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/expenses") {
    const body = await readBody(req);
    const period = String(body.period || "").slice(0, 7);
    const amount = money(body.amountPkr);
    if (!/^\d{4}-\d{2}$/.test(period) || amount <= 0) return reply(json, res, 422, { error: "Enter a month and operating expense amount." });
    const expenseId = id();
    db.prepare("INSERT INTO operating_expenses (id, period, amount_pkr, notes, created_at) VALUES (?, ?, ?, ?, ?)").run(
      expenseId, period, amount, String(body.notes || "").slice(0, 200) || null, now(),
    );
    return reply(json, res, 201, { expense: db.prepare("SELECT * FROM operating_expenses WHERE id = ?").get(expenseId) });
  }

  if (req.method === "PATCH" && pathname === "/api/farm-club/admin/costs") {
    const body = await readBody(req);
    const product = db.prepare("SELECT id FROM products WHERE id = ?").get(body.productId);
    if (!product) return reply(json, res, 404, { error: "Product not found." });
    db.prepare("INSERT INTO product_costs (product_id, unit_cost_pkr) VALUES (?, ?) ON CONFLICT(product_id) DO UPDATE SET unit_cost_pkr = excluded.unit_cost_pkr").run(
      product.id, money(body.unitCostPkr),
    );
    return reply(json, res, 200, { success: true });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/staff") {
    return reply(json, res, 200, {
      staff: db.prepare("SELECT id, username, role, active, created_at FROM staff_users ORDER BY username").all(),
    });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/staff") {
    if (role !== "super_administrator") return reply(json, res, 403, { error: "Only a super administrator can create staff accounts." });
    const body = await readBody(req);
    const username = String(body.username || "").trim().slice(0, 40);
    const password = String(body.password || "");
    const staffRole = STAFF_ROLES.includes(body.role) ? body.role : "";
    if (!username || password.length < 8 || !staffRole) return reply(json, res, 422, { error: "Enter a username, password of at least 8 characters and a staff role." });
    const staffId = id();
    db.prepare("INSERT INTO staff_users (id, username, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 1, ?)").run(
      staffId, username, hashPassword(password), staffRole, now(),
    );
    return reply(json, res, 201, { staff: db.prepare("SELECT id, username, role, active, created_at FROM staff_users WHERE id = ?").get(staffId) });
  }

  const staffMatch = pathname.match(/^\/api\/farm-club\/admin\/staff\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && staffMatch) {
    if (role !== "super_administrator") return reply(json, res, 403, { error: "Only a super administrator can edit staff accounts." });
    const body = await readBody(req);
    const staff = db.prepare("SELECT * FROM staff_users WHERE id = ?").get(staffMatch[1]);
    if (!staff) return reply(json, res, 404, { error: "Staff account not found." });
    const username = body.username != null ? String(body.username).trim().slice(0, 40) : staff.username;
    const staffRole = STAFF_ROLES.includes(body.role) ? body.role : staff.role;
    const active = body.active == null ? staff.active : (body.active ? 1 : 0);
    if (!username) return reply(json, res, 422, { error: "Enter a staff username." });
    const duplicate = db.prepare("SELECT id FROM staff_users WHERE username = ? AND id != ?").get(username, staff.id);
    if (duplicate) return reply(json, res, 409, { error: "Another staff account already uses this username." });
    const password = String(body.password || "");
    if (password && password.length < 8) return reply(json, res, 422, { error: "Staff password must be at least 8 characters." });
    if (password) {
      db.prepare("UPDATE staff_users SET username = ?, role = ?, active = ?, password_hash = ? WHERE id = ?").run(username, staffRole, active, hashPassword(password), staff.id);
    } else {
      db.prepare("UPDATE staff_users SET username = ?, role = ?, active = ? WHERE id = ?").run(username, staffRole, active, staff.id);
    }
    return reply(json, res, 200, { staff: db.prepare("SELECT id, username, role, active, created_at FROM staff_users WHERE id = ?").get(staff.id) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/tickets") {
    return reply(json, res, 200, {
      tickets: db.prepare(`
        SELECT support_tickets.*, farmers.membership_number, farmers.farm_name
        FROM support_tickets JOIN farmers ON farmers.id = support_tickets.farmer_id
        ORDER BY support_tickets.created_at DESC
      `).all(),
    });
  }

  const ticketMatch = pathname.match(/^\/api\/farm-club\/admin\/tickets\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && ticketMatch) {
    const body = await readBody(req);
    const ticket = db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(ticketMatch[1]);
    if (!ticket) return reply(json, res, 404, { error: "Ticket not found." });
    const status = ["open", "in_progress", "closed"].includes(body.status) ? body.status : ticket.status;
    const kind = TICKET_KINDS.includes(body.kind) ? body.kind : ticket.kind;
    const subject = body.subject != null ? String(body.subject).trim().slice(0, 160) : ticket.subject;
    const text = body.body != null ? String(body.body).trim().slice(0, 4000) : ticket.body;
    if (!subject || !text) return reply(json, res, 422, { error: "Enter a ticket subject and details." });
    db.prepare("UPDATE support_tickets SET kind = ?, subject = ?, body = ?, status = ? WHERE id = ?").run(kind, subject, text, status, ticket.id);
    notifyFarmer(db, ticket.farmer_id, "Support update", `Your support request "${subject}" is now ${status.replace("_", " ")}.`, "support");
    return reply(json, res, 200, { ticket: db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(ticket.id) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/providers") {
    return reply(json, res, 200, {
      paymentProvider: setting(db, "payment_provider", "manual_bank_transfer"),
      messagingProvider: setting(db, "messaging_provider", "whatsapp_click_to_chat"),
      ga4MeasurementId: setting(db, "ga4_measurement_id"),
      searchConsoleToken: setting(db, "search_console_token"),
      onlinePaymentsEnabled: false,
      whatsappBusinessApiEnabled: false,
      notes: {
        payments: "No approved online payment provider is connected. Manual bank-transfer verification remains in use.",
        messaging: "WhatsApp remains click-to-chat. A Business API is used only after Synergy authorises credentials on the server.",
      },
    });
  }

  if (req.method === "PATCH" && pathname === "/api/farm-club/admin/providers") {
    if (role !== "super_administrator") return reply(json, res, 403, { error: "Only a super administrator can change provider settings." });
    const body = await readBody(req);
    if (body.ga4MeasurementId != null) {
      const ga4 = String(body.ga4MeasurementId).trim();
      if (ga4 && !/^G-[A-Z0-9]+$/.test(ga4)) return reply(json, res, 422, { error: "Enter a GA4 measurement ID such as G-XXXXXXX, or leave it blank." });
      setSetting(db, "ga4_measurement_id", ga4);
    }
    if (body.searchConsoleToken != null) setSetting(db, "search_console_token", String(body.searchConsoleToken).trim().slice(0, 120));
    setSetting(db, "payment_provider", "manual_bank_transfer");
    setSetting(db, "messaging_provider", "whatsapp_click_to_chat");
    return reply(json, res, 200, { success: true });
  }

  const campaignTerritory = pathname.match(/^\/api\/farm-club\/admin\/campaigns\/([a-z0-9]+)\/territory$/);
  if (req.method === "PATCH" && campaignTerritory) {
    const body = await readBody(req);
    db.prepare("UPDATE import_campaigns SET territory_id = ? WHERE id = ?").run(body.territoryId || null, campaignTerritory[1]);
    return reply(json, res, 200, { success: true });
  }

  return reply(json, res, 404, { error: "Farm Club endpoint not found." });
}
