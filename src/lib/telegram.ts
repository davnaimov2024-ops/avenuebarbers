export const CLIENT_BOT_USERNAME = "avenue_barbers_bot";

/**
 * TODO (Давид): поменяй false на true, когда клиентский бот подключён и проверен.
 * Пока false, на сайте нет кнопки "Напоминания в Telegram".
 */
export const CLIENT_BOT_ENABLED = false;

/** Deep link: the bot receives "/start <pay_token>_<lang>" and links the chat to the booking's phone. */
export const clientBotLink = (payToken: string, lang: "ru" | "tg") =>
  `https://t.me/${CLIENT_BOT_USERNAME}?start=${payToken}_${lang}`;
