import { describe, expect, it } from "vitest";
import { validateRegister } from "./validation";

const valid = {
  fullName: "Amina Khan",
  farmName: "Khan Poultry",
  mobile: "03001234567",
  whatsapp: "03001234567",
  email: "amina@example.com",
  password: "FarmClub1",
  province: "Punjab",
  district: "Faisalabad",
  city: "Faisalabad",
  farmAddress: "Jaranwala Road",
  farmCategory: "poultry" as const,
  farmCapacity: "20000 birds",
  purchasingRequirements: "Vitamins and biosecurity products",
  preferredContact: "whatsapp",
  poultryType: "broiler",
  birdCount: "20000",
  acceptedTerms: true,
};

describe("validateRegister", () => {
  it("accepts a complete poultry registration", () => {
    expect(validateRegister(valid)).toBeNull();
  });

  it("rejects missing terms and invalid mobiles", () => {
    expect(validateRegister({ ...valid, acceptedTerms: false })).toMatch(/terms/i);
    expect(validateRegister({ ...valid, mobile: "0421111111" })).toMatch(/mobile/i);
  });

  it("requires dairy fields for dairy farms", () => {
    expect(
      validateRegister({
        ...valid,
        farmCategory: "dairy_livestock",
        poultryType: undefined,
        birdCount: undefined,
      }),
    ).toMatch(/cattle/i);
  });
});
