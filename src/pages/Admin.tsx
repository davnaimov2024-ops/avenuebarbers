import { FormEvent, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { approveReview, deleteReview, fetchAllReviews, adminReviewsKey, localizeReview, reviewsKey } from "@/lib/reviews";
import { deleteBooking, adminBookingsKey, busySlotsKey, fetchAllBookings, setBookingStatus, moveBooking, receiptUrl, fetchBookingActions, bookingActionsKey, BOOKING_STATUSES, type Booking, type BookingStatus } from "@/lib/bookings";
import { formatPrice } from "@/lib/catalog";
import AdminCommerce from "@/components/AdminCommerce";
import AdminStaff from "@/components/AdminStaff";
import { nowInShop } from "@/lib/slots";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const Admin = () => {
  const { t, lang } = useLanguage();
  const a = t.admin;
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [role, setRole] = useState<"admin" | "manager" | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>("all");
  const [extendBy, setExtendBy] = useState<Record<string, number>>({});
  const [moveTo, setMoveTo] = useState<Record<string, { date: string; time: string }>>({});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  type Tab = "bookings" | "history" | "reviews" | "services" | "tools" | "orders" | "settings" | "staff";
  const [tab, setTab] = useState<Tab>("bookings");
  const [filter, setFilter] = useState<"all" | "today" | "date">("all");
  const [filterDate, setFilterDate] = useState(nowInShop().date);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, value) => setSession(value));
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); setRole(null); return; }
    void (async () => {
      const id = session.user.id;
      const admin = (await supabase.rpc("has_role", { _user_id: id, _role: "admin" })).data === true;
      const manager = !admin && (await supabase.rpc("has_role", { _user_id: id, _role: "manager" })).data === true;
      setRole(admin ? "admin" : manager ? "manager" : null); setIsAdmin(admin || manager);
    })();
  }, [session]);

  const reviewsQuery = useQuery({ queryKey: adminReviewsKey, queryFn: fetchAllReviews, enabled: role === "admin", refetchInterval: 10000 });
  const bookingsQuery = useQuery({ queryKey: adminBookingsKey, queryFn: fetchAllBookings, enabled: !!isAdmin, refetchInterval: 10000 });
  const reviews = reviewsQuery.data ?? [];
  const bookings = bookingsQuery.data ?? [];
  const actionsQuery = useQuery({ queryKey: bookingActionsKey, queryFn: fetchBookingActions, enabled: !!isAdmin && tab === "history", refetchInterval: 10000 });
  const filteredBookings = bookings.filter(booking =>
    (filter === "all" || booking.booking_date === (filter === "today" ? nowInShop().date : filterDate)) &&
    (statusFilter === "all" || booking.status === statusFilter),
  );
  const refreshBooking = async (booking: Booking) => {
    await qc.invalidateQueries({ queryKey: adminBookingsKey });
    await qc.invalidateQueries({ queryKey: ["bookings"] });
    await qc.invalidateQueries({ queryKey: busySlotsKey(booking.booking_date) });
  };
  const extend = async (booking: Booking) => {
    setBusy(booking.id); setMsg("");
    const { error } = await supabase.rpc("extend_booking", { _id: booking.id, _minutes: extendBy[booking.id] ?? 20 });
    if (error) setMsg(t.commerce.conflict); else { setMsg(t.commerce.saved); await refreshBooking(booking); }
    setBusy(null);
  };
  const move = async (booking: Booking) => {
    const target = moveTo[booking.id]; if (!target?.date || !target.time) return;
    setBusy(booking.id); setMsg("");
    try { await moveBooking(booking.id, target.date, target.time); setMsg(t.commerce.saved); await refreshBooking(booking); }
    catch { setMsg(a.moveError); } finally { setBusy(null); }
  };
  const openReceipt = async (path: string) => {
    const w = window.open("", "_blank");
    try { const url = await receiptUrl(path); if (w) w.location.href = url; else window.location.href = url; }
    catch { w?.close(); setMsg(a.receiptError); }
  };

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase() === "avenueadmin" ? "admin@avenue.tj" : email.trim(), password });
    if (error) setMsg(a.loginError);
  };

  const approve = async (id: string) => {
    setBusy(id);
    setMsg("");
    try {
      await approveReview(id);
      await qc.invalidateQueries({ queryKey: reviewsKey });
      await qc.invalidateQueries({ queryKey: adminReviewsKey });
    } catch { setMsg(a.approveError); }
    finally { setBusy(null); }
  };

  const remove = async (id: string) => {
    setBusy(id);
    setMsg("");
    try {
      await deleteReview(id);
      await qc.invalidateQueries({ queryKey: reviewsKey });
      await qc.invalidateQueries({ queryKey: adminReviewsKey });
    } catch { setMsg(a.deleteError); }
    finally { setBusy(null); }
  };

  const changeStatus = async (booking: Booking, status: BookingStatus) => {
    setBusy(booking.id);
    setMsg("");
    try {
      await setBookingStatus(booking.id, status);
      await refreshBooking(booking);
    } catch { setMsg(a.statusError); }
    finally { setBusy(null); }
  };

  const removeBooking = async (booking: Booking) => {
    setBusy(booking.id);
    setMsg("");
    try {
      await deleteBooking(booking);
      await refreshBooking(booking);
    } catch { setMsg(a.bookingDeleteError); }
    finally { setBusy(null); }
  };

  const statusLabel = (status: string) =>
    ({ completed: a.statusCompleted, cancelled: a.statusCancelled, pending_payment: a.statusPending, payment_review: a.statusReview, confirmed: a.statusConfirmed, rejected: a.statusRejected } as Record<string, string>)[status] ?? a.statusActive;
  const tabs: [Tab, string][] = role === "admin"
    ? [["bookings", a.tabBookings], ["history", a.history], ["reviews", a.tabReviews], ["services", t.commerce.services], ["tools", t.commerce.tools], ["orders", t.commerce.orders], ["settings", a.tabSettings], ["staff", a.tabStaff]]
    : [["bookings", a.tabBookings]];

  return (
    <main className="min-h-screen section-padding py-12 max-w-[1000px] mx-auto">
      <div className="flex items-center justify-between gap-4 mb-10">
        <h1 className="section-title">{a.title}</h1>
        <div className="flex items-center gap-3"><LanguageSwitcher /><Button asChild variant="ghost"><a href="/">{a.home}</a></Button></div>
      </div>
      {!ready ? <p role="status">{a.loading}</p> : !session ? (
        <form onSubmit={login} className="flex flex-col gap-4 max-w-sm">
          <label className="text-sm">{a.email}<Input type="text" autoCapitalize="none" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} className="mt-1" /></label>
          <label className="text-sm">{a.password}<Input type="password" required minLength={6} value={password} onChange={event => setPassword(event.target.value)} className="mt-1" /></label>
          <div className="flex gap-3"><Button type="submit" variant="outline">{a.login}</Button></div>
          {msg && <p role="alert" className="text-sm">{msg}</p>}
        </form>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-6 text-sm text-muted-foreground gap-4"><span className="break-all">{session.user.email}</span><Button variant="ghost" onClick={() => void supabase.auth.signOut()}>{a.logout}</Button></div>
          {isAdmin === null ? <p role="status">{a.loading}</p> : !isAdmin ? <p role="alert">{a.denied}</p> : (
            <>
              <div className="flex flex-wrap gap-2 border-b border-border mb-8 pb-2" role="tablist">
                {tabs.map(([key, label]) => <Button key={key} role="tab" aria-selected={tab === key} variant={tab === key ? "secondary" : "ghost"} onClick={() => { setTab(key); setMsg(""); }}>{label}</Button>)}
              </div>
              {role === "admin" && (tab === "services" || tab === "tools" || tab === "orders" || tab === "settings") && <AdminCommerce mode={tab} />}
              {role === "admin" && tab === "staff" && <AdminStaff />}
              {role === "admin" && tab === "history" && (
                <section role="tabpanel">
                  <h2 className="font-display text-2xl mb-5">{a.history}</h2>
                  {actionsQuery.isPending ? <p role="status">{a.loading}</p> : actionsQuery.isError ? <p role="alert">{a.bookingsError}</p> : actionsQuery.data.length === 0 ? <p>{a.historyEmpty}</p> :
                    <ul>{actionsQuery.data.map(x => <li key={x.id} className="border-t border-border py-3 text-sm"><span className="text-muted-foreground">{new Date(x.created_at).toLocaleString(lang === "ru" ? "ru-RU" : "tg-TJ", { timeZone: "Asia/Dushanbe" })}</span> · {x.actor_name} ({x.source}) · {x.action === "extend" ? t.commerce.historyExtend : x.action === "move" ? t.commerce.historyMove : t.commerce.historyStatus}: {x.action === "status" ? `${statusLabel(x.from_value ?? "")} → ${statusLabel(x.to_value ?? "")}` : `${x.from_value ?? ""} → ${x.to_value ?? ""}`}</li>)}</ul>}
                </section>
              )}
              {role === "admin" && tab === "reviews" && (
                <section role="tabpanel">
                  {reviewsQuery.isPending ? <p role="status">{a.loading}</p> : reviewsQuery.isError ? <div role="alert"><p>{a.loadError}</p><Button variant="ghost" onClick={() => void reviewsQuery.refetch()}>{a.retry}</Button></div> :
                    reviews.length === 0 ? <p>{a.empty}</p> : (
                      <ul className="flex flex-col">
                        {reviews.map(review => {
                          const item = localizeReview(review, lang);
                          return (
                            <li key={review.id} className="border-t border-border py-5 flex items-start justify-between gap-4">
                              <div className="min-w-0"><p className="break-words">«{item.text}»</p><p className="text-sm text-muted-foreground mt-2">{item.name} · {"★".repeat(item.rating)}{!review.approved && ` · ${a.pending}`}</p></div>
                              <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                                {!review.approved && <Button variant="outline" disabled={busy === review.id} onClick={() => void approve(review.id)}>{a.approve}</Button>}
                                <AlertDialog>
                                  <AlertDialogTrigger asChild><Button variant="outline" disabled={busy === review.id}>{busy === review.id ? a.saving : a.delete}</Button></AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader><AlertDialogTitle>{a.confirmTitle}</AlertDialogTitle><AlertDialogDescription>{a.confirmBody}</AlertDialogDescription></AlertDialogHeader>
                                    <AlertDialogFooter><AlertDialogCancel>{a.cancel}</AlertDialogCancel><AlertDialogAction onClick={() => void remove(review.id)}>{a.delete}</AlertDialogAction></AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                </section>
              )}

              {tab === "bookings" && (
                <section role="tabpanel">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                    <h2 className="font-display text-2xl">{a.bookingsTitle}</h2>
                    <div className="flex flex-wrap items-end gap-2">
                      <Button variant={filter === "all" ? "secondary" : "outline"} onClick={() => setFilter("all")}>{a.filterAll}</Button>
                      <Button variant={filter === "today" ? "secondary" : "outline"} onClick={() => setFilter("today")}>{a.filterToday}</Button>
                      <label className="text-sm">{a.filterStatus}<select className="field mt-1 w-auto block" value={statusFilter} onChange={event => setStatusFilter(event.target.value as "all" | BookingStatus)}><option value="all">{a.allStatuses}</option>{BOOKING_STATUSES.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}</select></label>
                      <label className="text-sm">{a.filterDate}<Input type="date" value={filterDate} onChange={event => { setFilterDate(event.target.value); setFilter("date"); }} className="mt-1 w-auto" /></label>
                    </div>
                  </div>
                  {bookingsQuery.isPending ? <p role="status">{a.loading}</p> : bookingsQuery.isError ? <div role="alert"><p>{a.bookingsError}</p><Button variant="ghost" onClick={() => void bookingsQuery.refetch()}>{a.retry}</Button></div> :
                    filteredBookings.length === 0 ? <p>{a.bookingsEmpty}</p> : (
                      <ul className="flex flex-col">
                        {filteredBookings.map(booking => (
                          <li key={booking.id} className="border-t border-border py-5 flex flex-col gap-4">
                            <div className="grid sm:grid-cols-[1fr_1fr_1.4fr] gap-3 min-w-0">
                              <div><p className="font-medium">{booking.booking_date} · {booking.booking_time}</p><p className="text-sm text-muted-foreground mt-1">{statusLabel(booking.status)}</p></div>
                              <div className="min-w-0"><p className="break-words">{booking.client_name}</p><a href={`tel:${booking.client_phone.replace(/[^+\d]/g, "")}`} className="text-sm underline underline-offset-4 break-all">{booking.client_phone}</a></div>
                              <p className="text-sm break-words">{booking.service_name}</p>
                            </div>
                            {booking.comment && <p className="text-sm text-muted-foreground break-words">{booking.comment}</p>}
                            <p className="text-sm text-muted-foreground">{booking.duration_minutes} {t.commerce.minutes}{booking.total_price !== null && ` · ${formatPrice(booking.total_price)}`}{booking.deposit_amount !== null && ` · ${a.deposit}: ${formatPrice(booking.deposit_amount)}`}{booking.is_home && ` · ${t.commerce.address}: ${booking.address ?? ""}`}</p>
                            <div className="flex flex-wrap gap-2 items-end">
                              {booking.receipt_path && <Button variant="outline" onClick={() => void openReceipt(booking.receipt_path!)}>{a.viewReceipt}</Button>}
                              {booking.status === "payment_review" && <>
                                <Button variant="outline" disabled={busy === booking.id} onClick={() => void changeStatus(booking, "confirmed")}>{a.confirmPayment}</Button>
                                <Button variant="outline" disabled={busy === booking.id} onClick={() => void changeStatus(booking, "rejected")}>{a.rejectPayment}</Button>
                              </>}
                              {(booking.status === "active" || booking.status === "confirmed") && <Button variant="outline" disabled={busy === booking.id} onClick={() => void changeStatus(booking, "completed")}>{a.complete}</Button>}
                              {["active", "confirmed", "pending_payment", "payment_review"].includes(booking.status) && <Button variant="outline" disabled={busy === booking.id} onClick={() => void changeStatus(booking, "cancelled")}>{a.cancelBooking}</Button>}
                              {role === "admin" && (booking.status === "cancelled" || booking.status === "rejected") && (
                                <AlertDialog>
                                  <AlertDialogTrigger asChild><Button variant="outline" disabled={busy === booking.id}>{a.delete}</Button></AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader><AlertDialogTitle>{a.bookingDeleteTitle}</AlertDialogTitle><AlertDialogDescription>{a.bookingDeleteBody}</AlertDialogDescription></AlertDialogHeader>
                                    <AlertDialogFooter><AlertDialogCancel>{a.cancel}</AlertDialogCancel><AlertDialogAction onClick={() => void removeBooking(booking)}>{a.delete}</AlertDialogAction></AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              )}
                            </div>
                            {["active", "confirmed", "payment_review"].includes(booking.status) && (
                              <div className="flex flex-wrap gap-2 items-end">
                                <label className="text-sm">{t.commerce.extendMinutes}<Input type="number" min="1" max="480" value={extendBy[booking.id] ?? 20} onChange={e => setExtendBy({ ...extendBy, [booking.id]: Number(e.target.value) })} className="mt-1 w-24" /></label>
                                <Button variant="outline" disabled={busy === booking.id} onClick={() => void extend(booking)}>{t.commerce.extend}</Button>
                                <Input type="date" aria-label={a.filterDate} value={moveTo[booking.id]?.date ?? booking.booking_date} onChange={e => setMoveTo({ ...moveTo, [booking.id]: { date: e.target.value, time: moveTo[booking.id]?.time ?? booking.booking_time } })} className="w-auto" />
                                <Input type="time" step="600" aria-label={a.move} value={moveTo[booking.id]?.time ?? booking.booking_time} onChange={e => setMoveTo({ ...moveTo, [booking.id]: { date: moveTo[booking.id]?.date ?? booking.booking_date, time: e.target.value } })} className="w-auto" />
                                <Button variant="outline" disabled={busy === booking.id || !moveTo[booking.id]} onClick={() => void move(booking)}>{a.moveSave}</Button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                </section>
              )}
            </>
          )}
          {msg && <p role="alert" className="text-sm mt-4">{msg}</p>}
        </div>
      )}
    </main>
  );
};

export default Admin;
