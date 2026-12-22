export function toPkr(value: unknown): number {
  const amount = Math.round(Number(value));
  if (!Number.isFinite(amount)) return 0;
  return amount;
}

export function orderValuePkr(quantity: number, unitPricePkr: number): number {
  return toPkr(quantity) * toPkr(unitPricePkr);
}

export function depositPkr(orderValue: number, depositPercent: number): number {
  const percent = Math.min(100, Math.max(0, toPkr(depositPercent)));
  return Math.round((toPkr(orderValue) * percent) / 100);
}

export function balancePkr(orderValue: number, deposit: number): number {
  return Math.max(0, toPkr(orderValue) - toPkr(deposit));
}

export function remainingAllocation(allocation: number, reserved: number): number {
  return Math.max(0, toPkr(allocation) - toPkr(reserved));
}

export function verifiedProgress(verifiedQuantities: number[]): number {
  return verifiedQuantities.reduce((sum, qty) => sum + Math.max(0, toPkr(qty)), 0);
}

export function promoCreditForAdvance(
  balancePkr: number,
  tiers: { minBalancePkr: number; promoCreditPkr: number }[],
): number {
  return tiers
    .filter((tier) => balancePkr >= tier.minBalancePkr)
    .sort((a, b) => b.minBalancePkr - a.minBalancePkr)[0]?.promoCreditPkr ?? 0;
}

export function canPublishCampaign(input: {
  productRegulatoryStatus: string;
  campaignRegulatoryApproved: boolean;
  status: string;
}): boolean {
  return (
    input.productRegulatoryStatus === "approved" &&
    input.campaignRegulatoryApproved &&
    ["upcoming", "open"].includes(input.status)
  );
}

export function bookingIsConfirmed(paymentStatus: string, supplierConfirmed: boolean): boolean {
  return paymentStatus === "verified" && supplierConfirmed;
}

export function formatPkr(amount: number): string {
  return `Rs ${toPkr(amount).toLocaleString("en-PK")}`;
}
