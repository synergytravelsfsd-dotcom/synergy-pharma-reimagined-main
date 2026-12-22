export const FARM_CLUB_WHATSAPP = "923007672221";
export const FARM_CLUB_PHONE = "+92 300 7672221";

export const FARM_CLUB_NAV = [
  { label: "Overview", path: "/farm-club" },
  { label: "Membership", path: "/farm-club/membership" },
  { label: "Poultry Farms", path: "/farm-club/poultry" },
  { label: "Dairy & Livestock", path: "/farm-club/dairy-livestock" },
  { label: "Catalogue", path: "/farm-club/catalogue" },
  { label: "Pre-Book Imports", path: "/farm-club/pre-book" },
  { label: "Collective Buying", path: "/farm-club/collective-buy" },
  { label: "Product Drops", path: "/farm-club/product-drops" },
  { label: "Farm Rewards", path: "/farm-club/rewards" },
  { label: "Knowledge Centre", path: "/farm-club/knowledge" },
  { label: "Register Your Farm", path: "/farm-club/register" },
] as const;

export const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
] as const;

export const DISTRICTS: Record<string, string[]> = {
  Punjab: [
    "Faisalabad", "Lahore", "Rawalpindi", "Multan", "Gujranwala", "Sargodha", "Sahiwal",
    "Bahawalpur", "Rahim Yar Khan", "Sheikhupura", "Okara", "Kasur", "Jhang", "Sialkot",
    "Gujrat", "Khanewal", "Muzaffargarh", "Dera Ghazi Khan", "Mianwali", "Attock",
  ],
  Sindh: ["Karachi", "Hyderabad", "Sukkur", "Larkana", "Mirpurkhas", "Nawabshah", "Thatta", "Badin"],
  "Khyber Pakhtunkhwa": ["Peshawar", "Mardan", "Abbottabad", "Swat", "Mansehra", "Kohat", "Dera Ismail Khan", "Charsadda"],
  Balochistan: ["Quetta", "Gwadar", "Khuzdar", "Turbat", "Sibi", "Loralai", "Chaman"],
  "Islamabad Capital Territory": ["Islamabad"],
  "Gilgit-Baltistan": ["Gilgit", "Skardu", "Hunza", "Ghizer"],
  "Azad Jammu & Kashmir": ["Muzaffarabad", "Mirpur", "Kotli", "Rawalakot"],
};

export const DEFAULT_PLANS = [
  {
    id: "basic",
    name: "Farm Basic",
    pricePkr: 0,
    billing: "Free",
    summary: "Registration, announcements and selected group-buying access.",
    benefits: [
      "Farm registration",
      "Product announcements",
      "General agricultural health information",
      "Access to selected group buying campaigns",
      "Basic purchase history",
    ],
  },
  {
    id: "plus",
    name: "Farm Plus",
    pricePkr: 5000,
    billing: "Rs 5,000 / year",
    summary: "Priority reservations and quarterly farm consultation.",
    benefits: [
      "All Basic benefits",
      "Priority imported product reservations",
      "Selected member-only commercial offers",
      "Quarterly farm consultation",
      "Access to technical webinars",
      "Farm purchasing records",
    ],
  },
  {
    id: "professional",
    name: "Farm Professional",
    pricePkr: 15000,
    billing: "Rs 15,000 / year",
    summary: "Procurement planning, allocation priority and a dedicated account manager.",
    benefits: [
      "All Plus benefits",
      "Annual farm procurement planning",
      "Priority product allocation",
      "Dedicated account manager",
      "Enhanced technical support",
      "Invitations to special farm events",
    ],
  },
  {
    id: "strategic",
    name: "Strategic Farm Partner",
    pricePkr: null,
    billing: "Negotiated",
    summary: "Individually negotiated purchasing arrangements for larger commercial farms.",
    benefits: [
      "Individually negotiated purchasing arrangements",
      "Annual procurement commitments",
      "Reserved supplier allocations where confirmed",
      "Dedicated commercial relationship",
      "Farm performance and procurement reviews",
    ],
  },
] as const;

export type MembershipPlan = {
  id: string;
  name: string;
  pricePkr: number | null;
  billing: string;
  summary: string;
  benefits: string[];
};
