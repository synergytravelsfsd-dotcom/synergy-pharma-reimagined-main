import { describe, expect, it } from "vitest";
import {
  campaignConversionRate,
  canAccessAdminPath,
  canSelfRefer,
  ebitdaPkr,
  isGa4MeasurementId,
  monthlyRecurringMembershipPkr,
  periodBounds,
  repeatPurchaseRate,
} from "./reporting";

describe("Farm Club national reporting rules", () => {
  it("does not treat customer advances as EBITDA revenue", () => {
    expect(ebitdaPkr({ grossProfitPkr: 100000, operatingExpensesPkr: 25000, customerAdvanceLiabilitiesPkr: 500000 })).toBe(75000);
    expect(ebitdaPkr({ grossProfitPkr: 100000, operatingExpensesPkr: 25000, customerAdvanceLiabilitiesPkr: 0 })).toBe(75000);
  });

  it("leaves EBITDA unavailable until gross profit can be calculated", () => {
    expect(ebitdaPkr({ grossProfitPkr: null, operatingExpensesPkr: 1000 })).toBeNull();
  });

  it("calculates membership run-rate, repeat purchase and campaign conversion", () => {
    expect(monthlyRecurringMembershipPkr(120000)).toBe(10000);
    expect(repeatPurchaseRate([2, 1, 0, 3])).toBe(66.7);
    expect(campaignConversionRate(4, 1)).toBe(25);
  });

  it("blocks self-referral and unauthorised staff paths", () => {
    expect(canSelfRefer("farm-1", "farm-1")).toBe(true);
    expect(canSelfRefer("farm-1", "farm-2")).toBe(false);
    expect(canAccessAdminPath("sales", "/api/farm-club/admin/regions")).toBe(true);
    expect(canAccessAdminPath("sales", "/api/farm-club/admin/advances")).toBe(false);
    expect(canAccessAdminPath("finance", "/api/farm-club/admin/advances")).toBe(true);
    expect(canAccessAdminPath("customer_support", "/api/farm-club/admin/loyalty/adjust", "POST")).toBe(false);
    expect(canAccessAdminPath("super_administrator", "/api/farm-club/admin/staff")).toBe(true);
    expect(canAccessAdminPath("technical_support", "/api/farm-club/admin/knowledge")).toBe(true);
    expect(canAccessAdminPath("sales", "/api/farm-club/admin/knowledge")).toBe(false);
  });

  it("accepts only configured GA4 measurement IDs", () => {
    expect(isGa4MeasurementId("G-ABC123")).toBe(true);
    expect(isGa4MeasurementId("UA-123")).toBe(false);
    expect(periodBounds("year", new Date("2027-06-15T00:00:00.000Z")).from).toBe("2027-01-01T00:00:00.000Z");
  });
});
