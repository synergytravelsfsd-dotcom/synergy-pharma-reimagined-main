import { toPkr } from "./money";

export const STAFF_ROLES = [
  "super_administrator",
  "ceo",
  "finance",
  "sales",
  "procurement",
  "regulatory",
  "technical_support",
  "customer_support",
  "credit_controller",
  "farm_relationship",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export const DEFAULT_TERRITORIES = [
  { id: "central_punjab", name: "Central Punjab" },
  { id: "south_punjab", name: "South Punjab" },
  { id: "north_punjab", name: "North Punjab" },
  { id: "sindh", name: "Sindh" },
  { id: "kpk", name: "Khyber Pakhtunkhwa" },
  { id: "balochistan", name: "Balochistan" },
  { id: "islamabad", name: "Islamabad Capital Territory" },
  { id: "gilgit_baltistan", name: "Gilgit-Baltistan" },
  { id: "ajk", name: "Azad Jammu & Kashmir" },
] as const;

export const DEFAULT_DISTRICT_TERRITORIES: Array<{ province: string; district: string; territoryId: string }> = [
  ...["Faisalabad", "Lahore", "Sheikhupura", "Okara", "Kasur", "Jhang", "Sahiwal", "Gujranwala", "Sialkot", "Gujrat"].map((district) => ({
    province: "Punjab",
    district,
    territoryId: "central_punjab",
  })),
  ...["Multan", "Bahawalpur", "Rahim Yar Khan", "Khanewal", "Muzaffargarh", "Dera Ghazi Khan"].map((district) => ({
    province: "Punjab",
    district,
    territoryId: "south_punjab",
  })),
  ...["Rawalpindi", "Sargodha", "Mianwali", "Attock"].map((district) => ({
    province: "Punjab",
    district,
    territoryId: "north_punjab",
  })),
  ...["Karachi", "Hyderabad", "Sukkur", "Larkana", "Mirpurkhas", "Nawabshah", "Thatta", "Badin"].map((district) => ({
    province: "Sindh",
    district,
    territoryId: "sindh",
  })),
  ...["Peshawar", "Mardan", "Abbottabad", "Swat", "Mansehra", "Kohat", "Dera Ismail Khan", "Charsadda"].map((district) => ({
    province: "Khyber Pakhtunkhwa",
    district,
    territoryId: "kpk",
  })),
  ...["Quetta", "Gwadar", "Khuzdar", "Turbat", "Sibi", "Loralai", "Chaman"].map((district) => ({
    province: "Balochistan",
    district,
    territoryId: "balochistan",
  })),
  { province: "Islamabad Capital Territory", district: "Islamabad", territoryId: "islamabad" },
  ...["Gilgit", "Skardu", "Hunza", "Ghizer"].map((district) => ({
    province: "Gilgit-Baltistan",
    district,
    territoryId: "gilgit_baltistan",
  })),
  ...["Muzaffarabad", "Mirpur", "Kotli", "Rawalakot"].map((district) => ({
    province: "Azad Jammu & Kashmir",
    district,
    territoryId: "ajk",
  })),
];

export function periodBounds(period: "month" | "quarter" | "year", now = new Date()): { from: string; to: string } {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  if (period === "year") {
    return { from: new Date(Date.UTC(year, 0, 1)).toISOString(), to: new Date(Date.UTC(year + 1, 0, 1)).toISOString() };
  }
  if (period === "quarter") {
    const startMonth = Math.floor(month / 3) * 3;
    return {
      from: new Date(Date.UTC(year, startMonth, 1)).toISOString(),
      to: new Date(Date.UTC(year, startMonth + 3, 1)).toISOString(),
    };
  }
  return {
    from: new Date(Date.UTC(year, month, 1)).toISOString(),
    to: new Date(Date.UTC(year, month + 1, 1)).toISOString(),
  };
}

export function inPeriod(iso: string | null | undefined, from: string, to: string): boolean {
  if (!iso) return false;
  return iso >= from && iso < to;
}

export function ebitdaPkr(input: {
  grossProfitPkr: number | null;
  operatingExpensesPkr: number;
  customerAdvanceLiabilitiesPkr?: number;
}): number | null {
  if (input.grossProfitPkr == null) return null;
  return toPkr(input.grossProfitPkr) - toPkr(input.operatingExpensesPkr);
}

export function monthlyRecurringMembershipPkr(annualMembershipRevenuePkr: number): number {
  return Math.round(toPkr(annualMembershipRevenuePkr) / 12);
}

export function repeatPurchaseRate(confirmedCounts: number[]): number {
  const purchasing = confirmedCounts.filter((count) => count > 0).length;
  if (!purchasing) return 0;
  const repeat = confirmedCounts.filter((count) => count > 1).length;
  return Math.round((repeat / purchasing) * 1000) / 10;
}

export function campaignConversionRate(submitted: number, confirmed: number): number {
  if (submitted <= 0) return 0;
  return Math.round((confirmed / submitted) * 1000) / 10;
}

export function canSelfRefer(ambassadorFarmerId: string, referredFarmerId: string): boolean {
  return ambassadorFarmerId === referredFarmerId;
}

export function isGa4MeasurementId(value: string): boolean {
  return /^G-[A-Z0-9]+$/.test(value.trim());
}

export function canAccessAdminPath(role: string, pathname: string, method = "GET"): boolean {
  const path = pathname.replace(/^\/api\/farm-club/, "") || pathname;
  if (path === "/admin/me" || path === "/admin/login") return true;
  if (role === "super_administrator") return true;

  const starts = (...prefixes: string[]) => prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(prefix));

  if (role === "ceo") {
    return starts("/admin/reports", "/admin/analytics", "/admin/targets", "/admin/farmers", "/admin/export", "/admin/plans", "/admin/regions", "/admin/marketing-spend", "/admin/deletions", "/admin/credit");
  }
  if (role === "finance") {
    return starts("/admin/reports", "/admin/advances", "/admin/renewals", "/admin/loyalty", "/admin/bookings", "/admin/expenses", "/admin/farmers", "/admin/settings", "/admin/marketing-spend", "/admin/credit");
  }
  if (role === "sales") {
    return starts("/admin/farmers", "/admin/export", "/admin/regions", "/admin/officers", "/admin/ambassadors", "/admin/referrals", "/admin/directory", "/admin/analytics", "/admin/campaigns")
      || (method === "GET" && starts("/admin/credit"));
  }
  if (role === "procurement") {
    return starts("/admin/products", "/admin/campaigns", "/admin/collective", "/admin/bookings", "/admin/costs", "/admin/uploads")
      || starts("/admin/credit/shipments")
      || (method === "GET" && path === "/admin/credit");
  }
  if (role === "credit_controller") {
    return starts("/admin/credit", "/admin/farmers", "/admin/bookings");
  }
  if (role === "farm_relationship") {
    return starts("/admin/farmers") || (method === "GET" && starts("/admin/credit"));
  }
  if (role === "regulatory") {
    return starts("/admin/products", "/admin/campaigns", "/admin/knowledge") && (method === "GET" || method === "PATCH" || method === "POST");
  }
  if (role === "technical_support") {
    return starts("/admin/tickets", "/admin/farmers", "/admin/notifications", "/admin/knowledge");
  }
  if (role === "customer_support") {
    return starts("/admin/tickets", "/admin/farmers", "/admin/notifications", "/admin/deletions");
  }
  return false;
}
