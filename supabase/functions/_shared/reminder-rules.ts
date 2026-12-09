// ============================================================
// Правила напоминаний. Здесь место для Давида (см. TODO).
// ============================================================

export type ServiceKind = "haircut" | "beard";

/**
 * TODO (Давид): ЗАМЕНИ на свою функцию.
 * days: сколько дней прошло с последнего визита.
 * service: "haircut" (стрижка) порог 28 дней, "beard" (борода) порог 14 дней.
 * Сейчас здесь заглушка: она работает, но не учитывает service.
 * Твоя версия из редактора подойдёт, добавь только типы: (days: number, service: ServiceKind).
 */
export function shouldRemind(days: number, service: ServiceKind): boolean {
  return days >= 28;
}

/** Определяет тип визита по названию услуги: только борода или обычная стрижка. */
export function serviceKind(serviceName: string): ServiceKind {
  const name = serviceName.toLowerCase();
  const beardOnly = name.includes("бород") && !name.includes("стриж");
  return beardOnly ? "beard" : "haircut";
}
