/**
 * Configuration serveur de next-intl (référencée par `createNextIntlPlugin` dans next.config.js).
 * Permet d'utiliser `getTranslations()` / `getMessages()` dans les server components, toujours sans
 * préfixe d'URL. La locale vient du cookie de langue (voir `server.ts`).
 */

import { getRequestConfig } from "next-intl/server";
import "./catalogs.server";
import { DEFAULT_TIME_ZONE } from "./config";
import { getMessages } from "./messages";
import { getRequestLocale } from "./server";

export default getRequestConfig(async () => {
  const locale = await getRequestLocale();
  return { locale, messages: getMessages(locale), timeZone: DEFAULT_TIME_ZONE };
});
