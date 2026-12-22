import { normalizePkMobile } from "./phone";
import type { RegisterPayload } from "./types";

export function validateRegister(input: Partial<RegisterPayload>): string | null {
  if (!input.fullName?.trim()) return "Full name is required.";
  if (!input.farmName?.trim()) return "Farm or business name is required.";
  if (!normalizePkMobile(input.mobile || "")) return "Enter a valid Pakistani mobile number.";
  if (!normalizePkMobile(input.whatsapp || input.mobile || "")) return "Enter a valid WhatsApp number.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input.email || "").trim())) return "Enter a valid email address.";
  if (!input.password || input.password.length < 8) return "Password must be at least 8 characters.";
  if (!input.province) return "Province is required.";
  if (!input.district) return "District is required.";
  if (!input.city?.trim()) return "City is required.";
  if (!input.farmAddress?.trim()) return "Farm address is required.";
  if (input.farmCategory !== "poultry" && input.farmCategory !== "dairy_livestock") return "Select a farm category.";
  if (!input.farmCapacity?.trim()) return "Farm capacity is required.";
  if (!input.purchasingRequirements?.trim()) return "Approximate purchasing requirements are required.";
  if (!input.preferredContact) return "Preferred communication method is required.";
  if (input.farmCategory === "poultry") {
    if (!input.poultryType) return "Select broiler, layer or breeder.";
    if (!input.birdCount?.trim()) return "Number of birds is required.";
  }
  if (input.farmCategory === "dairy_livestock") {
    if (!input.cattleCount?.trim()) return "Number of cattle is required.";
    if (!input.dairyOperation) return "Select dairy or breeding operation.";
  }
  if (!input.acceptedTerms) return "Please accept the Farm Club terms and privacy notice.";
  return null;
}
