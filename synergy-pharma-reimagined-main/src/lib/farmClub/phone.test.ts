import { describe, expect, it } from "vitest";
import { normalizePkMobile } from "./phone";

describe("normalizePkMobile", () => {
  it("accepts local and international Pakistani mobiles", () => {
    expect(normalizePkMobile("03007672221")).toBe("923007672221");
    expect(normalizePkMobile("+92 300 7672221")).toBe("923007672221");
    expect(normalizePkMobile("923007672221")).toBe("923007672221");
  });

  it("rejects invalid numbers", () => {
    expect(normalizePkMobile("042111111111")).toBeNull();
    expect(normalizePkMobile("123")).toBeNull();
  });
});
