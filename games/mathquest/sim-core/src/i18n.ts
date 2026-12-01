export type Locale = "ro" | "en";

export const DEFAULT_LOCALE: Locale = "ro";

export const LOCALE_STORAGE_KEY = "mathquest.locale.v1";

export function parseLocale(raw: string | null): Locale {
  return raw === "ro" || raw === "en" ? raw : DEFAULT_LOCALE;
}
