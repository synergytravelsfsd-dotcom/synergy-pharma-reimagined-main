import { describe, expect, it } from "vitest";
import { canPublishKnowledge, isAllowedUpload } from "./knowledge";

describe("Farm Club knowledge and upload rules", () => {
  it("blocks technical publishing until a veterinary reviewer is recorded", () => {
    expect(canPublishKnowledge({ contentKind: "technical" })).toBe(false);
    expect(canPublishKnowledge({ contentKind: "technical", reviewerName: "Duty vet", reviewerQualification: "DVM" })).toBe(true);
    expect(canPublishKnowledge({ contentKind: "promotional" })).toBe(true);
  });

  it("accepts only small jpeg, png or webp uploads", () => {
    expect(isAllowedUpload("image/jpeg", 1200)).toBe(true);
    expect(isAllowedUpload("application/pdf", 1200)).toBe(false);
    expect(isAllowedUpload("image/png", 3 * 1024 * 1024)).toBe(false);
  });
});
