import { describe, expect, it } from "vitest";
import { allSlots, freeSlots } from "@/lib/slots";

// 2026-11-26 12:05 in Dushanbe (UTC+5)
const now = new Date("2026-11-26T07:05:00Z");

describe("40-minute booking slots", () => {
  it("runs from 10:00 to 21:20 every 40 minutes", () => {
    expect(allSlots()).toEqual(["10:00","10:40","11:20","12:00","12:40","13:20","14:00","14:40","15:20","16:00","16:40","17:20","18:00","18:40","19:20","20:00","20:40","21:20"]);
  });
  it("hides busy slots", () => expect(freeSlots("2026-11-27", ["10:40"], now)).not.toContain("10:40"));
  it("hides past times today", () => expect(freeSlots("2026-11-26", [], now)[0]).toBe("12:40"));
  it("has no slots for past dates", () => expect(freeSlots("2026-11-25", [], now)).toEqual([]));
  it("reopens a slot once it is no longer busy", () => expect(freeSlots("2026-11-27", [], now)).toContain("10:40"));
});
