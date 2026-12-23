export const CREDIT_CATEGORIES = [
  "registered_member",
  "verified_credit",
  "preferred_partner",
  "strategic",
] as const;

export const CREDIT_STATUSES = ["not_approved", "pending", "approved", "suspended", "withdrawn"] as const;

export const CONFIRMED_CREDIT_TERMS = {
  localFacilityPkr: 13_000_000,
  localFacilityKind: "original_facility",
  poultryCreditDays: 60,
  poultryCreditStart: "delivery_date",
  importCreditDays: 120,
  importCreditStart: "bl_date",
  importPrearrivalCharges: "none",
} as const;

export const PILOT_CREDIT_GUIDANCE = [
  { category: "New verified farm", limit: "Rs 100,000–250,000", terms: "Short credit or cash initially" },
  { category: "Established farm", limit: "Rs 250,000–500,000", terms: "Up to agreed 60-day terms" },
  { category: "Preferred farm", limit: "Rs 500,000–1,000,000", terms: "Management approval" },
  { category: "Strategic farm", limit: "Above Rs 1,000,000", terms: "Credit committee approval" },
] as const;

export const CREDIT_COLLECTIONS_POLICY = [
  "Membership does not approve credit. Existing Vyapar balances are reconciled before any new Farm Club limit.",
  "Poultry credit is 60 days from delivery. Import credit is 120 days from the Bill of Lading date, with no advance or pre-arrival charge.",
  "Rs 13 million is the original local facility, not the current manufacturer outstanding.",
  "New unsecured supply is blocked if the account is overdue, suspended, over limit, or has an outstanding balance with no collection in the last 60 days.",
  "Cash received is applied to the oldest due invoice first. A balance drop without a matching receipt is investigated before it is treated as collected.",
  "An overdue import balance is paid before any new import order. Recorded unpaid imports at Rs 310 are Ceetal F3941 balance EUR 9,851, Rs 3,053,810, due 25 November 2026, and AHC EUR 7,542, Rs 2,338,020, due 27 February 2027.",
  "Free-of-charge goods need written approval, and the cost stays on the books. A credit note is posted only after returned stock is received.",
  "No safe farmer-credit ceiling is set until receivable aging is available. A flock loss does not cancel an invoice.",
] as const;

export function addDays(date: string, days: number): string {
  const start = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return "";
  start.setUTCDate(start.getUTCDate() + days);
  return start.toISOString().slice(0, 10);
}

export function invoiceDueDate(startDate: string, paymentDays: number): string {
  if (!startDate || !Number.isFinite(paymentDays) || paymentDays < 0) return "";
  return addDays(startDate, paymentDays);
}

export function outstandingPkr(amountPkr: number, paidPkr: number): number {
  return Math.max(0, Math.round(amountPkr) - Math.round(paidPkr));
}

export function isOverdue(dueOn: string, outstanding: number, today = new Date().toISOString().slice(0, 10)): boolean {
  return outstanding > 0 && dueOn !== "" && dueOn < today;
}

export function netWorkingCapitalExposure(farmerReceivablesPkr: number, inventoryPkr: number, supplierPayablesPkr: number): number {
  return Math.round(farmerReceivablesPkr) + Math.round(inventoryPkr) - Math.round(supplierPayablesPkr);
}

export function collectionRatio(collectedPkr: number, duePkr: number): number | null {
  if (duePkr <= 0) return null;
  return Math.round((collectedPkr / duePkr) * 1000) / 10;
}

export function canApproveCredit(role: string): boolean {
  return ["super_administrator", "ceo", "finance", "credit_controller"].includes(role);
}

export function canApproveStrategicCredit(role: string): boolean {
  return ["super_administrator", "ceo"].includes(role);
}

export function flockLossKeepsInvoicePayable(): boolean {
  return true;
}

export function membershipApprovesCredit(): boolean {
  return false;
}

export function bookingBlockedByCredit(status: string, overdueCount: number): string | null {
  if (status === "suspended" || status === "withdrawn") {
    return "Credit supply is suspended on this account. Contact Synergy before placing a new reservation.";
  }
  if (overdueCount > 0) {
    return "A Farm Club invoice is overdue. New unsecured supply is blocked until the account is brought current or management approves an exception.";
  }
  return null;
}

export function supplyBlockedByCollectionPolicy(input: {
  status: string;
  overdueCount: number;
  outstandingPkr: number;
  daysSinceLastCollection: number | null;
  ledgerReconciled: boolean;
}): string | null {
  const overdueBlock = bookingBlockedByCredit(input.status, input.overdueCount);
  if (overdueBlock) return overdueBlock;
  if (!input.ledgerReconciled) {
    return "The existing ledger is not reconciled. New unsecured supply stays blocked until the balance is matched to receipts.";
  }
  if (input.outstandingPkr > 0 && (input.daysSinceLastCollection === null || input.daysSinceLastCollection > 60)) {
    return "This account has an outstanding balance and no collection in the last 60 days. New unsecured supply is blocked until a collection is recorded or management approves an exception.";
  }
  return null;
}

export function importOrderBlockedByOverdue(unpaidImportPkr: number, dueOn: string, today = new Date().toISOString().slice(0, 10)): string | null {
  if (unpaidImportPkr > 0 && dueOn !== "" && dueOn < today) {
    return "An import balance is overdue. A new import order stays blocked until the overdue import is paid or management approves an exception.";
  }
  return null;
}
