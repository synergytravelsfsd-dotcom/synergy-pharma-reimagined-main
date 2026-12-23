import { DatabaseSync } from "node:sqlite";
import { ensureCommercialSchema, handleCommercialRequest } from "./farmClubCommercial.mjs";
import { ensureRetentionSchema, handleRetentionRequest, notifyFarmer } from "./farmClubRetention.mjs";
import { applyReferral, assignFarmerTerritory, authenticateStaff, canAccessAdminPath, ensureScaleSchema, handleScaleRequest, recordAnalyticsEvent } from "./farmClubScale.mjs";
import { ensureContentSchema, handleContentRequest } from "./farmClubContent.mjs";
import { ensureCreditSchema, handleCreditRequest } from "./farmClubCredit.mjs";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../data");
const DB_PATH = path.join(DATA_DIR, "farm-club.sqlite");

const DEFAULT_PLANS = [
  { id: "basic", name: "Farm Basic", price_pkr: 0, billing: "Free", summary: "Registration, announcements and selected group-buying access.", benefits: ["Farm registration", "Product announcements", "General agricultural health information", "Access to selected group buying campaigns", "Basic purchase history"] },
  { id: "plus", name: "Farm Plus", price_pkr: 5000, billing: "Rs 5,000 / year", summary: "Priority reservations and quarterly farm consultation.", benefits: ["All Basic benefits", "Priority imported product reservations", "Selected member-only commercial offers", "Quarterly farm consultation", "Access to technical webinars", "Farm purchasing records"] },
  { id: "professional", name: "Farm Professional", price_pkr: 15000, billing: "Rs 15,000 / year", summary: "Procurement planning, allocation priority and a dedicated account manager.", benefits: ["All Plus benefits", "Annual farm procurement planning", "Priority product allocation", "Dedicated account manager", "Enhanced technical support", "Invitations to special farm events"] },
  { id: "strategic", name: "Strategic Farm Partner", price_pkr: null, billing: "Negotiated", summary: "Individually negotiated purchasing arrangements for larger commercial farms.", benefits: ["Individually negotiated purchasing arrangements", "Annual procurement commitments", "Reserved supplier allocations where confirmed", "Dedicated commercial relationship", "Farm performance and procurement reviews"] },
];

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

function normalizePkMobile(input) {
  const digits = String(input || "").replace(/\D/g, "");
  if (!digits) return null;
  let national = digits;
  if (national.startsWith("92")) national = national.slice(2);
  if (national.startsWith("0")) national = national.slice(1);
  if (!/^3\d{9}$/.test(national)) return null;
  return `92${national}`;
}

function json(res, status, body, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  Object.entries(extraHeaders).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((part) => {
    const [k, ...rest] = part.trim().split("=");
    if (k) out[k] = decodeURIComponent(rest.join("="));
  });
  return out;
}

function cookie(name, value, maxAge = 60 * 60 * 24 * 14) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

let db;

