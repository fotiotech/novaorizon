import { cookies } from "next/headers";

export type SiteLocale = "en" | "fr";

export const SITE_LOCALE_COOKIE = "novaorizon_locale";

export function normalizeSiteLocale(
  value: string | null | undefined,
): SiteLocale {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .startsWith("fr")
    ? "fr"
    : "en";
}

/** Locale selected by the storefront visitor (defaults to English). */
export async function getSiteLocale(): Promise<SiteLocale> {
  const store = await cookies();
  return normalizeSiteLocale(store.get(SITE_LOCALE_COOKIE)?.value);
}
