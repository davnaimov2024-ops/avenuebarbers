import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Booking = Tables<"bookings">;
export type BookingStatus = "active" | "pending_payment" | "payment_review" | "confirmed" | "rejected" | "completed" | "cancelled";
export const BOOKING_STATUSES: BookingStatus[] = ["pending_payment", "payment_review", "confirmed", "rejected", "active", "completed", "cancelled"];
export const paymentSettingsKey = ["payment_settings"] as const;
export type PaymentSettings = Tables<"payment_settings">;
export type PendingPayment = { id: string; token: string; expiresAt: string; amount: number; requisites: string };

/** Normalizes a Tajik phone number to +992XXXXXXXXX, or null when it cannot be. Mirrors public.normalize_phone. */
export function normalizePhone(phone: string): string | null {
  const d = phone.replace(/\D/g, "");
  if (d.length === 9) return `+992${d}`;
  if (d.length === 12 && d.startsWith("992")) return `+${d}`;
  return null;
}
export const busySlotsKey = (date: string) => ["bookings", "busy", date] as const;
export const adminBookingsKey = ["bookings", "admin"] as const;

export const bookingSchema = z.object({
  client_name: z.string().trim().min(1).max(100),
  client_phone: z.string().trim().regex(/^\+?[\d\s()-]{9,25}$/).refine(v => normalizePhone(v) !== null),
  service_name: z.string().trim().min(1).max(4000),
  service_ids: z.array(z.string().uuid()).min(1).max(18),
  is_home: z.boolean(),
  address: z.string().trim().max(500),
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

export type CreateResult = { kind: "ok"; payment: PendingPayment } | { kind: "taken" } | { kind: "limit" };

export async function createBooking(input: BookingInput): Promise<CreateResult> {
  const v = bookingSchema.parse(input);
  if (v.is_home && v.address.length < 5) throw new Error("address_required");
  const { data, error } = await supabase.rpc("create_catalog_booking", { _name: v.client_name, _phone: v.client_phone, _services: v.service_ids, _date: v.booking_date, _time: v.booking_time, _comment: v.comment ?? "", _home: v.is_home, _address: v.address });
  if (error?.code === "23505") return { kind: "taken" };
  if (error?.message?.includes("phone_limit")) return { kind: "limit" };
  if (error) throw error;
  const row = data?.[0];
  if (!row) throw new Error("no booking returned");
  return { kind: "ok", payment: { id: row.booking_id, token: row.token, expiresAt: row.expires, amount: Number(row.amount), requisites: row.requisites } };
}

export async function submitReceipt(payment: PendingPayment, file: File): Promise<boolean> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
  const path = `${payment.id}/${payment.token}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("receipts").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const { data, error: rpcError } = await supabase.rpc("submit_payment", { _id: payment.id, _token: payment.token, _path: path });
  if (rpcError) throw rpcError;
  return data === true;
}

export const publicPaymentKey = ["payment_public"] as const;
export type PublicPaymentInfo = { deposit_amount: number; home_extra_minutes: number };

/** Public, safe subset of payment settings (no requisites): the table itself is staff-only. */
export async function fetchPublicPaymentInfo(): Promise<PublicPaymentInfo | null> {
  const { data, error } = await supabase.rpc("get_public_payment_info");
  if (error) throw error;
  const row = data?.[0];
  return row ? { deposit_amount: Number(row.deposit_amount), home_extra_minutes: Number(row.home_extra_minutes) } : null;
}

export async function fetchPaymentSettings(): Promise<PaymentSettings | null> {
  const { data, error } = await supabase.from("payment_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function savePaymentSettings(deposit_amount: number, requisites: string) {
  const { error } = await supabase.from("payment_settings").update({ deposit_amount, requisites, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) throw error;
}

export async function receiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("receipts").createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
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

/** Permanently deletes a closed booking, its action log (cascade) and any uploaded receipt files. Admin only (RLS). */
export async function deleteBooking(booking: Pick<Booking, "id" | "pay_token" | "receipt_path">) {
  const { error } = await supabase.from("bookings").delete().eq("id", booking.id);
  if (error) throw error;
  try {
    const folder = `${booking.id}/${booking.pay_token}`;
    const { data: files } = await supabase.storage.from("receipts").list(folder);
    const paths = (files ?? []).map(f => `${folder}/${f.name}`);
    if (booking.receipt_path && !paths.includes(booking.receipt_path)) paths.push(booking.receipt_path);
    if (paths.length) await supabase.storage.from("receipts").remove(paths);
  } catch (e) { console.error("receipt cleanup failed", e); }
}

export async function setBookingStatus(id: string, status: BookingStatus) {
  const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
  if (error) throw error;
}

export type BookingAction = Tables<"booking_actions">;
export const bookingActionsKey = ["bookings", "actions"] as const;

/** Asks the backend to post a Telegram notice; failures never block the visitor. */
export async function notifyTelegram(payment: Pick<PendingPayment, "id" | "token">, kind: "new" | "receipt") {
  try { await supabase.functions.invoke("telegram-notify", { body: { booking_id: payment.id, token: payment.token, kind } }); }
  catch (e) { console.error("telegram-notify failed", e); }
}

export async function fetchBookingActions(): Promise<BookingAction[]> {
  const { data, error } = await supabase.from("booking_actions").select("*").order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return data;
}

export async function moveBooking(id: string, booking_date: string, booking_time: string) {
  const { error } = await supabase.from("bookings").update({ booking_date, booking_time }).eq("id", id);
  if (error) throw error;
}

export type StaffMember = { user_id: string; role: "admin" | "manager"; email: string };
export async function staffCall<T = unknown>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("staff-admin", { body });
  if (error) throw error;
  return data as T;
}
