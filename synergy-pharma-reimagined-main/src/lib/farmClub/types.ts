export type Farmer = {
  id: string;
  membership_number: string;
  full_name: string;
  farm_name: string;
  mobile: string;
  whatsapp: string;
  email: string;
  province: string;
  district: string;
  city: string;
  farm_address: string;
  farm_category: string;
  farm_capacity: string;
  purchasing_requirements: string;
  preferred_contact: string;
  existing_customer: boolean;
  poultry_type?: string | null;
  bird_count?: string | null;
  flock_cycles?: string | null;
  integration_status?: string | null;
  cattle_count?: string | null;
  lactating_count?: string | null;
  dairy_operation?: string | null;
  requested_plan_id: string;
  membership_plan_id: string;
  membership_status: string;
  membership_expires_at?: string | null;
  verification_status: string;
  consent_communications: boolean;
  created_at: string;
};

export type RegisterPayload = {
  fullName: string;
  farmName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  password: string;
  province: string;
  district: string;
  city: string;
  farmAddress: string;
  farmCategory: "poultry" | "dairy_livestock";
  farmCapacity: string;
  purchasingRequirements: string;
  preferredContact: string;
  existingCustomer: boolean;
  poultryType?: string;
  birdCount?: string;
  flockCycles?: string;
  integrationStatus?: string;
  cattleCount?: string;
  lactatingCount?: string;
  dairyOperation?: string;
  requestedPlanId: string;
  consentCommunications: boolean;
  acceptedTerms: boolean;
  website?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referralCode?: string;
};

export type FarmProduct = {
  id: string;
  name: string;
  manufacturerName: string;
  countryOfOrigin: string;
  packSize: string;
  description: string;
  imagePath?: string | null;
  category?: string;
  regulatoryStatus: string;
  availability: string;
  unitPricePkr: number | null;
  pricePackSize?: string | null;
  distributorPricePkr?: number | null;
  traderPricePkr?: number | null;
};

export type ImportCampaign = {
  id: string;
  product: FarmProduct | null;
  campaignType: "prebook" | "drop" | string;
  status: string;
  allocationQty: number;
  reservedQty: number;
  remainingQty: number;
  minOrderQty: number;
  bookingPricePkr: number;
  currency: string;
  depositPercent: number;
  bookingOpensAt?: string | null;
  bookingDeadline: string;
  deliveryEstimate: string;
  campaignTerms: string;
  refundTerms: string;
  regulatoryApproved: boolean;
  memberFirst: boolean;
};

export type CollectiveCampaign = {
  id: string;
  product: FarmProduct | null;
  status: string;
  targetQty: number;
  minGroupQty: number;
  verifiedQty: number;
  participatingFarms: number;
  proposedPricePkr: number;
  finalPricePkr: number | null;
  bookingDeadline: string;
  nextSteps: string;
  refundTerms: string;
  regulatoryApproved: boolean;
};

export type PreBooking = {
  id: string;
  reference: string;
  campaignId: string;
  farmerId: string;
  membershipNumber?: string;
  farmName?: string;
  productName: string;
  quantity: number;
  orderValuePkr: number;
  depositPkr: number;
  balancePkr: number;
  paymentReference?: string | null;
  paymentStatus: string;
  bookingStatus: string;
  deliveryStatus?: string;
  supplierConfirmed: boolean;
  campaignStatus: string;
  deliveryEstimate: string;
  createdAt: string;
};

export type CollectiveReservation = {
  id: string;
  campaign_id: string;
  farmer_id: string;
  quantity: number;
  verified: number;
  status: string;
  created_at: string;
};

export type AdvanceTransaction = {
  id: string;
  public_ref?: string | null;
  farmer_id: string;
  kind: string;
  amount_pkr: number;
  reference?: string | null;
  status: string;
  notes?: string | null;
  created_at: string;
};

export type CommercialAccount = {
  bookings: PreBooking[];
  reservations: CollectiveReservation[];
  advance: { balancePkr: number; promoCreditPkr: number };
  transactions: AdvanceTransaction[];
};

export type LoyaltyRule = {
  id: string;
  label: string;
  percent: number;
  fixedPkr: number;
  enabled?: number | boolean;
  notes?: string | null;
};

export type LoyaltyTransaction = {
  id: string;
  public_ref?: string | null;
  farmer_id: string;
  kind: string;
  amount_pkr: number;
  status: string;
  source?: string | null;
  notes?: string | null;
  expires_at?: string | null;
  created_at: string;
};

export type FarmNotification = {
  id: string;
  farmer_id: string;
  title: string;
  body: string;
  kind: string;
  read_at?: string | null;
  created_at: string;
};

export type MembershipRenewal = {
  id: string;
  farmer_id: string;
  plan_id: string;
  status: string;
  payment_reference?: string | null;
  created_at: string;
  confirmed_at?: string | null;
};

export type RetentionAccount = {
  membership: { membership_plan_id: string; membership_status: string; membership_expires_at?: string | null };
  renewals: MembershipRenewal[];
  loyalty: {
    balancePkr: number;
    earnedPkr: number;
    redeemedPkr: number;
    expiredPkr: number;
    transactions: LoyaltyTransaction[];
  };
  orders: Array<{
    id: string;
    reference: string;
    productName: string;
    quantity: number;
    orderValuePkr: number;
    paymentStatus: string;
    bookingStatus: string;
    deliveryStatus: string;
    deliveryEstimate: string;
  }>;
  notifications: FarmNotification[];
  unreadCount: number;
};

export type ScaleAccount = {
  ambassador: { id: string; code: string; status: string; created_at: string } | null;
  referrals: Array<{ id: string; status: string; created_at: string; verified_at?: string | null }>;
  tickets: Array<{ id: string; kind: string; subject: string; body: string; status: string; created_at: string }>;
  territoryId: string | null;
  salesOfficerId: string | null;
};

export type ManagementReport = {
  period: string;
  kpis: Record<string, number | null>;
  notes: Record<string, string>;
  regions: Array<{ id: string; name: string; registeredFarms: number; paidMembers: number; salesRevenuePkr: number }>;
  targets: Array<{ year: number; registered_farms: number; paid_members: number; active_purchasing_farms: number; annual_product_sales_pkr: number }>;
};
