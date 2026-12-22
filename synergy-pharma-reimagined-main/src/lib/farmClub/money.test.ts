import { describe, expect, it } from "vitest";
import {
  balancePkr,
  bookingIsConfirmed,
  canPublishCampaign,
  depositPkr,
  orderValuePkr,
  promoCreditForAdvance,
  remainingAllocation,
  verifiedProgress,
} from "./money";

describe("Farm Club commercial calculations", () => {
  it("calculates order value, deposit and remaining balance in whole rupees", () => {
    const value = orderValuePkr(10, 2500);
    expect(value).toBe(25000);
    expect(depositPkr(value, 30)).toBe(7500);
    expect(balancePkr(value, 7500)).toBe(17500);
  });

  it("does not treat a submitted booking as confirmed", () => {
    expect(bookingIsConfirmed("submitted", false)).toBe(false);
    expect(bookingIsConfirmed("verified", false)).toBe(false);
    expect(bookingIsConfirmed("verified", true)).toBe(true);
  });

  it("counts only verified collective quantities and real remaining allocation", () => {
    expect(verifiedProgress([20, 15])).toBe(35);
    expect(remainingAllocation(100, 35)).toBe(65);
  });

  it("blocks publishing until regulatory approval is complete", () => {
    expect(canPublishCampaign({ productRegulatoryStatus: "pending", campaignRegulatoryApproved: true, status: "open" })).toBe(false);
    expect(canPublishCampaign({ productRegulatoryStatus: "approved", campaignRegulatoryApproved: false, status: "open" })).toBe(false);
    expect(canPublishCampaign({ productRegulatoryStatus: "approved", campaignRegulatoryApproved: true, status: "open" })).toBe(true);
  });

  it("selects the highest matching advance incentive tier", () => {
    const tiers = [
      { minBalancePkr: 50000, promoCreditPkr: 500 },
      { minBalancePkr: 100000, promoCreditPkr: 1500 },
    ];
    expect(promoCreditForAdvance(75000, tiers)).toBe(500);
    expect(promoCreditForAdvance(100000, tiers)).toBe(1500);
    expect(promoCreditForAdvance(10000, tiers)).toBe(0);
  });
});
