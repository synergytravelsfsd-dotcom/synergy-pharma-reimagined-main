import { randomBytes } from "node:crypto";

const RULE_IDS = ["qualifying_purchase", "repeat_order", "campaign_participation", "renewal", "referral"];

export function ensureRetentionSchema(db) {
  db.exec(`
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
  `);
  try { db.exec("ALTER TABLE pre_bookings ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'not_dispatched'"); } catch { /* exists */ }
  try { db.exec("ALTER TABLE products ADD COLUMN reward_eligible INTEGER NOT NULL DEFAULT 0"); } catch { /* exists */ }
  const count = db.prepare("SELECT COUNT(*) AS c FROM loyalty_rules").get().c;
  if (!count) {
    const insert = db.prepare("INSERT INTO loyalty_rules (id, label, percent, fixed_pkr, enabled, notes) VALUES (?, ?, ?, ?, 0, ?)");
    insert.run("qualifying_purchase", "Qualifying confirmed purchase", 0, 0, "Disabled until Synergy publishes an approved reward percentage.");
    insert.run("repeat_order", "Repeat confirmed order", 0, 0, "Disabled until Synergy publishes an approved reward percentage.");
    insert.run("campaign_participation", "Approved campaign participation", 0, 0, "Disabled until Synergy publishes an approved credit.");
    insert.run("renewal", "Farm Club renewal", 0, 0, "Disabled until Synergy publishes an approved renewal credit.");
    insert.run("referral", "Verified referral", 0, 0, "Disabled until Synergy publishes an approved referral credit.");
  }
}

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

function audit(db, actor, action, entity, entityId, details) {
  try {
    db.prepare("INSERT INTO audit_logs (id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      id(), actor, action, entity, entityId || null, details || null, now(),
    );
  } catch {
    // Audit table is created by the commercial schema.
  }
}

function nextRef(db, prefix) {
  const year = new Date().getFullYear();
  const like = `${prefix}-${year}-%`;
  const row = db.prepare("SELECT public_ref AS ref FROM loyalty_transactions WHERE public_ref LIKE ? ORDER BY public_ref DESC LIMIT 1").get(like);
  const last = row ? Number(String(row.ref).split("-").pop()) : 0;
  return `${prefix}-${year}-${String((Number.isFinite(last) ? last : 0) + 1).padStart(6, "0")}`;
}

export function notifyFarmer(db, farmerId, title, body, kind = "account") {
  if (!farmerId) return;
  db.prepare("INSERT INTO notifications (id, farmer_id, title, body, kind, read_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)").run(
    id(), farmerId, title, body, kind, now(),
  );
}

function accountRow(db, farmerId) {
  expireDueCredits(db, farmerId);
  return db.prepare("SELECT * FROM loyalty_accounts WHERE farmer_id = ?").get(farmerId) || {
    farmer_id: farmerId, balance_pkr: 0, earned_pkr: 0, redeemed_pkr: 0, expired_pkr: 0,
  };
}

function expireDueCredits(db, farmerId) {
  const due = db.prepare("SELECT * FROM loyalty_transactions WHERE farmer_id = ? AND kind = 'earned' AND status = 'approved' AND expires_at IS NOT NULL AND expires_at < ?").all(farmerId, now());
  for (const tx of due) {
    db.prepare("UPDATE loyalty_transactions SET status = 'expired' WHERE id = ?").run(tx.id);
    const account = db.prepare("SELECT * FROM loyalty_accounts WHERE farmer_id = ?").get(farmerId);
    if (!account) continue;
    const expired = Math.min(account.balance_pkr, tx.amount_pkr);
    db.prepare("UPDATE loyalty_accounts SET balance_pkr = ?, expired_pkr = ? WHERE farmer_id = ?").run(
      Math.max(0, account.balance_pkr - expired), account.expired_pkr + expired, farmerId,
    );
  }
}

function ensureAccount(db, farmerId) {
  db.prepare("INSERT INTO loyalty_accounts (farmer_id, balance_pkr, earned_pkr, redeemed_pkr, expired_pkr) VALUES (?, 0, 0, 0, 0) ON CONFLICT(farmer_id) DO NOTHING").run(farmerId);
}

