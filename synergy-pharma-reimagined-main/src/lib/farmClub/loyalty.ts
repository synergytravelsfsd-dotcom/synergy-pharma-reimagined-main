import { toPkr } from "./money";

export function rewardCreditPkr(orderValuePkr: number, percent: number): number {
  const pct = Math.min(100, Math.max(0, Number(percent) || 0));
  return Math.round((toPkr(orderValuePkr) * pct) / 100);
}

export function availableRewardBalance(earned: number, redeemed: number, expired: number): number {
  return Math.max(0, toPkr(earned) - toPkr(redeemed) - toPkr(expired));
}

export function canRedeemRewards(balancePkr: number, amountPkr: number): boolean {
  const amount = toPkr(amountPkr);
  return amount > 0 && amount <= toPkr(balancePkr);
}

export function renewalRequiresPayment(planId: string, pricePkr: number | null): boolean {
  return planId !== "basic" && pricePkr !== 0;
}

export function nextExpiryIso(currentExpiry: string | null | undefined, from = new Date()): string {
  const current = currentExpiry ? new Date(currentExpiry) : null;
  const start = current && current.getTime() > from.getTime() ? current : from;
  return new Date(start.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
}
