import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPendingPurchaseReward, notifyFarmer } from "./farmClubRetention.mjs";
import { creditBookingBlock } from "./farmClubCredit.mjs";

const PRODUCT_CATEGORIES = ["nutritional-supplements", "biosecurity", "feed-additives", "phytobiotics", "veterinary-medicines"];

const PUBLIC_CAMPAIGN_STATUSES = ["upcoming", "open", "fully_reserved", "supplier_pending", "import_in_progress", "arrived", "ready_for_dispatch"];
const CAMPAIGN_STATUSES = ["draft", ...PUBLIC_CAMPAIGN_STATUSES, "completed", "cancelled"];

export function ensureCommercialSchema(db) {
  db.exec(`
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
  `);
  try {
    db.exec("ALTER TABLE advance_transactions ADD COLUMN public_ref TEXT");
  } catch {
    // Column already exists on databases created after Phase 2.
  }
  try {
    db.exec("ALTER TABLE products ADD COLUMN category TEXT");
  } catch {
    // Column already exists once classified products are stored.
  }
  seedClassifiedProducts(db);
  const tierCount = db.prepare("SELECT COUNT(*) AS c FROM advance_tiers").get().c;
  if (!tierCount) {
    const insert = db.prepare("INSERT INTO advance_tiers (min_balance_pkr, promo_credit_pkr) VALUES (?, ?)");
    insert.run(50000, 500);
    insert.run(100000, 1500);
    insert.run(250000, 5000);
    insert.run(500000, 12500);
  }
  const setting = db.prepare("SELECT value FROM settings WHERE key = ?").get("bank_instructions");
  if (!setting) {
    db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(
      "bank_instructions",
      "Transfer the booking deposit or purchasing advance to the Synergy Pharma account advised by finance, then submit the bank reference here. Synergy will verify the payment before any reservation is confirmed.",
    );
  }
}

function seedClassifiedProducts(db) {
  const cataloguePath = [
    join(process.cwd(), "public/products/catalogue.json"),
    join(dirname(fileURLToPath(import.meta.url)), "../public/products/catalogue.json"),
  ].find((path) => {
    try {
      readFileSync(path);
      return true;
    } catch {
      return false;
    }
  });
  if (!cataloguePath) return;
  let catalogue;
  try {
    catalogue = JSON.parse(readFileSync(cataloguePath, "utf8"));
  } catch {
    return;
  }
  const existing = db.prepare("SELECT id, category, manufacturer_name, country_of_origin FROM products WHERE name = ?");
  const updateCategory = db.prepare("UPDATE products SET category = ? WHERE id = ?");
  const updatePlaceholderOrigin = db.prepare("UPDATE products SET manufacturer_name = ?, country_of_origin = ?, description = ?, pack_size = ?, image_path = ? WHERE id = ?");
  const insert = db.prepare(`INSERT INTO products (id, name, manufacturer_name, country_of_origin, pack_size, description, image_path, category, regulatory_status, availability, unit_price_pkr, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unavailable', NULL, ?)`);
  for (const product of catalogue.products || []) {
    if (!product?.name) continue;
    const current = existing.get(product.name);
    if (current) {
      const category = PRODUCT_CATEGORIES.includes(product.category) ? product.category : null;
      if (category && current.category !== category) updateCategory.run(category, current.id);
      if (current.manufacturer_name === "Synergy Pharma" && current.country_of_origin === "To be confirmed") {
        updatePlaceholderOrigin.run(
          product.manufacturerName || current.manufacturer_name,
          product.countryOfOrigin || current.country_of_origin,
          product.description || "",
          product.packSize || "",
          product.imagePath || null,
          current.id,
        );
      }
      continue;
    }
    insert.run(
      id(),
      product.name,
      product.manufacturerName || "Synergy Pharma",
      product.countryOfOrigin || "To be confirmed",
      product.packSize || "",
      product.description || "",
      product.imagePath || null,
      PRODUCT_CATEGORIES.includes(product.category) ? product.category : null,
      now(),
    );
  }
}

function id() {
  return randomBytes(8).toString("hex");
}

function now() {
  return new Date().toISOString();
}

function audit(db, actor, action, entity, entityId, details) {
  db.prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    id(),
    actor,
    action,
    entity,
    entityId || null,
    details || null,
    now(),
  );
}

function money(value) {
  const amount = Math.round(Number(value));
  return Number.isFinite(amount) ? amount : 0;
}

function reservedQty(db, campaignId) {
  return db.prepare("SELECT COALESCE(SUM(quantity), 0) AS q FROM pre_bookings WHERE campaign_id = ? AND booking_status NOT IN ('cancelled', 'refunded')").get(campaignId).q;
}

function verifiedCollectiveQty(db, campaignId) {
  return db.prepare("SELECT COALESCE(SUM(quantity), 0) AS q FROM collective_reservations WHERE campaign_id = ? AND verified = 1 AND status != 'cancelled'").get(campaignId).q;
}

function productRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    manufacturerName: row.manufacturer_name,
    countryOfOrigin: row.country_of_origin,
    packSize: row.pack_size,
    description: row.description,
    imagePath: row.image_path,
    category: row.category || "",
    regulatoryStatus: row.regulatory_status,
    availability: row.availability,
    unitPricePkr: row.unit_price_pkr,
  };
}

function campaignRow(db, row) {
  const product = productRow(db.prepare("SELECT * FROM products WHERE id = ?").get(row.product_id));
  const reserved = reservedQty(db, row.id);
  return {
    id: row.id,
    product,
    campaignType: row.campaign_type,
    status: row.status,
    allocationQty: row.allocation_qty,
    reservedQty: reserved,
    remainingQty: Math.max(0, row.allocation_qty - reserved),
    minOrderQty: row.min_order_qty,
    bookingPricePkr: row.booking_price_pkr,
    currency: row.currency,
    depositPercent: row.deposit_percent,
    bookingOpensAt: row.booking_opens_at,
    bookingDeadline: row.booking_deadline,
    deliveryEstimate: row.delivery_estimate,
    campaignTerms: row.campaign_terms,
    refundTerms: row.refund_terms,
    regulatoryApproved: Boolean(row.regulatory_approved),
    memberFirst: Boolean(row.member_first),
  };
}

function collectiveRow(db, row) {
  const product = productRow(db.prepare("SELECT * FROM products WHERE id = ?").get(row.product_id));
  const verifiedQty = verifiedCollectiveQty(db, row.id);
  const farms = db.prepare("SELECT COUNT(*) AS c FROM collective_reservations WHERE campaign_id = ? AND verified = 1 AND status != 'cancelled'").get(row.id).c;
  return {
    id: row.id,
    product,
    status: row.status,
    targetQty: row.target_qty,
    minGroupQty: row.min_group_qty,
    verifiedQty,
    participatingFarms: farms,
    proposedPricePkr: row.proposed_price_pkr,
    finalPricePkr: row.final_price_pkr,
    bookingDeadline: row.booking_deadline,
    nextSteps: row.next_steps,
    refundTerms: row.refund_terms,
    regulatoryApproved: Boolean(row.regulatory_approved),
  };
}

function bookingRow(db, row) {
  const campaign = db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(row.campaign_id);
  const farmer = db.prepare("SELECT membership_number, farm_name, full_name FROM farmers WHERE id = ?").get(row.farmer_id);
  return {
    id: row.id,
    reference: row.reference,
    campaignId: row.campaign_id,
    farmerId: row.farmer_id,
    membershipNumber: farmer?.membership_number || "",
    farmName: farmer?.farm_name || "",
    productName: campaign ? db.prepare("SELECT name FROM products WHERE id = ?").get(campaign.product_id)?.name : "",
    quantity: row.quantity,
    orderValuePkr: row.order_value_pkr,
    depositPkr: row.deposit_pkr,
    balancePkr: row.balance_pkr,
    paymentReference: row.payment_reference,
    paymentStatus: row.payment_status,
    bookingStatus: row.booking_status,
    deliveryStatus: row.delivery_status || "not_dispatched",
    supplierConfirmed: Boolean(row.supplier_confirmed),
    campaignStatus: campaign?.status || "",
    deliveryEstimate: campaign?.delivery_estimate || "",
    createdAt: row.created_at,
  };
}

function nextRef(db, prefix) {
  const year = new Date().getFullYear();
  const like = `${prefix}-${year}-%`;
  const table = prefix === "PB" ? "pre_bookings" : "advance_transactions";
  const column = prefix === "PB" ? "reference" : "public_ref";
  const row = db.prepare(`SELECT ${column} AS ref FROM ${table} WHERE ${column} LIKE ? ORDER BY ${column} DESC LIMIT 1`).get(like);
  const last = row ? Number(String(row.ref).split("-").pop()) : 0;
  return `${prefix}-${year}-${String((Number.isFinite(last) ? last : 0) + 1).padStart(6, "0")}`;
}

function reply(json, res, status, body) {
  json(res, status, body);
  return true;
}

function requireFarmer(db, currentSession, req, json, res) {
  const session = currentSession(db, req);
  if (!session?.farmer_id) {
    json(res, 401, { error: "Please sign in to continue." });
    return null;
  }
  return session;
}

function farmerRecord(db, farmerId) {
  return db.prepare("SELECT * FROM farmers WHERE id = ?").get(farmerId);
}

function canBookAsMember(farmer, memberFirst) {
  if (!farmer) return false;
  if (farmer.verification_status !== "verified") return false;
  if (memberFirst && farmer.membership_status !== "active") return false;
  return true;
}

