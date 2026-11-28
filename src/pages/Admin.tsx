import { FormEvent, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { approveReview, deleteReview, fetchAllReviews, adminReviewsKey, localizeReview, reviewsKey } from "@/lib/reviews";
import { adminBookingsKey, busySlotsKey, fetchAllBookings, setBookingStatus, type Booking, type BookingStatus } from "@/lib/bookings";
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<"reviews" | "bookings">("reviews");
  const [filter, setFilter] = useState<"all" | "today" | "date">("all");
  const [filterDate, setFilterDate] = useState(nowInShop().date);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, value) => setSession(value));
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" }).then(({ data }) => setIsAdmin(data === true));
  }, [session]);

  const reviewsQuery = useQuery({ queryKey: adminReviewsKey, queryFn: fetchAllReviews, enabled: !!isAdmin, refetchInterval: 10000 });
  const bookingsQuery = useQuery({ queryKey: adminBookingsKey, queryFn: fetchAllBookings, enabled: !!isAdmin, refetchInterval: 10000 });
  const reviews = reviewsQuery.data ?? [];
  const bookings = bookingsQuery.data ?? [];
  const filteredBookings = bookings.filter(booking =>
    filter === "all" || booking.booking_date === (filter === "today" ? nowInShop().date : filterDate),
  );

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
      await qc.invalidateQueries({ queryKey: adminBookingsKey });
      await qc.invalidateQueries({ queryKey: busySlotsKey(booking.booking_date) });
    } catch { setMsg(a.statusError); }
    finally { setBusy(null); }
  };

  const statusLabel = (status: string) =>
    status === "completed" ? a.statusCompleted : status === "cancelled" ? a.statusCancelled : a.statusActive;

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
              <div className="flex gap-2 border-b border-border mb-8" role="tablist">
                <Button role="tab" aria-selected={tab === "reviews"} variant={tab === "reviews" ? "secondary" : "ghost"} onClick={() => { setTab("reviews"); setMsg(""); }}>{a.tabReviews}</Button>
                <Button role="tab" aria-selected={tab === "bookings"} variant={tab === "bookings" ? "secondary" : "ghost"} onClick={() => { setTab("bookings"); setMsg(""); }}>{a.tabBookings}</Button>
              </div>

              {tab === "reviews" && (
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
                            {booking.status === "active" && (
                              <div className="flex flex-wrap gap-2">
                                <Button variant="outline" disabled={busy === booking.id} onClick={() => void changeStatus(booking, "completed")}>{a.complete}</Button>
                                <Button variant="outline" disabled={busy === booking.id} onClick={() => void changeStatus(booking, "cancelled")}>{a.cancelBooking}</Button>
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
