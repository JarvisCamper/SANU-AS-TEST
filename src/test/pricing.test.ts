import { describe, expect, it } from "vitest";

import { getProductPrice, roundSalePriceToEndingNine } from "@/lib/pricing";

describe("pricing", () => {
  it("rounds discounted prices up to the next value ending in 9", () => {
    expect(getProductPrice({ price: 469, discount_percent: 10 })).toBe(429);
    expect(getProductPrice({ price: 369, discount_percent: 10 })).toBe(339);
    expect(getProductPrice({ price: 369, discount_percent: 20 })).toBe(299);
  });

  it("keeps rounded sale prices below the original price", () => {
    expect(roundSalePriceToEndingNine(464.31, 469)).toBe(459);
    expect(getProductPrice({ price: 100, discount_percent: 1 })).toBe(99);
  });
});
