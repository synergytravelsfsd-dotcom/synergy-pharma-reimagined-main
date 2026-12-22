export const KNOWLEDGE_CATEGORIES = [
  "Poultry Health",
  "Dairy Health",
  "Livestock Management",
  "Biosecurity",
  "Farm Procurement",
  "Veterinary Product Education",
  "Responsible Antimicrobial Use",
  "Technical Webinars",
] as const;

export const KNOWLEDGE_FORMATS = ["article", "video", "infographic", "webinar"] as const;

export function canPublishKnowledge(input: {
  contentKind: string;
  reviewerName?: string | null;
  reviewerQualification?: string | null;
}): boolean {
  if (input.contentKind === "promotional") return true;
  return Boolean(String(input.reviewerName || "").trim() && String(input.reviewerQualification || "").trim());
}

export function isAllowedUpload(mime: string, size: number): boolean {
  return ["image/jpeg", "image/png", "image/webp"].includes(mime) && size > 0 && size <= 2 * 1024 * 1024;
}
