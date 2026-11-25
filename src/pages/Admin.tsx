import { FormEvent, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { approveReview, deleteReview, fetchAllReviews, adminReviewsKey, localizeReview, reviewsKey } from "@/lib/reviews";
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

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" }).then(({ data }) => setIsAdmin(data === true));
  }, [session]);

  const { data: reviews = [], isPending, isError, refetch } = useQuery({ queryKey: adminReviewsKey, queryFn: fetchAllReviews, enabled: !!isAdmin, refetchInterval: 10000 });

  const login = async (e: FormEvent) => {
    e.preventDefault(); setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMsg(a.loginError);
  };
  const approve = async (id: string) => {
    setBusy(id); setMsg("");
    try { await approveReview(id); await qc.invalidateQueries({ queryKey: reviewsKey }); }
    catch { setMsg(a.approveError); }
    finally { setBusy(null); }
  };
  const remove = async (id: string) => {
    setBusy(id); setMsg("");
    try { await deleteReview(id); await qc.invalidateQueries({ queryKey: reviewsKey }); }
    catch { setMsg(a.deleteError); }
    finally { setBusy(null); }
  };

  return (
    <main className="min-h-screen section-padding py-12 max-w-[800px] mx-auto">
      <div className="flex items-center justify-between gap-4 mb-10">
        <h1 className="section-title">{a.title}</h1>
        <div className="flex items-center gap-3"><LanguageSwitcher /><Button asChild variant="ghost"><a href="/">{a.home}</a></Button></div>
      </div>
      {!ready ? <p role="status">{a.loading}</p> : !session ? (
        <form onSubmit={login} className="flex flex-col gap-4 max-w-sm">
          <label className="text-sm">{a.email}<Input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1" /></label>
          <label className="text-sm">{a.password}<Input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} className="mt-1" /></label>
          <div className="flex gap-3"><Button type="submit" variant="outline">{a.login}</Button></div>
          {msg && <p role="alert" className="text-sm">{msg}</p>}
        </form>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-6 text-sm text-muted-foreground"><span>{session.user.email}</span><Button variant="ghost" onClick={() => void supabase.auth.signOut()}>{a.logout}</Button></div>
          {isAdmin === null ? <p role="status">{a.loading}</p> : !isAdmin ? <p role="alert">{a.denied}</p> :
            isPending ? <p role="status">{a.loading}</p> : isError ? <div role="alert"><p>{a.loadError}</p><Button variant="ghost" onClick={() => void refetch()}>{a.retry}</Button></div> :
            reviews.length === 0 ? <p>{a.empty}</p> : (
              <ul className="flex flex-col">
                {reviews.map(r => { const item = localizeReview(r, lang); return (
                  <li key={r.id} className="border-t border-border py-5 flex items-start justify-between gap-4">
                    <div className="min-w-0"><p className="break-words">«{item.text}»</p><p className="text-sm text-muted-foreground mt-2">{item.name} · {"★".repeat(item.rating)}{!r.approved && ` · ${a.pending}`}</p></div>
                    <div className="flex gap-2 shrink-0">{!r.approved && <Button variant="outline" disabled={busy === r.id} onClick={() => void approve(r.id)}>{a.approve}</Button>}
                    <AlertDialog>
                      <AlertDialogTrigger asChild><Button variant="outline" disabled={busy === r.id}>{busy === r.id ? a.saving : a.delete}</Button></AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader><AlertDialogTitle>{a.confirmTitle}</AlertDialogTitle><AlertDialogDescription>{a.confirmBody}</AlertDialogDescription></AlertDialogHeader>
                        <AlertDialogFooter><AlertDialogCancel>{a.cancel}</AlertDialogCancel><AlertDialogAction onClick={() => void remove(r.id)}>{a.delete}</AlertDialogAction></AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog></div>
                  </li>); })}
              </ul>
            )}
          {msg && <p role="alert" className="text-sm mt-4">{msg}</p>}
        </div>
      )}
    </main>
  );
};
export default Admin;
