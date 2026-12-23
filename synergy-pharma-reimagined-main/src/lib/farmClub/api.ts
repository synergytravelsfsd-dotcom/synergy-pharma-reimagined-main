export type ApiResult<T> = { ok: true; data: T; error?: undefined } | { ok: false; error: string; status: number; data?: undefined };

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
      ...init,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: body.error || "Request failed.", status: res.status };
    }
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, error: "Unable to reach the Farm Club service. Please try again or contact Synergy on WhatsApp.", status: 0 };
  }
}

export const farmClubApi = {
  plans: () => request<{ plans: unknown[] }>("/api/farm-club/plans"),
  register: (payload: unknown) => request<{ membershipNumber: string; farmer: unknown }>("/api/farm-club/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (mobile: string, password: string) => request<{ farmer: unknown }>("/api/farm-club/login", { method: "POST", body: JSON.stringify({ mobile, password }) }),
  logout: () => request<{ success: boolean }>("/api/farm-club/logout", { method: "POST", body: "{}" }),
  me: () => request<{ farmer: unknown }>("/api/farm-club/me"),
  adminLogin: (username: string, password: string) => request<{ admin: unknown }>("/api/farm-club/admin/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  adminMe: () => request<{ admin: unknown }>("/api/farm-club/admin/me"),
  adminFarmers: (query = "") => request<{ farmers: unknown[] }>(`/api/farm-club/admin/farmers${query}`),
  adminUpdateFarmer: (id: string, payload: unknown) => request<{ farmer: unknown }>(`/api/farm-club/admin/farmers/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminPlans: () => request<{ plans: unknown[] }>("/api/farm-club/admin/plans"),
  adminUpdatePlan: (id: string, payload: unknown) => request<{ plan: unknown }>(`/api/farm-club/admin/plans/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminExport: async () => {
    const res = await fetch("/api/farm-club/admin/export", { credentials: "include" });
    if (!res.ok) return { ok: false as const, error: "Unable to export farmer records." };
    const blob = await res.blob();
    return { ok: true as const, blob };
  },
  products: () => request<{ products: unknown[] }>("/api/farm-club/products"),
  campaigns: (type?: string) => request<{ campaigns: unknown[] }>(`/api/farm-club/campaigns${type ? `?type=${encodeURIComponent(type)}` : ""}`),
  collective: () => request<{ campaigns: unknown[] }>("/api/farm-club/collective"),
  publicSettings: () => request<{ bankInstructions: string; advanceTiers: { minBalancePkr: number; promoCreditPkr: number }[] }>("/api/farm-club/settings/public"),
  createBooking: (campaignId: string, quantity: number) => request<{ booking: unknown }>("/api/farm-club/bookings", { method: "POST", body: JSON.stringify({ campaignId, quantity }) }),
  submitBookingPayment: (id: string, paymentReference: string) => request<{ booking: unknown }>(`/api/farm-club/bookings/${id}/payment`, { method: "POST", body: JSON.stringify({ paymentReference }) }),
  createCollectiveReservation: (campaignId: string, quantity: number) => request<{ reservation: unknown }>("/api/farm-club/collective/reservations", { method: "POST", body: JSON.stringify({ campaignId, quantity }) }),
  commercial: () => request<unknown>("/api/farm-club/me/commercial"),
  submitAdvance: (amountPkr: number, reference: string) => request<{ transaction: unknown }>("/api/farm-club/me/advance", { method: "POST", body: JSON.stringify({ amountPkr, reference }) }),
  adminProducts: () => request<{ products: unknown[] }>("/api/farm-club/admin/products"),
  adminCreateProduct: (payload: unknown) => request<{ product: unknown }>("/api/farm-club/admin/products", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateProduct: (id: string, payload: unknown) => request<{ product: unknown }>(`/api/farm-club/admin/products/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminCampaigns: () => request<{ campaigns: unknown[] }>("/api/farm-club/admin/campaigns"),
  adminCreateCampaign: (payload: unknown) => request<{ campaign: unknown }>("/api/farm-club/admin/campaigns", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateCampaign: (id: string, payload: unknown) => request<{ campaign: unknown }>(`/api/farm-club/admin/campaigns/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminBookings: () => request<{ bookings: unknown[] }>("/api/farm-club/admin/bookings"),
  adminUpdateBooking: (id: string, payload: unknown) => request<{ booking: unknown }>(`/api/farm-club/admin/bookings/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminCollective: () => request<{ campaigns: unknown[]; reservations: unknown[] }>("/api/farm-club/admin/collective"),
  adminCreateCollective: (payload: unknown) => request<{ campaign: unknown }>("/api/farm-club/admin/collective", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateCollective: (id: string, payload: unknown) => request<{ campaign: unknown }>(`/api/farm-club/admin/collective/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminUpdateReservation: (id: string, payload: unknown) => request<{ reservation: unknown }>(`/api/farm-club/admin/collective/reservations/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminAdvances: () => request<{ transactions: unknown[]; accounts: unknown[]; tiers: unknown[] }>("/api/farm-club/admin/advances"),
  adminUpdateAdvance: (id: string, payload: unknown) => request<{ transaction: unknown }>(`/api/farm-club/admin/advances/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminUpdateSettings: (payload: unknown) => request<{ success: boolean }>("/api/farm-club/admin/settings", { method: "PATCH", body: JSON.stringify(payload) }),
  publicRewards: () => request<{ rules: unknown[] }>("/api/farm-club/rewards/public"),
  retention: () => request<unknown>("/api/farm-club/me/retention"),
  requestRenewal: (planId: string, paymentReference: string) => request<{ renewal: unknown }>("/api/farm-club/me/renewals", { method: "POST", body: JSON.stringify({ planId, paymentReference }) }),
  redeemRewards: (amountPkr: number) => request<{ transaction: unknown }>("/api/farm-club/me/rewards/redeem", { method: "POST", body: JSON.stringify({ amountPkr }) }),
  markNotificationRead: (id: string) => request<{ success: boolean }>(`/api/farm-club/me/notifications/${id}/read`, { method: "POST", body: "{}" }),
  adminLoyalty: () => request<{ rules: unknown[]; transactions: unknown[]; accounts: unknown[] }>("/api/farm-club/admin/loyalty"),
  adminUpdateLoyaltyRule: (id: string, payload: unknown) => request<{ rule: unknown }>(`/api/farm-club/admin/loyalty/rules/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminUpdateLoyaltyTx: (id: string, payload: unknown) => request<{ transaction: unknown }>(`/api/farm-club/admin/loyalty/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminAdjustLoyalty: (payload: unknown) => request<{ transaction: unknown }>("/api/farm-club/admin/loyalty/adjust", { method: "POST", body: JSON.stringify(payload) }),
  adminRenewals: () => request<{ renewals: unknown[] }>("/api/farm-club/admin/renewals"),
  adminUpdateRenewal: (id: string, payload: unknown) => request<{ renewal: unknown }>(`/api/farm-club/admin/renewals/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminSendNotification: (payload: unknown) => request<{ sent: number }>("/api/farm-club/admin/notifications", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateDelivery: (id: string, deliveryStatus: string) => request<{ booking: unknown }>(`/api/farm-club/admin/bookings/${id}/delivery`, { method: "PATCH", body: JSON.stringify({ deliveryStatus }) }),
  adminSetRewardEligible: (id: string, rewardEligible: boolean) => request<{ success: boolean }>(`/api/farm-club/admin/products/${id}/reward`, { method: "PATCH", body: JSON.stringify({ rewardEligible }) }),
  analyticsSettings: () => request<{ ga4MeasurementId: string; searchConsoleToken: string; paymentProvider: string; messagingProvider: string }>("/api/farm-club/settings/analytics"),
  trackEvent: (payload: unknown) => request<{ success: boolean }>("/api/farm-club/analytics/events", { method: "POST", body: JSON.stringify(payload) }),
  scale: () => request<unknown>("/api/farm-club/me/scale"),
  applyAmbassador: () => request<{ ambassador: unknown }>("/api/farm-club/me/ambassador", { method: "POST", body: "{}" }),
  createTicket: (payload: unknown) => request<{ ticket: unknown }>("/api/farm-club/me/tickets", { method: "POST", body: JSON.stringify(payload) }),
  adminRegions: () => request<{ territories: unknown[]; officers: unknown[]; unassignedFarms: number }>("/api/farm-club/admin/regions"),
  adminCreateRegion: (payload: unknown) => request<{ territory: unknown }>("/api/farm-club/admin/regions", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateRegion: (id: string, payload: unknown) => request<{ territory: unknown }>(`/api/farm-club/admin/regions/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminMapDistrict: (payload: unknown) => request<{ success: boolean }>("/api/farm-club/admin/regions/districts", { method: "POST", body: JSON.stringify(payload) }),
  adminCreateOfficer: (payload: unknown) => request<{ officer: unknown }>("/api/farm-club/admin/officers", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateOfficer: (id: string, payload: unknown) => request<{ officer: unknown }>(`/api/farm-club/admin/officers/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminAssignFarmer: (payload: unknown) => request<{ success: boolean }>("/api/farm-club/admin/assignments", { method: "PATCH", body: JSON.stringify(payload) }),
  adminDirectory: (query = "") => request<{ farms: unknown[] }>(`/api/farm-club/admin/directory${query}`),
  adminAmbassadors: () => request<{ ambassadors: unknown[] }>("/api/farm-club/admin/ambassadors"),
  adminUpdateAmbassador: (id: string, payload: unknown) => request<{ ambassador: unknown }>(`/api/farm-club/admin/ambassadors/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminReferrals: () => request<{ referrals: unknown[] }>("/api/farm-club/admin/referrals"),
  adminUpdateReferral: (id: string, payload: unknown) => request<{ referral: unknown }>(`/api/farm-club/admin/referrals/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminReports: (period = "month") => request<unknown>(`/api/farm-club/admin/reports?period=${encodeURIComponent(period)}`),
  adminReportsExport: async (period = "month") => {
    const res = await fetch(`/api/farm-club/admin/reports/export?period=${encodeURIComponent(period)}`, { credentials: "include" });
    if (!res.ok) return { ok: false as const, error: "Unable to export the management report." };
    return { ok: true as const, blob: await res.blob() };
  },
  adminAnalytics: () => request<unknown>("/api/farm-club/admin/analytics"),
  adminUpdateTargets: (payload: unknown) => request<{ targets: unknown[] }>("/api/farm-club/admin/targets", { method: "PATCH", body: JSON.stringify(payload) }),
  adminCreateExpense: (payload: unknown) => request<{ expense: unknown }>("/api/farm-club/admin/expenses", { method: "POST", body: JSON.stringify(payload) }),
  adminSetCost: (payload: unknown) => request<{ success: boolean }>("/api/farm-club/admin/costs", { method: "PATCH", body: JSON.stringify(payload) }),
  adminStaff: () => request<{ staff: unknown[] }>("/api/farm-club/admin/staff"),
  adminCreateStaff: (payload: unknown) => request<{ staff: unknown }>("/api/farm-club/admin/staff", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateStaff: (id: string, payload: unknown) => request<{ staff: unknown }>(`/api/farm-club/admin/staff/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminTickets: () => request<{ tickets: unknown[] }>("/api/farm-club/admin/tickets"),
  adminUpdateTicket: (id: string, payload: unknown) => request<{ ticket: unknown }>(`/api/farm-club/admin/tickets/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminProviders: () => request<unknown>("/api/farm-club/admin/providers"),
  adminUpdateProviders: (payload: unknown) => request<{ success: boolean }>("/api/farm-club/admin/providers", { method: "PATCH", body: JSON.stringify(payload) }),
  knowledge: () => request<{ articles: unknown[] }>("/api/farm-club/knowledge"),
  knowledgeArticle: (slug: string) => request<{ article: unknown }>(`/api/farm-club/knowledge/${encodeURIComponent(slug)}`),
  adminKnowledge: () => request<{ articles: unknown[] }>("/api/farm-club/admin/knowledge"),
  adminCreateKnowledge: (payload: unknown) => request<{ article: unknown }>("/api/farm-club/admin/knowledge", { method: "POST", body: JSON.stringify(payload) }),
  adminUpdateKnowledge: (id: string, payload: unknown) => request<{ article: unknown }>(`/api/farm-club/admin/knowledge/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminUpload: async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch("/api/farm-club/admin/uploads", { method: "POST", credentials: "include", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false as const, error: data.error || "Unable to upload this image.", status: res.status };
      return { ok: true as const, data: data as { imagePath: string } };
    } catch {
      return { ok: false as const, error: "Unable to reach the Farm Club service.", status: 0 };
    }
  },
  deletion: () => request<{ request: unknown }>("/api/farm-club/me/deletion"),
  requestDeletion: (reason: string) => request<{ request: unknown }>("/api/farm-club/me/deletion", { method: "POST", body: JSON.stringify({ reason }) }),
  adminDeletions: () => request<{ requests: unknown[] }>("/api/farm-club/admin/deletions"),
  adminUpdateDeletion: (id: string, payload: unknown) => request<{ request: unknown }>(`/api/farm-club/admin/deletions/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminMarketingSpend: () => request<{ spend: unknown[] }>("/api/farm-club/admin/marketing-spend"),
  adminCreateMarketingSpend: (payload: unknown) => request<{ spend: unknown }>("/api/farm-club/admin/marketing-spend", { method: "POST", body: JSON.stringify(payload) }),
  adminReportsExcel: async (period = "month") => {
    const res = await fetch(`/api/farm-club/admin/reports/export.xls?period=${encodeURIComponent(period)}`, { credentials: "include" });
    if (!res.ok) return { ok: false as const, error: "Unable to export the Excel report." };
    return { ok: true as const, blob: await res.blob() };
  },
  credit: () => request<unknown>("/api/farm-club/me/credit"),
  reportFlockLoss: (payload: unknown) => request<{ event: unknown; notice: string }>("/api/farm-club/me/credit/flock-loss", { method: "POST", body: JSON.stringify(payload) }),
  requestCreditExtension: (payload: unknown) => request<{ event: unknown; notice: string }>("/api/farm-club/me/credit/extension", { method: "POST", body: JSON.stringify(payload) }),
  adminCredit: () => request<unknown>("/api/farm-club/admin/credit"),
  adminCreditSettings: (payload: unknown) => request<{ settings: unknown }>("/api/farm-club/admin/credit/settings", { method: "PATCH", body: JSON.stringify(payload) }),
  adminCreditAccount: (farmerId: string, payload: unknown) => request<{ account: unknown }>(`/api/farm-club/admin/credit/accounts/${farmerId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminCreditInvoice: (payload: unknown) => request<{ invoice: unknown }>("/api/farm-club/admin/credit/invoices", { method: "POST", body: JSON.stringify(payload) }),
  adminCreditPayment: (payload: unknown) => request<{ invoice: unknown }>("/api/farm-club/admin/credit/payments", { method: "POST", body: JSON.stringify(payload) }),
  adminCreditEvent: (id: string, payload: unknown) => request<{ success: boolean }>(`/api/farm-club/admin/credit/events/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  adminCreditBooksParty: (payload: unknown) => request<{ party: unknown }>("/api/farm-club/admin/credit/books-parties", { method: "POST", body: JSON.stringify(payload) }),
  adminCreditBooksEntry: (id: string, payload: unknown) => request<{ party: unknown }>(`/api/farm-club/admin/credit/books-parties/${id}/entries`, { method: "POST", body: JSON.stringify(payload) }),
  adminCreditSupplier: (payload: unknown) => request<{ supplier: unknown }>("/api/farm-club/admin/credit/suppliers", { method: "POST", body: JSON.stringify(payload) }),
  adminCreditSupplierEntry: (id: string, payload: unknown) => request<{ supplier: unknown }>(`/api/farm-club/admin/credit/suppliers/${id}/entries`, { method: "POST", body: JSON.stringify(payload) }),
  adminCreditShipment: (payload: unknown) => request<{ shipment: unknown }>("/api/farm-club/admin/credit/shipments", { method: "POST", body: JSON.stringify(payload) }),
  adminCreditExport: async (type = "receivables") => {
    const res = await fetch(`/api/farm-club/admin/credit/export?type=${encodeURIComponent(type)}`, { credentials: "include" });
    if (!res.ok) return { ok: false as const, error: "Unable to export the credit report." };
    return { ok: true as const, blob: await res.blob() };
  },
};
