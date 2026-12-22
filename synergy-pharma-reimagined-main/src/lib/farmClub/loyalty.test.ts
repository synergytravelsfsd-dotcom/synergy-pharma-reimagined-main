import { describe, expect, it } from "vitest";
import { availableRewardBalance, canRedeemRewards, nextExpiryIso, renewalRequiresPayment, rewardCreditPkr } from "./loyalty";

describe("Farm Club loyalty and renewal rules", () => {
  it("calculates reward credit in whole rupees", () => {
    expect(rewardCreditPkr(5000, 2)).toBe(100);
    expect(rewardCreditPkr(2500, 0)).toBe(0);
  });

  it("does not allow redeeming more than the available balance", () => {
    expect(availableRewardBalance(500, 100, 50)).toBe(350);
    expect(canRedeemRewards(350, 350)).toBe(true);
    expect(canRedeemRewards(350, 351)).toBe(false);
    expect(canRedeemRewards(350, 0)).toBe(false);
  });

  it("keeps paid renewals pending until payment confirmation", () => {
    expect(renewalRequiresPayment("basic", 0)).toBe(false);
    expect(renewalRequiresPayment("plus", 5000)).toBe(true);
  });

  it("extends membership from the later of today or the current expiry", () => {
    const from = new Date("2027-01-01T00:00:00.000Z");
    expect(nextExpiryIso("2027-06-01T00:00:00.000Z", from).startsWith("2028-05-31") || nextExpiryIso("2027-06-01T00:00:00.000Z", from).startsWith("2028-06-01")).toBe(true);
    expect(nextExpiryIso("2026-01-01T00:00:00.000Z", from).startsWith("2028-01-01")).toBe(true);
  });
});
