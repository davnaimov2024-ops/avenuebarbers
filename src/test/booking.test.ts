import { describe, expect, it } from "vitest";
import { isValidBooking } from "@/lib/booking";
import { contacts } from "@/lib/contacts";

describe("simple booking request", () => {
  it("accepts name, phone and service without an email or calendar", () => {
    expect(isValidBooking("Давид", "+992 93 550 22 22", "Стрижка")).toBe(true);
  });
  it("requires a name", () => expect(isValidBooking(" ", "+992935502222", "Стрижка")).toBe(false));
  it("requires a phone", () => expect(isValidBooking("Давид", "", "Стрижка")).toBe(false));
  it("requires a service", () => expect(isValidBooking("Давид", "+992935502222", "")).toBe(false));
});

describe("official contact numbers", () => {
  it("uses the first supplied number", () => expect(contacts.phones[0].href).toBe("tel:+992935502222"));
  it("uses the second supplied number", () => expect(contacts.phones[1].href).toBe("tel:+992100010101"));
});