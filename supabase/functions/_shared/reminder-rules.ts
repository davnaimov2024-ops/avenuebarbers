// ============================================================
// Правила напоминаний.
// ============================================================

export type ServiceKind = "haircut" | "beard";

/**
 * Автор: Давид.
 * days: сколько дней прошло с последнего визита (считает база данных).
 * service: "beard" (борода) напоминаем через 14 дней, иначе (стрижка) через 28.
 */
export const shouldRemind = (days: number, service: ServiceKind): boolean => {
  const haircutTimeDays = 28;
  const beardTimeDays = 14;
  if (service === "beard") {
    return days >= beardTimeDays;
  }
  return days >= haircutTimeDays;
};

/** Тип визита: "beard", если все услуги в записи про бороду или бритьё, иначе "haircut". */
export function serviceKind(serviceName: string): ServiceKind {
  const parts = serviceName.toLowerCase().split("+").map(part => part.trim()).filter(Boolean);
  const isBeard = (part: string) => part.includes("бород") || part.includes("брит");
  return parts.length > 0 && parts.every(isBeard) ? "beard" : "haircut";
}
