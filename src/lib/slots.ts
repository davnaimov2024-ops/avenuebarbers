export const SLOT_MINUTES = 40;
export const DAY_START = "10:00";
export const LAST_SLOT = "21:20";
export const TIMEZONE = "Asia/Dushanbe";

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

export function allSlots(): string[] {
  const out: string[] = [];
  for (let m = toMin(DAY_START); m <= toMin(LAST_SLOT); m += SLOT_MINUTES) out.push(toTime(m));
  return out;
}

/** Current date ("YYYY-MM-DD") and time ("HH:MM") in Dushanbe. */
export function nowInShop(now: Date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function freeSlots(date: string, busy: string[], now: Date = new Date()): string[] {
  const { date: today, time } = nowInShop(now);
  if (date < today) return [];
  const taken = new Set(busy);
  return allSlots().filter(s => !taken.has(s) && (date > today || toMin(s) > toMin(time)));
}

export type BusyInterval = { booking_time: string; duration_minutes: number };
export function freeIntervals(date: string, busy: BusyInterval[], duration: number, now: Date = new Date()): string[] {
  if (duration <= 0) return [];
  return freeSlots(date, [], now).filter(slot => {
    const start = toMin(slot);
    return start + duration <= toMin(LAST_SLOT) + SLOT_MINUTES && !busy.some(b => start < toMin(b.booking_time) + b.duration_minutes && toMin(b.booking_time) < start + duration);
  });
}