export function createPendingPurchaseReward(db, booking) {
  if (!booking || booking.booking_status !== "confirmed") return null;
  const campaign = db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(booking.campaign_id);
  const product = campaign ? db.prepare("SELECT * FROM products WHERE id = ?").get(campaign.product_id) : null;
  if (!product || product.regulatory_status !== "approved" || !product.reward_eligible) return null;
  const prior = db.prepare("SELECT COUNT(*) AS c FROM pre_bookings WHERE farmer_id = ? AND booking_status = 'confirmed' AND id != ?").get(booking.farmer_id, booking.id).c;
  const ruleId = prior > 0 ? "repeat_order" : "qualifying_purchase";
  const rule = db.prepare("SELECT * FROM loyalty_rules WHERE id = ?").get(ruleId);
  if (!rule?.enabled) return null;
  const amount = Math.round((booking.order_value_pkr * Number(rule.percent || 0)) / 100) + money(rule.fixed_pkr);
  if (amount < 1) return null;
  const existing = db.prepare("SELECT id FROM loyalty_transactions WHERE farmer_id = ? AND source = ? AND kind = 'earned'").get(booking.farmer_id, booking.id);
  if (existing) return existing;
  const txId = id();
  db.prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'earned', ?, 'pending', ?, ?, NULL, ?)").run(
    txId, nextRef(db, "RW"), booking.farmer_id, amount, booking.id, "Pending admin approval. Reward credits are purchasing credits, not cash.", now(),
  );
  notifyFarmer(db, booking.farmer_id, "Reward pending approval", `A purchasing credit of Rs ${amount.toLocaleString("en-PK")} is awaiting Synergy approval for booking ${booking.reference}.`, "rewards");
  return { id: txId, amount };
}

function requireFarmer(db, currentSession, req, json, res) {
  const session = currentSession(db, req);
  if (!session?.farmer_id) {
    json(res, 401, { error: "Please sign in to continue." });
    return null;
  }
  return session;
}

function loyaltyPayload(db, farmerId) {
  const account = accountRow(db, farmerId);
  const transactions = db.prepare("SELECT * FROM loyalty_transactions WHERE farmer_id = ? ORDER BY created_at DESC").all(farmerId);
  return {
    balancePkr: account.balance_pkr,
    earnedPkr: account.earned_pkr,
    redeemedPkr: account.redeemed_pkr,
    expiredPkr: account.expired_pkr,
    transactions,
  };
}

function orderHistory(db, farmerId) {
  return db.prepare("SELECT * FROM pre_bookings WHERE farmer_id = ? ORDER BY created_at DESC").all(farmerId).map((row) => {
    const campaign = db.prepare("SELECT * FROM import_campaigns WHERE id = ?").get(row.campaign_id);
    const productName = campaign ? db.prepare("SELECT name FROM products WHERE id = ?").get(campaign.product_id)?.name : "";
    return {
      id: row.id,
      reference: row.reference,
      productName,
      quantity: row.quantity,
      orderValuePkr: row.order_value_pkr,
      depositPkr: row.deposit_pkr,
      balancePkr: row.balance_pkr,
      paymentStatus: row.payment_status,
      bookingStatus: row.booking_status,
      deliveryStatus: row.delivery_status || "not_dispatched",
      deliveryEstimate: campaign?.delivery_estimate || "",
      campaignStatus: campaign?.status || "",
      createdAt: row.created_at,
    };
  });
}

