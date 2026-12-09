export const CLIENT_BOT_USERNAME = "avenue_barbers_bot";

/**
 * Клиентский бот подключён (9 декабря 2026).
 * false спрячет кнопку "Напоминания в Telegram" на сайте.
 */
export const CLIENT_BOT_ENABLED = true;

/** Deep link: the bot receives "/start <pay_token>_<lang>" and links the chat to the booking's phone. */
export const clientBotLink = (payToken: string, lang: "ru" | "tg") =>
  `https://t.me/${CLIENT_BOT_USERNAME}?start=${payToken}_${lang}`;
