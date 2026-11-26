import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Booking = Tables<"bookings">;
export type BookingStatus = "active" | "completed" | "cancelled";
export const busySlotsKey = (date: string) => ["bookings", "busy", date] as const;
export const adminBookingsKey = ["bookings", "admin"] as const;

export const bookingSchema = z.object({
  client_name: z.string().trim().min(1).max(100),
  client_phone: z.string().trim().regex(/^\+?[\d\s()-]{9,25}$/).refine(v => v.replace(/\D/g, "").length >= 9),
  service_name: z.string().trim().min(1).max(200),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  booking_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  comment: z.string().trim().max(1000).optional(),
});
export type BookingInput = z.infer<typeof bookingSchema>;

export async function fetchBusySlots(date: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_busy_slots", { _date: date });
  if (error) throw error;
  return (data ?? []).map(r => r.booking_time);
}

/** Returns "taken" when the slot was just booked by someone else. */
export async function createBooking(input: BookingInput): Promise<"ok" | "taken"> {
  const v = bookingSchema.parse(input);
  const { error } = await supabase.from("bookings").insert({ client_name: v.client_name, client_phone: v.client_phone, service_name: v.service_name, booking_date: v.booking_date, booking_time: v.booking_time, comment: v.comment || undefined });
  if (error?.code === "23505") return "taken";
  if (error) throw error;
  return "ok";
}

export async function fetchAllBookings(): Promise<Booking[]> {
  const rows: Booking[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("bookings").select("*").order("booking_date").order("booking_time").order("created_at").range(offset, offset + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function setBookingStatus(id: string, status: BookingStatus) {
  const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
  if (error) throw error;
}