export async function handleRetentionRequest({ req, res, db, pathname, json, readBody, currentSession, parseCookies }) {
  if (req.method === "GET" && pathname === "/api/farm-club/rewards/public") {
    const rules = db.prepare("SELECT id, label, percent, fixed_pkr AS fixedPkr, notes FROM loyalty_rules WHERE enabled = 1").all();
    return reply(json, res, 200, { rules });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/me/retention") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const farmer = db.prepare("SELECT membership_plan_id, membership_status, membership_expires_at FROM farmers WHERE id = ?").get(session.farmer_id);
    const renewals = db.prepare("SELECT * FROM membership_renewals WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id);
    const notifications = db.prepare("SELECT * FROM notifications WHERE farmer_id = ? ORDER BY created_at DESC").all(session.farmer_id);
    return reply(json, res, 200, {
      membership: farmer,
      renewals,
      loyalty: loyaltyPayload(db, session.farmer_id),
      orders: orderHistory(db, session.farmer_id),
      notifications,
      unreadCount: notifications.filter((item) => !item.read_at).length,
    });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/me/renewals") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(session.farmer_id);
    const body = await readBody(req);
    const planId = ["basic", "plus", "professional", "strategic"].includes(body.planId) ? body.planId : farmer.membership_plan_id;
    const plan = db.prepare("SELECT * FROM plans WHERE id = ?").get(planId);
    if (!plan) return reply(json, res, 404, { error: "Membership plan not found." });
    const pending = db.prepare("SELECT id FROM membership_renewals WHERE farmer_id = ? AND status = 'pending_payment'").get(session.farmer_id);
    if (pending) return reply(json, res, 409, { error: "A renewal request is already pending." });
    const paid = planId !== "basic" && plan.price_pkr !== 0;
    const reference = String(body.paymentReference || "").trim();
    if (paid && !reference) return reply(json, res, 422, { error: "Bank transfer reference is required for a paid renewal." });
    const renewalId = id();
    const status = paid ? "pending_payment" : "pending_confirmation";
    db.prepare("INSERT INTO membership_renewals (id, farmer_id, plan_id, status, payment_reference, created_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, NULL)").run(
      renewalId, session.farmer_id, planId, status, reference || null, now(),
    );
    notifyFarmer(db, session.farmer_id, "Renewal request received", paid ? "Your paid renewal stays pending until finance confirms payment." : "Your Farm Basic renewal is awaiting Synergy confirmation.", "renewal");
    audit(db, session.farmer_id, "renewal_requested", "membership_renewal", renewalId, planId);
    return reply(json, res, 201, { renewal: db.prepare("SELECT * FROM membership_renewals WHERE id = ?").get(renewalId) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/me/rewards/redeem") {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const body = await readBody(req);
    const amount = money(body.amountPkr);
    const account = accountRow(db, session.farmer_id);
    const pending = db.prepare("SELECT COALESCE(SUM(amount_pkr), 0) AS s FROM loyalty_transactions WHERE farmer_id = ? AND kind = 'redeemed' AND status = 'pending'").get(session.farmer_id).s;
    if (amount < 1) return reply(json, res, 422, { error: "Enter a redemption amount." });
    if (amount > account.balance_pkr - pending) return reply(json, res, 422, { error: "Redemption exceeds the available reward balance." });
    const txId = id();
    db.prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'redeemed', ?, 'pending', NULL, ?, NULL, ?)").run(
      txId, nextRef(db, "RW"), session.farmer_id, amount, "Redemption pending admin approval. Credits are not cash.", now(),
    );
    notifyFarmer(db, session.farmer_id, "Redemption requested", `A reward redemption of Rs ${amount.toLocaleString("en-PK")} is awaiting approval.`, "rewards");
    return reply(json, res, 201, { transaction: db.prepare("SELECT * FROM loyalty_transactions WHERE id = ?").get(txId) });
  }

  const readMatch = pathname.match(/^\/api\/farm-club\/me\/notifications\/([a-z0-9]+)\/read$/);
  if (req.method === "POST" && readMatch) {
    const session = requireFarmer(db, currentSession, req, json, res);
    if (!session) return true;
    const note = db.prepare("SELECT * FROM notifications WHERE id = ?").get(readMatch[1]);
    if (!note || note.farmer_id !== session.farmer_id) return reply(json, res, 404, { error: "Notification not found." });
    db.prepare("UPDATE notifications SET read_at = ? WHERE id = ?").run(now(), note.id);
    return reply(json, res, 200, { success: true });
  }

  const adminToken = parseCookies(req).sfc_admin;
  const adminSession = adminToken ? db.prepare("SELECT * FROM sessions WHERE token = ? AND role = 'admin'").get(adminToken) : null;
  if (!pathname.startsWith("/api/farm-club/admin/")) return false;
  if (!adminSession) return reply(json, res, 401, { error: "Administrator sign-in required." });

  if (req.method === "GET" && pathname === "/api/farm-club/admin/loyalty") {
    return reply(json, res, 200, {
      rules: db.prepare("SELECT id, label, percent, fixed_pkr AS fixedPkr, enabled, notes FROM loyalty_rules").all(),
      transactions: db.prepare("SELECT * FROM loyalty_transactions ORDER BY created_at DESC").all(),
      accounts: db.prepare("SELECT * FROM loyalty_accounts").all(),
    });
  }

  const ruleMatch = pathname.match(/^\/api\/farm-club\/admin\/loyalty\/rules\/([a-z_]+)$/);
  if (req.method === "PATCH" && ruleMatch) {
    if (!RULE_IDS.includes(ruleMatch[1])) return reply(json, res, 404, { error: "Reward rule not found." });
    const body = await readBody(req);
    const rule = db.prepare("SELECT * FROM loyalty_rules WHERE id = ?").get(ruleMatch[1]);
    db.prepare("UPDATE loyalty_rules SET percent = ?, fixed_pkr = ?, enabled = ?, notes = ? WHERE id = ?").run(
      body.percent == null ? rule.percent : Number(body.percent),
      body.fixedPkr == null ? rule.fixed_pkr : money(body.fixedPkr),
      body.enabled == null ? rule.enabled : (body.enabled ? 1 : 0),
      body.notes == null ? rule.notes : String(body.notes),
      rule.id,
    );
    audit(db, "admin", "loyalty_rule_updated", "loyalty_rule", rule.id, String(body.enabled));
    return reply(json, res, 200, { rule: db.prepare("SELECT id, label, percent, fixed_pkr AS fixedPkr, enabled, notes FROM loyalty_rules WHERE id = ?").get(rule.id) });
  }

  const loyaltyMatch = pathname.match(/^\/api\/farm-club\/admin\/loyalty\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && loyaltyMatch) {
    const body = await readBody(req);
    let tx = db.prepare("SELECT * FROM loyalty_transactions WHERE id = ?").get(loyaltyMatch[1]);
    if (!tx) return reply(json, res, 404, { error: "Reward transaction not found." });
    if ((body.amountPkr != null || body.notes != null) && tx.status === "pending") {
      const amount = body.amountPkr == null ? tx.amount_pkr : money(body.amountPkr);
      if (amount < 1) return reply(json, res, 422, { error: "Enter a valid reward amount." });
      db.prepare("UPDATE loyalty_transactions SET amount_pkr = ?, notes = ? WHERE id = ?").run(
        amount,
        body.notes == null ? tx.notes : (String(body.notes).trim().slice(0, 200) || null),
        tx.id,
      );
      tx = db.prepare("SELECT * FROM loyalty_transactions WHERE id = ?").get(tx.id);
    }
    if (body.approve && tx.status === "pending" && tx.kind === "earned") {
      ensureAccount(db, tx.farmer_id);
      db.prepare("UPDATE loyalty_transactions SET status = 'approved', expires_at = ? WHERE id = ?").run(body.expiresAt || null, tx.id);
      const account = accountRow(db, tx.farmer_id);
      db.prepare("UPDATE loyalty_accounts SET balance_pkr = ?, earned_pkr = ? WHERE farmer_id = ?").run(account.balance_pkr + tx.amount_pkr, account.earned_pkr + tx.amount_pkr, tx.farmer_id);
      notifyFarmer(db, tx.farmer_id, "Reward approved", `Rs ${tx.amount_pkr.toLocaleString("en-PK")} purchasing credit is now available.`, "rewards");
      audit(db, "admin", "loyalty_approved", "loyalty_transaction", tx.id, String(tx.amount_pkr));
    }
    if (body.approve && tx.status === "pending" && tx.kind === "redeemed") {
      const account = accountRow(db, tx.farmer_id);
      if (tx.amount_pkr > account.balance_pkr) return reply(json, res, 422, { error: "Redemption exceeds the available reward balance." });
      db.prepare("UPDATE loyalty_transactions SET status = 'approved' WHERE id = ?").run(tx.id);
      db.prepare("UPDATE loyalty_accounts SET balance_pkr = ?, redeemed_pkr = ? WHERE farmer_id = ?").run(account.balance_pkr - tx.amount_pkr, account.redeemed_pkr + tx.amount_pkr, tx.farmer_id);
      notifyFarmer(db, tx.farmer_id, "Redemption approved", `Rs ${tx.amount_pkr.toLocaleString("en-PK")} reward credit was redeemed.`, "rewards");
      audit(db, "admin", "loyalty_redeemed", "loyalty_transaction", tx.id, String(tx.amount_pkr));
    }
    if (body.reject && tx.status === "pending") {
      db.prepare("UPDATE loyalty_transactions SET status = 'rejected' WHERE id = ?").run(tx.id);
      notifyFarmer(db, tx.farmer_id, "Reward request declined", "Synergy did not approve this reward transaction.", "rewards");
    }
    if (body.adjust) {
      const amount = money(body.amountPkr);
      if (!amount) return reply(json, res, 422, { error: "Enter an adjustment amount." });
      ensureAccount(db, tx.farmer_id);
      const account = accountRow(db, tx.farmer_id);
      const nextBalance = account.balance_pkr + amount;
      if (nextBalance < 0) return reply(json, res, 422, { error: "Adjustment would make the reward balance negative." });
      db.prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'adjusted', ?, 'approved', ?, ?, NULL, ?)").run(
        id(), nextRef(db, "RW"), tx.farmer_id, amount, tx.id, String(body.notes || "Administrative adjustment"), now(),
      );
      db.prepare("UPDATE loyalty_accounts SET balance_pkr = ? WHERE farmer_id = ?").run(nextBalance, tx.farmer_id);
      audit(db, "admin", "loyalty_adjusted", "loyalty_account", tx.farmer_id, String(amount));
    }
    return reply(json, res, 200, { transaction: db.prepare("SELECT * FROM loyalty_transactions WHERE id = ?").get(tx.id) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/loyalty/adjust") {
    const body = await readBody(req);
    const farmer = db.prepare("SELECT id FROM farmers WHERE id = ?").get(body.farmerId);
    if (!farmer) return reply(json, res, 404, { error: "Farmer not found." });
    const amount = money(body.amountPkr);
    if (!amount) return reply(json, res, 422, { error: "Enter an adjustment amount." });
    ensureAccount(db, farmer.id);
    const account = accountRow(db, farmer.id);
    const nextBalance = account.balance_pkr + amount;
    if (nextBalance < 0) return reply(json, res, 422, { error: "Adjustment would make the reward balance negative." });
    const txId = id();
    db.prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'adjusted', ?, 'approved', NULL, ?, NULL, ?)").run(
      txId, nextRef(db, "RW"), farmer.id, amount, String(body.notes || "Administrative adjustment"), now(),
    );
    db.prepare("UPDATE loyalty_accounts SET balance_pkr = ? WHERE farmer_id = ?").run(nextBalance, farmer.id);
    notifyFarmer(db, farmer.id, "Reward balance adjusted", "Synergy recorded an authorised reward adjustment on your account.", "rewards");
    audit(db, "admin", "loyalty_adjusted", "loyalty_account", farmer.id, String(amount));
    return reply(json, res, 201, { transaction: db.prepare("SELECT * FROM loyalty_transactions WHERE id = ?").get(txId) });
  }

  if (req.method === "GET" && pathname === "/api/farm-club/admin/renewals") {
    return reply(json, res, 200, { renewals: db.prepare("SELECT * FROM membership_renewals ORDER BY created_at DESC").all() });
  }

  const renewalMatch = pathname.match(/^\/api\/farm-club\/admin\/renewals\/([a-z0-9]+)$/);
  if (req.method === "PATCH" && renewalMatch) {
    const body = await readBody(req);
    let renewal = db.prepare("SELECT * FROM membership_renewals WHERE id = ?").get(renewalMatch[1]);
    if (!renewal) return reply(json, res, 404, { error: "Renewal not found." });
    if (body.planId != null || body.paymentReference != null || body.status != null) {
      const planId = body.planId != null ? String(body.planId).trim() : renewal.plan_id;
      if (!db.prepare("SELECT id FROM plans WHERE id = ?").get(planId)) return reply(json, res, 422, { error: "Select a valid membership plan." });
      const status = ["pending_payment", "pending_confirmation", "confirmed", "rejected"].includes(body.status) ? body.status : renewal.status;
      db.prepare("UPDATE membership_renewals SET plan_id = ?, payment_reference = ?, status = ? WHERE id = ?").run(
        planId,
        body.paymentReference == null ? renewal.payment_reference : (String(body.paymentReference).trim().slice(0, 80) || null),
        status,
        renewal.id,
      );
      renewal = db.prepare("SELECT * FROM membership_renewals WHERE id = ?").get(renewal.id);
    }
    if (body.confirm) {
      if (renewal.status === "pending_payment" && !renewal.payment_reference) {
        return reply(json, res, 422, { error: "A paid renewal needs a bank reference before confirmation." });
      }
      const farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(renewal.farmer_id);
      const current = farmer.membership_expires_at ? new Date(farmer.membership_expires_at) : null;
      const start = current && current.getTime() > Date.now() ? current : new Date();
      const expires = new Date(start.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare("UPDATE farmers SET membership_plan_id = ?, membership_status = 'active', membership_expires_at = ? WHERE id = ?").run(renewal.plan_id, expires, farmer.id);
      db.prepare("UPDATE membership_renewals SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(now(), renewal.id);
      notifyFarmer(db, farmer.id, "Membership renewed", `Your Farm Club membership is active until ${new Date(expires).toLocaleDateString("en-PK")}.`, "renewal");
      const rule = db.prepare("SELECT * FROM loyalty_rules WHERE id = 'renewal'").get();
      if (rule?.enabled) {
        const amount = money(rule.fixed_pkr) + Math.round(((db.prepare("SELECT price_pkr FROM plans WHERE id = ?").get(renewal.plan_id)?.price_pkr || 0) * Number(rule.percent || 0)) / 100);
        if (amount > 0) {
          db.prepare("INSERT INTO loyalty_transactions (id, public_ref, farmer_id, kind, amount_pkr, status, source, notes, expires_at, created_at) VALUES (?, ?, ?, 'earned', ?, 'pending', ?, ?, NULL, ?)").run(
            id(), nextRef(db, "RW"), farmer.id, amount, renewal.id, "Renewal reward pending admin approval.", now(),
          );
        }
      }
      audit(db, "admin", "renewal_confirmed", "membership_renewal", renewal.id, renewal.plan_id);
    }
    if (body.reject) {
      db.prepare("UPDATE membership_renewals SET status = 'rejected' WHERE id = ?").run(renewal.id);
      notifyFarmer(db, renewal.farmer_id, "Renewal not confirmed", "Synergy did not confirm this renewal request.", "renewal");
    }
    return reply(json, res, 200, { renewal: db.prepare("SELECT * FROM membership_renewals WHERE id = ?").get(renewal.id) });
  }

  if (req.method === "POST" && pathname === "/api/farm-club/admin/notifications") {
    const body = await readBody(req);
    const title = String(body.title || "").trim();
    const message = String(body.body || "").trim();
    if (!title || !message) return reply(json, res, 422, { error: "Notification title and message are required." });
    const farmers = body.farmerId
      ? db.prepare("SELECT id FROM farmers WHERE id = ?").all(body.farmerId)
      : db.prepare("SELECT id FROM farmers").all();
    if (!farmers.length) return reply(json, res, 404, { error: "No matching farmers." });
    for (const farmer of farmers) notifyFarmer(db, farmer.id, title, message, "admin");
    audit(db, "admin", "notification_sent", "notification", body.farmerId || "all", title);
    return reply(json, res, 201, { sent: farmers.length });
  }

  const deliveryMatch = pathname.match(/^\/api\/farm-club\/admin\/bookings\/([a-z0-9]+)\/delivery$/);
  if (req.method === "PATCH" && deliveryMatch) {
    const body = await readBody(req);
    const booking = db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(deliveryMatch[1]);
    if (!booking) return reply(json, res, 404, { error: "Booking not found." });
    if (booking.booking_status !== "confirmed") return reply(json, res, 422, { error: "Delivery updates are available only after the booking is confirmed." });
    const status = ["not_dispatched", "dispatched", "delivered"].includes(body.deliveryStatus) ? body.deliveryStatus : null;
    if (!status) return reply(json, res, 422, { error: "Select a valid delivery status." });
    db.prepare("UPDATE pre_bookings SET delivery_status = ? WHERE id = ?").run(status, booking.id);
    notifyFarmer(db, booking.farmer_id, "Delivery update", `Booking ${booking.reference} is now ${status.replace(/_/g, " ")}.`, "delivery");
    audit(db, "admin", "delivery_updated", "pre_booking", booking.id, status);
    return reply(json, res, 200, { booking: db.prepare("SELECT * FROM pre_bookings WHERE id = ?").get(booking.id) });
  }

  const rewardProductMatch = pathname.match(/^\/api\/farm-club\/admin\/products\/([a-z0-9]+)\/reward$/);
  if (req.method === "PATCH" && rewardProductMatch) {
    const body = await readBody(req);
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(rewardProductMatch[1]);
    if (!product) return reply(json, res, 404, { error: "Product not found." });
    db.prepare("UPDATE products SET reward_eligible = ? WHERE id = ?").run(body.rewardEligible ? 1 : 0, product.id);
    audit(db, "admin", "product_reward_eligibility", "product", product.id, body.rewardEligible ? "eligible" : "ineligible");
    return reply(json, res, 200, { success: true });
  }

  return false;
}
