import { describe, expect, it } from "vitest";
import {
  CONFIRMED_CREDIT_TERMS,
  bookingBlockedByCredit,
  canApproveCredit,
  importOrderBlockedByOverdue,
  supplyBlockedByCollectionPolicy,
  collectionRatio,
  flockLossKeepsInvoicePayable,
  invoiceDueDate,
  membershipApprovesCredit,
  CREDIT_COLLECTIONS_POLICY,
  netWorkingCapitalExposure,
  outstandingPkr,
} from "./credit";
import { canAccessAdminPath } from "./reporting";

describe("Farm Club credit rules", () => {
  it("does not treat membership as credit approval", () => {
    expect(membershipApprovesCredit()).toBe(false);
  });

  it("calculates a contractual due date from an explicit start date", () => {
    expect(invoiceDueDate("2026-12-01", 60)).toBe("2027-01-30");
    expect(invoiceDueDate("", 60)).toBe("");
  });

  it("records the confirmed poultry, import and original-facility terms", () => {
    expect(CONFIRMED_CREDIT_TERMS.localFacilityPkr).toBe(13000000);
    expect(CONFIRMED_CREDIT_TERMS.localFacilityKind).toBe("original_facility");
    expect(CONFIRMED_CREDIT_TERMS.poultryCreditStart).toBe("delivery_date");
    expect(CONFIRMED_CREDIT_TERMS.importCreditStart).toBe("bl_date");
    expect(CONFIRMED_CREDIT_TERMS.importPrearrivalCharges).toBe("none");
    expect(invoiceDueDate("2026-11-01", 120)).toBe("2027-03-01");
  });

  it("keeps an invoice payable after a flock loss", () => {
    expect(flockLossKeepsInvoicePayable()).toBe(true);
    expect(outstandingPkr(250000, 50000)).toBe(200000);
  });

  it("blocks new unsecured supply when credit is overdue or suspended", () => {
    expect(bookingBlockedByCredit("approved", 1)).toMatch(/overdue/i);
    expect(bookingBlockedByCredit("suspended", 0)).toMatch(/suspended/i);
    expect(bookingBlockedByCredit("approved", 0)).toBeNull();
    expect(bookingBlockedByCredit("not_approved", 0)).toBeNull();
  });

  it("blocks new unsecured supply when a balance has had no collection for 60 days", () => {
    expect(supplyBlockedByCollectionPolicy({
      status: "approved",
      overdueCount: 0,
      outstandingPkr: 250000,
      daysSinceLastCollection: 61,
      ledgerReconciled: true,
    })).toMatch(/60 days/i);
    expect(supplyBlockedByCollectionPolicy({
      status: "approved",
      overdueCount: 0,
      outstandingPkr: 250000,
      daysSinceLastCollection: 10,
      ledgerReconciled: true,
    })).toBeNull();
    expect(supplyBlockedByCollectionPolicy({
      status: "approved",
      overdueCount: 0,
      outstandingPkr: 0,
      daysSinceLastCollection: null,
      ledgerReconciled: false,
    })).toMatch(/reconciled/i);
  });

  it("blocks a new import order while an import balance is overdue", () => {
    expect(importOrderBlockedByOverdue(2924540, "2026-12-10", "2026-12-23")).toMatch(/overdue/i);
    expect(importOrderBlockedByOverdue(0, "2026-12-10", "2026-12-23")).toBeNull();
    expect(importOrderBlockedByOverdue(2924540, "2026-12-30", "2026-12-23")).toBeNull();
  });

  it("keeps opening Vyapar balances separate from Farm Club credit approval", () => {
    expect(membershipApprovesCredit()).toBe(false);
    expect(CREDIT_COLLECTIONS_POLICY[0]).toMatch(/Vyapar balances are reconciled before any new Farm Club limit/);
    expect(CREDIT_COLLECTIONS_POLICY.join(" ")).toMatch(/Ceetal F3941 balance EUR 9,851/);
    expect(CREDIT_COLLECTIONS_POLICY.join(" ")).not.toMatch(/EUR 9,434/);
  });

  it("measures working-capital exposure without treating supplier credit as income", () => {
    expect(netWorkingCapitalExposure(7200000, 1000000, 10000000)).toBe(-1800000);
    expect(collectionRatio(7200000, 12000000)).toBe(60);
    expect(collectionRatio(0, 0)).toBeNull();
  });

  it("lets credit controllers manage credit and blocks relationship officers from approving it", () => {
    expect(canApproveCredit("credit_controller")).toBe(true);
    expect(canApproveCredit("farm_relationship")).toBe(false);
    expect(canApproveCredit("sales")).toBe(false);
    expect(canAccessAdminPath("credit_controller", "/api/farm-club/admin/credit")).toBe(true);
    expect(canAccessAdminPath("farm_relationship", "/api/farm-club/admin/credit")).toBe(true);
    expect(canAccessAdminPath("sales", "/api/farm-club/admin/credit/accounts", "PATCH")).toBe(false);
    expect(canAccessAdminPath("finance", "/api/farm-club/admin/credit")).toBe(true);
    expect(canAccessAdminPath("procurement", "/api/farm-club/admin/credit/shipments")).toBe(true);
    expect(canAccessAdminPath("procurement", "/api/farm-club/admin/credit/accounts", "PATCH")).toBe(false);
  });
});
