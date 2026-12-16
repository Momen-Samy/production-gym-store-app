import { effectivePrice } from "../../../src/common/utils/money";

describe("effectivePrice", () => {
  it("uses the full price without a discount", () => {
    expect(effectivePrice("319.00", null)).toBe(319);
  });

  it("uses the discounted price when it is a real reduction", () => {
    expect(effectivePrice("400.00", "350.00")).toBe(350);
  });

  it("ignores a discount of 0, which would make the item free", () => {
    expect(effectivePrice("319.00", "0.00")).toBe(319);
  });

  it("ignores a discount at or above the price", () => {
    expect(effectivePrice(400, 400)).toBe(400);
    expect(effectivePrice(400, 450)).toBe(400);
  });
});
