import { describe, expect, it } from "vitest";
import { translations } from "@/i18n/translations";

const expectedPrices = [80, 100, 40, 50, 50, 25, 60, 120, 25, 30, 40, 50, 50, 100, 20, 80, 100, 500];

describe.each(["ru", "tg"] as const)("%s service prices", (lang) => {
  it("includes all 18 supplied services, including both gray-hair coloring prices", () => {
    expect(translations[lang].services.items).toHaveLength(18);
    expect(translations[lang].hero.services).toHaveLength(18);
  });
  it.each(expectedPrices.map((price, index) => ({ price, index })))(
    "service $index costs $price TJS",
    ({ price, index }) => {
      expect(translations[lang].services.items[index].price).toBe(`${price},00 TJS`);
      expect(translations[lang].hero.services[index].price).toBe(`${price},00 TJS`);
    },
  );
});