function getDb() {
  if (db) return db;
  mkdirSync(DATA_DIR, { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec(`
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
  `);
  ensureCommercialSchema(db);
  ensureRetentionSchema(db);
  ensureScaleSchema(db);
  ensureContentSchema(db);
  ensureCreditSchema(db);
  const count = db.prepare("SELECT COUNT(*) AS c FROM plans").get().c;
  if (!count) {
    const insert = db.prepare("INSERT INTO plans (id, name, price_pkr, billing, summary, benefits) VALUES (?, ?, ?, ?, ?, ?)");
    for (const plan of DEFAULT_PLANS) {
      insert.run(plan.id, plan.name, plan.price_pkr, plan.billing, plan.summary, JSON.stringify(plan.benefits));
    }
  }
  return db;
}

function publicFarmer(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return {
    ...rest,
    existing_customer: Boolean(row.existing_customer),
    consent_communications: Boolean(row.consent_communications),
  };
}

function planRow(row) {
  return {
    id: row.id,
    name: row.name,
    pricePkr: row.price_pkr,
    billing: row.billing,
    summary: row.summary,
    benefits: JSON.parse(row.benefits),
  };
}

function nextMembershipNumber(database) {
  const year = new Date().getFullYear();
  const prefix = `SFC-${year}-`;
  const row = database.prepare("SELECT membership_number FROM farmers WHERE membership_number LIKE ? ORDER BY membership_number DESC LIMIT 1").get(`${prefix}%`);
  const last = row ? Number(String(row.membership_number).slice(prefix.length)) : 0;
  return `${prefix}${String((Number.isFinite(last) ? last : 0) + 1).padStart(6, "0")}`;
}

function csvCell(value) {
  const text = String(value ?? "");
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function tooMany(database, ip, action, limit, windowMs) {
  const since = Date.now() - windowMs;
  database.prepare("DELETE FROM rate_limits WHERE created_at < ?").run(since);
  const count = database.prepare("SELECT COUNT(*) AS c FROM rate_limits WHERE ip = ? AND action = ? AND created_at >= ?").get(ip, action, since).c;
  if (count >= limit) return true;
  database.prepare("INSERT INTO rate_limits (ip, action, created_at) VALUES (?, ?, ?)").run(ip, action, Date.now());
  return false;
}

function currentSession(database, req) {
  const token = parseCookies(req).sfc_session;
  if (!token) return null;
  return database.prepare("SELECT * FROM sessions WHERE token = ?").get(token) || null;
}

function requireText(value, label, max = 200) {
  const text = String(value || "").trim();
  if (!text) throw new Error(`${label} is required.`);
  return text.slice(0, max);
}

export async function handleFarmClubRequest(req, res) {
  const database = getDb();
  const url = new URL(req.url, "http://localhost");
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  const ip = req.socket.remoteAddress || "local";

  try {
    if (req.method === "GET" && pathname === "/api/farm-club/plans") {
      const plans = database.prepare("SELECT * FROM plans").all().map(planRow);
      return json(res, 200, { plans });
    }

    if (req.method === "POST" && pathname === "/api/farm-club/register") {
      if (tooMany(database, ip, "register", 8, 60 * 60 * 1000)) {
        return json(res, 429, { error: "Too many registration attempts. Please try again later." });
      }
      const body = await readBody(req);
      if (body.website) return json(res, 400, { error: "Unable to submit this form." });
      const mobile = normalizePkMobile(body.mobile);
      const whatsapp = normalizePkMobile(body.whatsapp || body.mobile);
      if (!mobile) return json(res, 422, { error: "Enter a valid Pakistani mobile number." });
      if (!whatsapp) return json(res, 422, { error: "Enter a valid WhatsApp number." });
      if (!body.acceptedTerms) return json(res, 422, { error: "Please accept the Farm Club terms and privacy notice." });
      if (!body.password || String(body.password).length < 8) return json(res, 422, { error: "Password must be at least 8 characters." });
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 422, { error: "Enter a valid email address." });
      const farmCategory = String(body.farmCategory || "");
      if (farmCategory !== "poultry" && farmCategory !== "dairy_livestock") {
        return json(res, 422, { error: "Select a farm category." });
      }
      if (farmCategory === "poultry") {
        requireText(body.poultryType, "Poultry type");
        requireText(body.birdCount, "Number of birds");
      }
      if (farmCategory === "dairy_livestock") {
        requireText(body.cattleCount, "Number of cattle");
        requireText(body.dairyOperation, "Dairy or breeding operation");
      }
      const existing = database.prepare("SELECT id FROM farmers WHERE mobile = ?").get(mobile);
      if (existing) return json(res, 409, { error: "This mobile number is already registered with Farm Club." });

      const requestedPlan = ["basic", "plus", "professional", "strategic"].includes(body.requestedPlanId) ? body.requestedPlanId : "basic";
      const membershipStatus = requestedPlan === "basic" ? "active" : "pending_payment";
      const id = randomBytes(12).toString("hex");
      const membershipNumber = nextMembershipNumber(database);
      const now = new Date().toISOString();
      database.prepare(`
        INSERT INTO farmers (
          id, membership_number, full_name, farm_name, mobile, whatsapp, email, password_hash,
          province, district, city, farm_address, farm_category, farm_capacity, purchasing_requirements,
          preferred_contact, existing_customer, poultry_type, bird_count, flock_cycles, integration_status,
          cattle_count, lactating_count, dairy_operation, requested_plan_id, membership_plan_id,
          membership_status, membership_expires_at, verification_status, consent_communications,
          accepted_terms, utm_source, utm_medium, utm_campaign, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        membershipNumber,
        requireText(body.fullName, "Full name"),
        requireText(body.farmName, "Farm name"),
        mobile,
        whatsapp,
        email,
        hashPassword(String(body.password)),
        requireText(body.province, "Province"),
        requireText(body.district, "District"),
        requireText(body.city, "City"),
        requireText(body.farmAddress, "Farm address", 400),
        requireText(body.farmCategory, "Farm category"),
        requireText(body.farmCapacity, "Farm capacity"),
        requireText(body.purchasingRequirements, "Purchasing requirements", 500),
        requireText(body.preferredContact, "Preferred communication method"),
        body.existingCustomer ? 1 : 0,
        body.poultryType || null,
        body.birdCount || null,
        body.flockCycles || null,
        body.integrationStatus || null,
        body.cattleCount || null,
        body.lactatingCount || null,
        body.dairyOperation || null,
        requestedPlan,
        "basic",
        membershipStatus,
        membershipStatus === "active" ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() : null,
        "pending",
        body.consentCommunications ? 1 : 0,
        1,
        body.utmSource || null,
        body.utmMedium || null,
        body.utmCampaign || null,
        now,
      );
      assignFarmerTerritory(database, id, String(body.province || ""), String(body.district || ""));
      const farmer = publicFarmer(database.prepare("SELECT * FROM farmers WHERE id = ?").get(id));
      applyReferral(database, farmer, body.referralCode);
      recordAnalyticsEvent(database, "registration", { path: "/farm-club/register", utmSource: body.utmSource, utmMedium: body.utmMedium, utmCampaign: body.utmCampaign });
      const token = randomBytes(24).toString("hex");
      database.prepare("INSERT INTO sessions (token, farmer_id, role, created_at) VALUES (?, ?, ?, ?)").run(token, id, "farmer", now);
      notifyFarmer(database, id, "Welcome to Farm Club", `Your membership number is ${membershipNumber}. Paid plans stay pending until payment is confirmed.`, "account");
      return json(res, 201, { membershipNumber, farmer }, { "Set-Cookie": cookie("sfc_session", token) });
    }

    if (req.method === "POST" && pathname === "/api/farm-club/login") {
      if (tooMany(database, ip, "login", 12, 15 * 60 * 1000)) {
        return json(res, 429, { error: "Too many login attempts. Please try again later." });
      }
      const body = await readBody(req);
      const mobile = normalizePkMobile(body.mobile);
      const farmer = mobile ? database.prepare("SELECT * FROM farmers WHERE mobile = ?").get(mobile) : null;
      if (!farmer || !verifyPassword(String(body.password || ""), farmer.password_hash)) {
        return json(res, 401, { error: "Mobile number or password is incorrect." });
      }
      const token = randomBytes(24).toString("hex");
      database.prepare("INSERT INTO sessions (token, farmer_id, role, created_at) VALUES (?, ?, ?, ?)").run(token, farmer.id, "farmer", new Date().toISOString());
      return json(res, 200, { farmer: publicFarmer(farmer) }, { "Set-Cookie": cookie("sfc_session", token) });
    }

    if (req.method === "POST" && pathname === "/api/farm-club/logout") {
      const session = currentSession(database, req);
      if (session) database.prepare("DELETE FROM sessions WHERE token = ?").run(session.token);
      return json(res, 200, { success: true }, { "Set-Cookie": cookie("sfc_session", "", 0) });
    }

    if (req.method === "GET" && pathname === "/api/farm-club/me") {
      const session = currentSession(database, req);
      if (!session?.farmer_id) return json(res, 401, { error: "Please sign in." });
      const farmer = publicFarmer(database.prepare("SELECT * FROM farmers WHERE id = ?").get(session.farmer_id));
      if (!farmer) return json(res, 401, { error: "Please sign in." });
      return json(res, 200, { farmer });
    }

    if (req.method === "POST" && pathname === "/api/farm-club/admin/login") {
      if (tooMany(database, ip, "admin_login", 8, 15 * 60 * 1000)) {
        return json(res, 429, { error: "Too many administrator login attempts. Please try again later." });
      }
      const body = await readBody(req);
      const user = process.env.FARM_CLUB_ADMIN_USER || "admin";
      const pass = process.env.FARM_CLUB_ADMIN_PASSWORD || "ChangeMe-FarmClub-2027";
      const staff = body.username === user && body.password === pass ? null : authenticateStaff(database, body.username, body.password);
      if (!(body.username === user && body.password === pass) && !staff) {
        return json(res, 401, { error: "Administrator credentials are incorrect." });
      }
      const token = randomBytes(24).toString("hex");
      const staffRole = staff ? staff.role : "super_administrator";
      database.prepare("INSERT INTO sessions (token, farmer_id, role, staff_role, created_at) VALUES (?, ?, ?, ?, ?)").run(token, staff ? staff.id : null, "admin", staffRole, new Date().toISOString());
      return json(res, 200, { admin: { username: staff ? staff.username : user, role: staffRole } }, { "Set-Cookie": cookie("sfc_admin", token) });
    }

    const adminToken = parseCookies(req).sfc_admin;
    const adminSession = adminToken ? database.prepare("SELECT * FROM sessions WHERE token = ? AND role = 'admin'").get(adminToken) : null;

    if (req.method === "GET" && pathname === "/api/farm-club/admin/me") {
      if (!adminSession) return json(res, 401, { error: "Administrator sign-in required." });
      return json(res, 200, { admin: { role: adminSession.staff_role || "super_administrator" } });
    }

    if (pathname.startsWith("/api/farm-club/admin/") && !adminSession) {
      return json(res, 401, { error: "Administrator sign-in required." });
    }

    if (adminSession && pathname.startsWith("/api/farm-club/admin/") && !canAccessAdminPath(adminSession.staff_role || "super_administrator", pathname, req.method)) {
      return json(res, 403, { error: "This staff role cannot use that Farm Club module." });
    }

    if (req.method === "GET" && pathname === "/api/farm-club/admin/farmers") {
      const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
      const category = String(url.searchParams.get("category") || "").trim();
      let farmers = database.prepare("SELECT * FROM farmers ORDER BY created_at DESC").all().map(publicFarmer);
      if (q) {
        farmers = farmers.filter((f) =>
          [f.full_name, f.farm_name, f.mobile, f.city, f.district, f.membership_number].join(" ").toLowerCase().includes(q),
        );
      }
      if (category) farmers = farmers.filter((f) => f.farm_category === category);
      return json(res, 200, { farmers });
    }

    const farmerMatch = pathname.match(/^\/api\/farm-club\/admin\/farmers\/([a-z0-9]+)$/);
    if (req.method === "PATCH" && farmerMatch) {
      const body = await readBody(req);
      const farmer = database.prepare("SELECT * FROM farmers WHERE id = ?").get(farmerMatch[1]);
      if (!farmer) return json(res, 404, { error: "Farmer not found." });
      const verification = body.verificationStatus || farmer.verification_status;
      const planId = body.membershipPlanId || farmer.membership_plan_id;
      let status = body.membershipStatus || farmer.membership_status;
      if (body.confirmPayment && planId !== "basic") status = "active";
      const expires = Object.prototype.hasOwnProperty.call(body, "membershipExpiresAt")
        ? (body.membershipExpiresAt || null)
        : (status === "active" && farmer.membership_status !== "active" ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() : farmer.membership_expires_at);
      const fullName = body.fullName != null ? String(body.fullName).trim() : farmer.full_name;
      const farmName = body.farmName != null ? String(body.farmName).trim() : farmer.farm_name;
      let mobile = farmer.mobile;
      if (body.mobile != null) {
        mobile = normalizePkMobile(body.mobile);
        if (!mobile) return json(res, 422, { error: "Enter a valid Pakistani mobile number." });
        const duplicate = database.prepare("SELECT id FROM farmers WHERE mobile = ? AND id != ?").get(mobile, farmer.id);
        if (duplicate) return json(res, 409, { error: "Another farm already uses this mobile number." });
      }
      if (!fullName || !farmName) return json(res, 422, { error: "Farmer name and farm name are required." });
      const category = body.farmCategory != null ? String(body.farmCategory) : farmer.farm_category;
      if (!["poultry", "dairy_livestock"].includes(category)) return json(res, 422, { error: "Select poultry or dairy / livestock." });
      database.prepare(`UPDATE farmers SET full_name = ?, farm_name = ?, mobile = ?, whatsapp = ?, email = ?, province = ?, district = ?, city = ?, farm_address = ?, farm_category = ?, farm_capacity = ?, purchasing_requirements = ?, preferred_contact = ?, requested_plan_id = ?, verification_status = ?, membership_plan_id = ?, membership_status = ?, membership_expires_at = ? WHERE id = ?`)
        .run(
          fullName,
          farmName,
          mobile,
          body.whatsapp != null ? (normalizePkMobile(body.whatsapp) || String(body.whatsapp).trim()) : farmer.whatsapp,
          body.email != null ? String(body.email).trim() : farmer.email,
          body.province != null ? String(body.province).trim() : farmer.province,
          body.district != null ? String(body.district).trim() : farmer.district,
          body.city != null ? String(body.city).trim() : farmer.city,
          body.farmAddress != null ? String(body.farmAddress).trim() : farmer.farm_address,
          category,
          body.farmCapacity != null ? String(body.farmCapacity).trim() : farmer.farm_capacity,
          body.purchasingRequirements != null ? String(body.purchasingRequirements).trim() : farmer.purchasing_requirements,
          body.preferredContact != null ? String(body.preferredContact).trim() : farmer.preferred_contact,
          body.requestedPlanId != null ? String(body.requestedPlanId).trim() : farmer.requested_plan_id,
          verification,
          planId,
          status,
          expires,
          farmer.id,
        );
      if (body.confirmPayment && planId !== "basic") {
        notifyFarmer(database, farmer.id, "Membership payment confirmed", "Your paid Farm Club membership is now active.", "renewal");
      }
      if (body.verificationStatus === "verified") {
        notifyFarmer(database, farmer.id, "Farm verified", "Synergy has verified your farm. You can now submit commercial reservations.", "account");
      }
      return json(res, 200, { farmer: publicFarmer(database.prepare("SELECT * FROM farmers WHERE id = ?").get(farmer.id)) });
    }

    if (req.method === "GET" && pathname === "/api/farm-club/admin/export") {
      const farmers = database.prepare("SELECT membership_number, full_name, farm_name, mobile, email, province, district, city, farm_category, membership_plan_id, membership_status, verification_status, created_at FROM farmers").all();
      const header = Object.keys(farmers[0] || { membership_number: "" }).join(",");
      const rows = farmers.map((f) => Object.values(f).map((v) => `"${csvCell(v).replace(/"/g, '""')}"`).join(","));
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=farm-club-farmers.csv");
      return res.end([header, ...rows].join("\n"));
    }

    if (req.method === "GET" && pathname === "/api/farm-club/admin/plans") {
      return json(res, 200, { plans: database.prepare("SELECT * FROM plans").all().map(planRow) });
    }

    const planMatch = pathname.match(/^\/api\/farm-club\/admin\/plans\/([a-z]+)$/);
    if (req.method === "PATCH" && planMatch) {
      const body = await readBody(req);
      const plan = database.prepare("SELECT * FROM plans WHERE id = ?").get(planMatch[1]);
      if (!plan) return json(res, 404, { error: "Plan not found." });
      const price = body.pricePkr === null || body.pricePkr === "" ? null : Number(body.pricePkr);
      const billing = body.billing || (price === 0 ? "Free" : price == null ? "Negotiated" : `Rs ${Number(price).toLocaleString("en-PK")} / year`);
      const name = String(body.name ?? plan.name).trim();
      if (!name) return json(res, 422, { error: "Plan name is required." });
      database.prepare("UPDATE plans SET name = ?, price_pkr = ?, billing = ?, summary = ? WHERE id = ?")
        .run(name, price, billing, body.summary || plan.summary, plan.id);
      return json(res, 200, { plan: planRow(database.prepare("SELECT * FROM plans WHERE id = ?").get(plan.id)) });
    }

    const handled = await handleCommercialRequest({
      req, res, db: database, pathname, url, json, readBody, currentSession, parseCookies,
    });
    if (handled) return;

    const retained = await handleRetentionRequest({
      req, res, db: database, pathname, json, readBody, currentSession, parseCookies,
    });
    if (retained) return;

    const scaled = await handleScaleRequest({
      req, res, db: database, pathname, url, json, readBody, currentSession, parseCookies,
    });
    if (scaled) return;

    const content = await handleContentRequest({
      req, res, db: database, pathname, json, readBody, currentSession, parseCookies,
    });
    if (content) return;

    const credit = await handleCreditRequest({
      req, res, db: database, pathname, url, json, readBody, currentSession, adminSession,
    });
    if (credit) return;

    return json(res, 404, { error: "Farm Club endpoint not found." });
  } catch (error) {
    return json(res, 422, { error: error.message || "Unable to process this request." });
  }
}

export function farmClubDevPlugin() {
  return {
    name: "farm-club-dev-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/farm-club")) return next();
        await handleFarmClubRequest(req, res);
      });
    },
  };
}

export function membershipFingerprint(mobile) {
  return createHash("sha256").update(String(mobile)).digest("hex").slice(0, 12);
}
