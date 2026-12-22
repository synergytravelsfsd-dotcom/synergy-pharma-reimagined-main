import { FARM_CLUB_WHATSAPP } from "./constants";

export type WhatsAppIntent =
  | "membership"
  | "prebook"
  | "availability"
  | "collective"
  | "technical"
  | "register";

const MESSAGES: Record<WhatsAppIntent, string> = {
  membership: "Assalam o Alaikum, I would like to enquire about Synergy Farm Club membership.",
  prebook: "Assalam o Alaikum, I would like to enquire about Synergy Farm Club pre-book imports.",
  availability: "Assalam o Alaikum, I would like to enquire about product availability for my farm.",
  collective: "Assalam o Alaikum, I would like to enquire about Synergy Farm Club collective buying.",
  technical: "Assalam o Alaikum, I would like technical support from Synergy Farm Club.",
  register: "Assalam o Alaikum, I would like to register my farm with Synergy Farm Club.",
};

export function farmClubWhatsAppUrl(intent: WhatsAppIntent, extra?: string) {
  const text = extra ? `${MESSAGES[intent]}\n\n${extra}` : MESSAGES[intent];
  return `https://wa.me/${FARM_CLUB_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