export async function handleCommercialRequest({ req, res, db, pathname, url, json, readBody, currentSession, parseCookies }) {
  if (req.method === "GET" && pathname === "/api/farm-club/products") {
    const products = db.prepare("SELECT * FROM products WHERE regulatory_status = 'approved' ORDER BY name").all().map(productRow);
    return reply(json, res, 200, { products });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/campaigns") {
    const type = url.searchParams.get("type");
    let rows = db.prepare("SELECT * FROM import_campaigns WHERE regulatory_approved = 1").all();
    rows = rows.filter((row) => PUBLIC_CAMPAIGN_STATUSES.includes(row.status));
    if (type) rows = rows.filter((row) => row.campaign_type === type);
    const campaigns = rows
      .map((row) => campaignRow(db, row))
      .filter((row) => row.product?.regulatoryStatus === "approved");
    return reply(json, res, 200, { campaigns });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/collective") {
    const campaigns = db.prepare("SELECT * FROM collective_campaigns WHERE regulatory_approved = 1 AND status IN ('open', 'upcoming', 'unmet', 'confirmed', 'closed')").all()
      .map((row) => collectiveRow(db, row))
      .filter((row) => row.product?.regulatoryStatus === "approved");
    return reply(json, res, 200, { campaigns });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/settings/public") {
    const bank = db.prepare("SELECT value FROM settings WHERE key = ?").get("bank_instructions")?.value || "";
    const tiers = db.prepare("SELECT min_balance_pkr AS minBalancePkr, promo_credit_pkr AS promoCreditPkr FROM advance_tiers ORDER BY min_balance_pkr").all();
    return reply(json, res, 200, { bankInstructions: bank, advanceTiers: tiers });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/bookings") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const farmer = farmerRecord(db, session.farmer_id);
    const body = await readBody(req);
    const campaign = db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(body.campaignId);
    if (!campaign) return reply(json, res, 404, { error: "Campaign not found." });
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(campaign.product_id);
    if (!campaign.regulatory_approved || product?.regulatory_status !== "approved") {
      return reply(json, res, 403, { error: "This campaign is not approved for public booking." });
    }
    if (!canBookAsMember(farmer, campaign.member_first)) {
      return reply(json, res, 403, { error: campaign.member_first ? "This campaign is reserved for verified, active Farm Club members." : "Synergy must verify your farm before a reservation can be submitted." });
    }
    const creditBlock = creditBookingBlock(db, session.farmer_id);
    if (creditBlock) return reply(json, res, 409, { error: creditBlock });
    if (campaign.status !== "open") return reply(json, res, 409, { error: "This campaign is not open for booking." });
    if (campaign.booking_deadline && new Date(campaign.booking_deadline).getTime() < Date.now()) {
      return reply(json, res, 409, { error: "The booking deadline has passed." });
    }
    const quantity = money(body.quantity);
    if (quantity < campaign.min_order_qty) return reply(json, res, 422, { error: `Minimum order quantity is ${campaign.min_order_qty}.` });

    db.exec("BEGIN");
    try {
      const remaining = Math.max(0, campaign.allocation_qty - reservedQty(db, campaign.id));
      if (quantity > remaining) {
        db.exec("ROLLBACK");
        return reply(json, res, 409, { error: "Requested quantity exceeds the remaining allocation." });
      }
      const orderValue = quantity * campaign.booking_price_pkr;
      const deposit = Math.round((orderValue * campaign.deposit_percent) / 100);
      const bookingId = id();
      const reference = nextRef(db, "PB");
      db.prepare(`INSERT INTO pre_bookings (id, reference, campaign_id, farmer_id, quantity, unit_price_pkr, order_value_pkr, deposit_pkr, balance_pkr, payment_reference, payment_status, booking_status, supplier_confirmed, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        bookingId, reference, campaign.id, session.farmer_id, quantity, campaign.booking_price_pkr, orderValue, deposit, orderValue - deposit, null, "unpaid", "submitted", 0, now(),
      );
      if (remaining - quantity <= 0) {
        db.prepare("UPDATE import_campaigns SET status = 'fully_reserved' WHERE id = ?").run(campaign.id);
      }
      audit(db, session.farmer_id, "booking_submitted", "pre_booking", bookingId, reference);
      notifyFarmer(db, session.farmer_id, "Reservation submitted", `Booking ${reference} was submitted. It is not confirmed until payment verification and supplier confirmation.`, "booking");
      db.exec("COMMIT");
      return reply(json, res, 201, { booking: bookingRow(db, db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(bookingId)) });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const paymentMatch = pathname.match(/^\/api\/farm-club\/bookings\/([a-z0-9]+)\/payment$/);
  if (req.method === "POST" && paymentMatch) {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const body = await readBody(req);
    const booking = db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(paymentMatch[1]);
    if (!booking || booking.farmer_id !== session.farmer_id) return reply(json, res, 404, { error: "Booking not found." });
    if (["cancelled", "refunded", "confirmed"].includes(booking.booking_status)) {
      return reply(json, res, 409, { error: "This booking cannot accept a new payment reference." });
    }
    const reference = String(body.paymentReference || "").trim();
    if (!reference) return reply(json, res, 422, { error: "Bank transfer reference is required." });
    db.prepare("UPDATE pre_bookings SET payment_reference = ?, payment_status = 'submitted' WHERE id = ?").run(reference.slice(0, 80), booking.id);
    audit(db, session.farmer_id, "payment_reference_submitted", "pre_booking", booking.id, reference.slice(0, 80));
    return reply(json, res, 200, { booking: bookingRow(db, db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(booking.id)) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/collective/reservations") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const farmer = farmerRecord(db, session.farmer_id);
    if (!canBookAsMember(farmer, false)) {
      return reply(json, res, 403, { error: "Synergy must verify your farm before a collective reservation can be submitted." });
    }
    const body = await readBody(req);
    const campaign = db.prepare("SELECT * FROM collective_campaigns WHERE id = ?").get(body.campaignId);
    if (!campaign || !campaign.regulatory_approved) return reply(json, res, 403, { error: "This collective campaign is not open." });
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(campaign.product_id);
    if (product?.regulatory_status !== "approved") return reply(json, res, 403, { error: "This collective campaign is not open." });
    if (campaign.status !== "open") return reply(json, res, 409, { error: "This collective campaign is not open." });
    if (campaign.booking_deadline && new Date(campaign.booking_deadline).getTime() < Date.now()) {
      return reply(json, res, 409, { error: "The collective booking deadline has passed." });
    }
    const quantity = money(body.quantity);
    if (quantity < 1) return reply(json, res, 422, { error: "Enter a reservation quantity." });
    const reservationId = id();
    db.prepare("INSERT INTO collective_reservations (id, campaign_id, farmer_id, quantity, verified, status, created_at) VALUES (?, ?, ?, ?, 0, 'submitted', ?)").run(
      reservationId, campaign.id, session.farmer_id, quantity, now(),
    );
    audit(db, session.farmer_id, "collective_reservation_submitted", "collective_reservation", reservationId, String(quantity));
    return reply(json, res, 201, { reservation: db.prepare("SELECT * FROM collective_reservations WHERE id = ?").get(reservationId) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/me/commercial") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const bookings = db.prepare("SELECT * FROM pre_bookings WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id).map((row) => bookingRow(db, row));
    const reservations = db.prepare("SELECT * FROM collective_reservations WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id);
    const advance = db.prepare("SELECT * FROM customer_advances WHERE farmer_id = ?").get(session.farmer_id) || { balance_pkr: 0, promo_credit_pkr: 0 };
    const transactions = db.prepare("SELECT * FROM advance_transactions WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id);
    return reply(json, res, 200, {
      bookings,
      reservations,
      advance: { balancePkr: advance.balance_pkr, promoCreditPkr: advance.promo_credit_pkr },
      transactions,
    });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/me/advance") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const body = await readBody(req);
    const amount = money(body.amountPkr);
    const reference = String(body.reference || "").trim();
    if (amount < 1) return reply(json, res, 422, { error: "Enter an advance amount." });
    if (!reference) return reply(json, res, 422, { error: "Bank transfer reference is required." });
    const txId = id();
    const publicRef = nextRef(db, "AT");
    db.prepare("INSERT INTO advance_transactions (id, public_ref, farmer_id, kind, amount_pkr, reference, status, notes, created_at) VALUES (?, ?, ?, 'advance_received', ?, ?, 'pending', ?, ?)").run(
      txId, publicRef, session.farmer_id, amount, reference.slice(0, 80), "Purchasing advance pending finance verification. This is not an investment or wallet.", now(),
    );
    audit(db, session.farmer_id, "advance_submitted", "advance_transaction", txId, publicRef);
    return reply(json, res, 201, { transaction: db.prepare("SELECT * FROM advance_transactions WHERE id = ?").get(txId) });
  }

  const adminToken = parseCookies(req).sfc_admin;
  const adminSession = adminToken ? db.prepare("SELECT * FROM sessions WHERE token = ? AND role = 'admin'").get(adminToken) : null;
  if (!pathname.startsWith("/api/farm-club/admin/")) return false;
  if (!adminSession) return reply(json, res, 401, { error: "Administrator sign-in required." });

  if (req.method === "GET" && pathname === "/api/farm-club/admin/products") {
    return reply(json, res, 200, { products: db.prepare("SELECT * FROM products ORDER BY created_at DESC").all().map(productRow) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/products") {
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    if (!name) return reply(json, res, 422, { error: "Product name is required." });
    const productId = id();
    db.prepare(`INSERT INTO products (id, name, manufacturer_name, country_of_origin, pack_size, description, image_path, category, regulatory_status, availability, unit_price_pkr, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      productId,
      name,
      String(body.manufacturerName || "").trim(),
      String(body.countryOfOrigin || "").trim(),
      String(body.packSize || "").trim(),
      String(body.description || "").trim(),
      body.imagePath || null,
      PRODUCT_CATEGORIES.includes(body.category) ? body.category : null,
      ["pending", "approved", "rejected"].includes(body.regulatoryStatus) ? body.regulatoryStatus : "pending",
      body.availability === "available" ? "available" : "unavailable",
      body.unitPricePkr == null || body.unitPricePkr === "" ? null : money(body.unitPricePkr),
      now(),
    );
    audit(db, "admin", "product_created", "product", productId, name);
    return reply(json, res, 201, { product: productRow(db.prepare("SELECT * FROM products WHERE id = ?").get(productId)) });
  }

  const productMatch = pathname.match(/^\/api\/farm-club\/admin\/products\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && productMatch) {
    const body = await readBody(req);
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(productMatch[1]);
    if (!product) return reply(json, res, 404, { error: "Product not found." });
    db.prepare("UPDATE products SET name = ?, manufacturer_name = ?, country_of_origin = ?, pack_size = ?, description = ?, image_path = ?, category = ?, regulatory_status = ?, availability = ?, unit_price_pkr = ? WHERE id = ?").run(
      body.name || product.name,
      body.manufacturerName || product.manufacturer_name,
      body.countryOfOrigin || product.country_of_origin,
      body.packSize || product.pack_size,
      body.description || product.description,
      body.imagePath ?? product.image_path,
      body.category == null || body.category === "" ? product.category : (PRODUCT_CATEGORIES.includes(body.category) ? body.category : product.category),
      body.regulatoryStatus || product.regulatory_status,
      body.availability || product.availability,
      !Object.prototype.hasOwnProperty.call(body, "unitPricePkr") ? product.unit_price_pkr : (body.unitPricePkr == null || body.unitPricePkr === "" ? null : money(body.unitPricePkr)),
      product.id,
    );
    audit(db, "admin", "product_updated", "product", product.id, body.regulatoryStatus || product.regulatory_status);
    return reply(json, res, 200, { product: productRow(db.prepare("SELECT * FROM products WHERE id = ?").get(product.id)) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/campaigns") {
    return reply(json, res, 200, { campaigns: db.prepare("SELECT * FROM import_campaigns ORDER BY created_at DESC").all().map((row) => campaignRow(db, row)) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/campaigns") {
    const body = await readBody(req);
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(body.productId);
    if (!product) return reply(json, res, 404, { error: "Product not found." });
    const status = CAMPAIGN_STATUSES.includes(body.status) ? body.status : "draft";
    const approved = Boolean(body.regulatoryApproved);
    if (["upcoming", "open"].includes(status) && (product.regulatory_status !== "approved" || !approved)) {
      return reply(json, res, 422, { error: "A campaign cannot be published until product and import regulatory checks are approved." });
    }
    if (money(body.allocationQty) < 1) return reply(json, res, 422, { error: "Allocation quantity must be at least 1." });
    if (money(body.bookingPricePkr) < 1) return reply(json, res, 422, { error: "Booking price must be a whole rupee amount." });
    const campaignId = id();
    db.prepare(`INSERT INTO import_campaigns (id, product_id, campaign_type, status, allocation_qty, min_order_qty, booking_price_pkr, currency, deposit_percent, booking_opens_at, booking_deadline, delivery_estimate, campaign_terms, refund_terms, regulatory_approved, member_first, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      campaignId,
      product.id,
      body.campaignType === "drop" ? "drop" : "prebook",
      status,
      money(body.allocationQty),
      money(body.minOrderQty) || 1,
      money(body.bookingPricePkr),
      body.currency || "PKR",
      money(body.depositPercent),
      body.bookingOpensAt || null,
      String(body.bookingDeadline || ""),
      String(body.deliveryEstimate || ""),
      String(body.campaignTerms || "Reservation is confirmed only after payment verification and supplier confirmation."),
      String(body.refundTerms || "Refunds require finance approval."),
      approved ? 1 : 0,
      body.memberFirst ? 1 : 0,
      now(),
    );
    audit(db, "admin", "campaign_created", "import_campaign", campaignId, status);
    return reply(json, res, 201, { campaign: campaignRow(db, db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(campaignId)) });
  }

  const campaignMatch = pathname.match(/^\/api\/farm-club\/admin\/campaigns\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && campaignMatch) {
    const body = await readBody(req);
    const campaign = db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(campaignMatch[1]);
    if (!campaign) return reply(json, res, 404, { error: "Campaign not found." });
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(campaign.product_id);
    const status = body.status || campaign.status;
    const approved = body.regulatoryApproved == null ? campaign.regulatory_approved : (body.regulatoryApproved ? 1 : 0);
    if (["upcoming", "open"].includes(status) && (product.regulatory_status !== "approved" || !approved)) {
      return reply(json, res, 422, { error: "A campaign cannot be published until product and import regulatory checks are approved." });
    }
    const allocation = body.allocationQty == null ? campaign.allocation_qty : money(body.allocationQty);
    const minOrder = body.minOrderQty == null ? campaign.min_order_qty : money(body.minOrderQty);
    const price = body.bookingPricePkr == null ? campaign.booking_price_pkr : money(body.bookingPricePkr);
    const deposit = body.depositPercent == null ? campaign.deposit_percent : money(body.depositPercent);
    const reserved = reservedQty(db, campaign.id);
    if (allocation < 1 || minOrder < 1 || price < 1 || deposit < 0 || deposit > 100) {
      return reply(json, res, 422, { error: "Enter a valid allocation, minimum order, booking price and deposit." });
    }
    if (allocation < reserved) {
      return reply(json, res, 422, { error: "Allocation cannot be lower than the quantity already reserved." });
    }
    if (minOrder > allocation) {
      return reply(json, res, 422, { error: "Minimum order cannot be higher than the campaign allocation." });
    }
    const campaignType = body.campaignType === "drop" || (body.campaignType == null && campaign.campaign_type === "drop") ? "drop" : "prebook";
    db.prepare("UPDATE import_campaigns SET campaign_type = ?, status = ?, regulatory_approved = ?, allocation_qty = ?, min_order_qty = ?, deposit_percent = ?, booking_price_pkr = ?, booking_deadline = ?, delivery_estimate = ?, campaign_terms = ?, refund_terms = ?, member_first = ? WHERE id = ?").run(
      campaignType,
      status,
      approved,
      allocation,
      minOrder,
      deposit,
      price,
      body.bookingDeadline || campaign.booking_deadline,
      body.deliveryEstimate || campaign.delivery_estimate,
      body.campaignTerms || campaign.campaign_terms,
      body.refundTerms || campaign.refund_terms,
      body.memberFirst == null ? campaign.member_first : (body.memberFirst ? 1 : 0),
      campaign.id,
    );
    audit(db, "admin", "campaign_updated", "import_campaign", campaign.id, status);
    return reply(json, res, 200, { campaign: campaignRow(db, db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(campaign.id)) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/bookings") {
    return reply(json, res, 200, { bookings: db.prepare("SELECT * FROM pre_bookings ORDER BY created_at DESC").all().map((row) => bookingRow(db, row)) });
  }

  const bookingMatch = pathname.match(/^\/api\/farm-club\/admin\/bookings\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && bookingMatch) {
    const body = await readBody(req);
    const booking = db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(bookingMatch[1]);
    if (!booking) return reply(json, res, 404, { error: "Booking not found." });
    const campaign = db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(booking.campaign_id);
    let paymentStatus = booking.payment_status;
    let bookingStatus = booking.booking_status;
    let supplier = booking.supplier_confirmed;
    const quantity = body.quantity == null ? booking.quantity : money(body.quantity);
    const unitPrice = body.unitPricePkr == null ? booking.unit_price_pkr : money(body.unitPricePkr);
    const paymentReference = body.paymentReference == null ? booking.payment_reference : (String(body.paymentReference).trim().slice(0, 80) || null);
    if (["unpaid", "submitted", "verified"].includes(body.paymentStatus)) paymentStatus = body.paymentStatus;
    if (["submitted", "payment_verified", "confirmed", "cancelled", "refunded"].includes(body.bookingStatus)) bookingStatus = body.bookingStatus;
    if (body.supplierConfirmed != null) supplier = body.supplierConfirmed ? 1 : 0;
    if (quantity < 1 || unitPrice < 1) return reply(json, res, 422, { error: "Enter a valid booking quantity and unit price." });
    if (campaign && !["cancelled", "refunded"].includes(bookingStatus)) {
      let reserved = reservedQty(db, campaign.id);
      if (!["cancelled", "refunded"].includes(booking.booking_status)) reserved -= booking.quantity;
      if (quantity > Math.max(0, campaign.allocation_qty - reserved)) {
        return reply(json, res, 422, { error: "Requested quantity exceeds the remaining allocation." });
      }
    }
    const orderValue = quantity * unitPrice;
    const deposit = Math.round((orderValue * Number(campaign?.deposit_percent || 0)) / 100);
    if (body.verifyPayment) {
      paymentStatus = "verified";
      bookingStatus = "payment_verified";
    }
    if (body.confirmSupplier) {
      if (paymentStatus !== "verified") return reply(json, res, 422, { error: "Verify payment before supplier confirmation." });
      supplier = 1;
      bookingStatus = "confirmed";
    }
    if (body.cancel) bookingStatus = "cancelled";
    if (bookingStatus === "confirmed") {
      if (paymentStatus !== "verified") return reply(json, res, 422, { error: "Verify payment before supplier confirmation." });
      supplier = 1;
    }
    db.prepare("UPDATE pre_bookings SET quantity = ?, unit_price_pkr = ?, order_value_pkr = ?, deposit_pkr = ?, balance_pkr = ?, payment_reference = ?, payment_status = ?, booking_status = ?, supplier_confirmed = ? WHERE id = ?")
      .run(quantity, unitPrice, orderValue, deposit, orderValue - deposit, paymentReference, paymentStatus, bookingStatus, supplier, booking.id);
    if (campaign) {
      const reservedAfter = reservedQty(db, campaign.id);
      if (campaign.status === "fully_reserved" && reservedAfter < campaign.allocation_qty) {
        db.prepare("UPDATE import_campaigns SET status = 'open' WHERE id = ?").run(campaign.id);
      }
      if (["open", "upcoming"].includes(campaign.status) && reservedAfter >= campaign.allocation_qty) {
        db.prepare("UPDATE import_campaigns SET status = 'fully_reserved' WHERE id = ?").run(campaign.id);
      }
    }
    audit(db, "admin", "booking_updated", "pre_booking", booking.id, bookingStatus);
    const updated = db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(booking.id);
    if (body.verifyPayment || (paymentStatus === "verified" && booking.payment_status !== "verified" && bookingStatus !== "confirmed")) {
      notifyFarmer(db, booking.farmer_id, "Payment verified", `Finance verified payment for booking ${booking.reference}. Supplier confirmation is still required.`, "booking");
    }
    if (body.confirmSupplier || (bookingStatus === "confirmed" && booking.booking_status !== "confirmed")) {
      notifyFarmer(db, booking.farmer_id, "Booking confirmed", `Booking ${booking.reference} is confirmed after payment verification and supplier confirmation.`, "booking");
      createPendingPurchaseReward(db, updated);
    }
    if (body.cancel || (bookingStatus === "cancelled" && booking.booking_status !== "cancelled")) {
      notifyFarmer(db, booking.farmer_id, "Booking cancelled", `Booking ${booking.reference} was cancelled.`, "booking");
    }
    return reply(json, res, 200, { booking: bookingRow(db, updated) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/collective") {
    return reply(json, res, 200, {
      campaigns: db.prepare("SELECT * FROM collective_campaigns ORDER BY created_at DESC").all().map((row) => collectiveRow(db, row)),
      reservations: db.prepare("SELECT * FROM collective_reservations ORDER BY created_at DESC").all(),
    });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/collective") {
    const body = await readBody(req);
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(body.productId);
    if (!product) return reply(json, res, 404, { error: "Product not found." });
    const approved = Boolean(body.regulatoryApproved);
    const status = body.status || "draft";
    if (status === "open" && (product.regulatory_status !== "approved" || !approved)) {
      return reply(json, res, 422, { error: "A collective campaign cannot open until regulatory checks are approved." });
    }
    const campaignId = id();
    db.prepare(`INSERT INTO collective_campaigns (id, product_id, status, target_qty, min_group_qty, proposed_price_pkr, final_price_pkr, booking_deadline, next_steps, refund_terms, regulatory_approved, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      campaignId, product.id, status, money(body.targetQty), money(body.minGroupQty), money(body.proposedPricePkr), body.finalPricePkr == null ? null : money(body.finalPricePkr),
      String(body.bookingDeadline || ""), String(body.nextSteps || "If the minimum quantity is not reached, Synergy will publish the approved next steps and refund terms."),
      String(body.refundTerms || "Refunds require finance approval."), approved ? 1 : 0, now(),
    );
    audit(db, "admin", "collective_created", "collective_campaign", campaignId, status);
    return reply(json, res, 201, { campaign: collectiveRow(db, db.prepare("SELECT * FROM collective_campaigns WHERE id = ?").get(campaignId)) });
  }

  const collectiveMatch = pathname.match(/^\/api\/farm-club\/admin\/collective\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && collectiveMatch) {
    const body = await readBody(req);
    const campaign = db.prepare("SELECT * FROM collective_campaigns WHERE id = ?").get(collectiveMatch[1]);
    if (!campaign) return reply(json, res, 404, { error: "Campaign not found." });
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(campaign.product_id);
    const status = body.status || campaign.status;
    const approved = body.regulatoryApproved == null ? campaign.regulatory_approved : (body.regulatoryApproved ? 1 : 0);
    if (status === "open" && (product.regulatory_status !== "approved" || !approved)) {
      return reply(json, res, 422, { error: "A collective campaign cannot open until regulatory checks are approved." });
    }
    const targetQty = body.targetQty == null ? campaign.target_qty : money(body.targetQty);
    const minGroupQty = body.minGroupQty == null ? campaign.min_group_qty : money(body.minGroupQty);
    const proposedPrice = body.proposedPricePkr == null ? campaign.proposed_price_pkr : money(body.proposedPricePkr);
    if (targetQty < 1 || minGroupQty < 1 || proposedPrice < 1) {
      return reply(json, res, 422, { error: "Enter a valid target quantity, minimum group quantity and proposed price." });
    }
    if (minGroupQty > targetQty) return reply(json, res, 422, { error: "Minimum group quantity cannot be higher than the target quantity." });
    const finalPrice = Object.prototype.hasOwnProperty.call(body, "finalPricePkr")
      ? (body.finalPricePkr == null || body.finalPricePkr === "" ? null : money(body.finalPricePkr))
      : campaign.final_price_pkr;
    db.prepare("UPDATE collective_campaigns SET status = ?, target_qty = ?, min_group_qty = ?, proposed_price_pkr = ?, final_price_pkr = ?, booking_deadline = ?, next_steps = ?, refund_terms = ?, regulatory_approved = ? WHERE id = ?").run(
      status,
      targetQty,
      minGroupQty,
      proposedPrice,
      finalPrice,
      body.bookingDeadline || campaign.booking_deadline,
      body.nextSteps || campaign.next_steps,
      body.refundTerms || campaign.refund_terms,
      approved,
      campaign.id,
    );
    audit(db, "admin", "collective_updated", "collective_campaign", campaign.id, status);
    return reply(json, res, 200, { campaign: collectiveRow(db, db.prepare("SELECT * FROM collective_campaigns WHERE id = ?").get(campaign.id)) });
  }

  const reservationMatch = pathname.match(/^\/api\/farm-club\/admin\/collective\/reservations\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && reservationMatch) {
    const body = await readBody(req);
    const reservation = db.prepare("SELECT * FROM collective_reservations WHERE id = ?").get(reservationMatch[1]);
    if (!reservation) return reply(json, res, 404, { error: "Reservation not found." });
    const quantity = body.quantity == null ? reservation.quantity : money(body.quantity);
    if (quantity < 1) return reply(json, res, 422, { error: "Enter a valid reservation quantity." });
    const verified = body.verified == null ? reservation.verified : (body.verified ? 1 : 0);
    db.prepare("UPDATE collective_reservations SET quantity = ?, verified = ?, status = ? WHERE id = ?").run(quantity, verified, body.status || reservation.status, reservation.id);
    audit(db, "admin", "collective_reservation_updated", "collective_reservation", reservation.id, body.status || reservation.status);
    return reply(json, res, 200, { reservation: db.prepare("SELECT * FROM collective_reservations WHERE id = ?").get(reservation.id) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/advances") {
    return reply(json, res, 200, {
      transactions: db.prepare("SELECT * FROM advance_transactions ORDER BY created_at DESC").all(),
      accounts: db.prepare("SELECT * FROM customer_advances").all(),
      tiers: db.prepare("SELECT min_balance_pkr AS minBalancePkr, promo_credit_pkr AS promoCreditPkr FROM advance_tiers ORDER BY min_balance_pkr").all(),
    });
  }

  const advanceMatch = pathname.match(/^\/api\/farm-club\/admin\/advances\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && advanceMatch) {
    const body = await readBody(req);
    let tx = db.prepare("SELECT * FROM advance_transactions WHERE id = ?").get(advanceMatch[1]);
    if (!tx) return reply(json, res, 404, { error: "Transaction not found." });
    if (body.amountPkr != null || body.reference != null || body.notes != null) {
      if (tx.status !== "pending") return reply(json, res, 422, { error: "Only a pending advance can be edited. Verify or leave the recorded amount unchanged." });
      const amount = body.amountPkr == null ? tx.amount_pkr : money(body.amountPkr);
      if (amount < 1) return reply(json, res, 422, { error: "Enter a valid advance amount." });
      db.prepare("UPDATE advance_transactions SET amount_pkr = ?, reference = ?, notes = ? WHERE id = ?").run(
        amount,
        body.reference == null ? tx.reference : (String(body.reference).trim().slice(0, 80) || null),
        body.notes == null ? tx.notes : (String(body.notes).trim().slice(0, 200) || null),
        tx.id,
      );
      tx = db.prepare("SELECT * FROM advance_transactions WHERE id = ?").get(tx.id);
    }
    if (body.verify && tx.status === "pending" && tx.kind === "advance_received") {
      db.prepare("UPDATE advance_transactions SET status = 'verified' WHERE id = ?").run(tx.id);
      const account = db.prepare("SELECT * FROM customer_advances WHERE farmer_id = ?").get(tx.farmer_id) || { balance_pkr: 0, promo_credit_pkr: 0 };
      const balance = account.balance_pkr + tx.amount_pkr;
      db.prepare("INSERT INTO customer_advances (farmer_id, balance_pkr, promo_credit_pkr) VALUES (?, ?, ?) ON CONFLICT(farmer_id) DO UPDATE SET balance_pkr = excluded.balance_pkr").run(
        tx.farmer_id, balance, account.promo_credit_pkr,
      );
      audit(db, "admin", "advance_verified", "advance_transaction", tx.id, String(tx.amount_pkr));
    }
    if (body.approveCredit) {
      const account = db.prepare("SELECT * FROM customer_advances WHERE farmer_id = ?").get(tx.farmer_id);
      if (!account) return reply(json, res, 422, { error: "Verify the purchasing advance before approving promotional credit." });
      const tiers = db.prepare("SELECT min_balance_pkr AS minBalancePkr, promo_credit_pkr AS promoCreditPkr FROM advance_tiers").all();
      const credit = tiers.filter((tier) => account.balance_pkr >= tier.minBalancePkr).sort((a, b) => b.minBalancePkr - a.minBalancePkr)[0]?.promoCreditPkr || 0;
      db.prepare("UPDATE customer_advances SET promo_credit_pkr = ? WHERE farmer_id = ?").run(credit, tx.farmer_id);
      db.prepare("INSERT INTO advance_transactions (id, public_ref, farmer_id, kind, amount_pkr, reference, status, notes, created_at) VALUES (?, ?, ?, 'promo_credit', ?, ?, 'verified', ?, ?)").run(
        id(), nextRef(db, "AT"), tx.farmer_id, credit, tx.id, "Approved promotional purchasing credit. Not cash and not interest.", now(),
      );
      audit(db, "admin", "promo_credit_approved", "customer_advance", tx.farmer_id, String(credit));
    }
    return reply(json, res, 200, { transaction: db.prepare("SELECT * FROM advance_transactions WHERE id = ?").get(tx.id) });
  }

  if (req.method === "PATCH" && pathname === "/api/farm-club/admin/settings") {
    const body = await readBody(req);
    if (body.bankInstructions) {
      db.prepare("INSERT INTO settings (key, value) VALUES ('bank_instructions', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(body.bankInstructions));
    }
    return reply(json, res, 200, { success: true });
  }

  return false;
}
