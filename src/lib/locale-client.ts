"use client";

export type SiteLocale = "en" | "fr";

const ONE_YEAR = 60 * 60 * 24 * 365;

function normalize(value: string | null | undefined): SiteLocale {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .startsWith("fr")
    ? "fr"
    : "en";
}

/**
 * Persists the storefront language in a cookie so server components (for
 * example the CMS pages) can fetch the matching translated content.
 */
export function persistSiteLocale(locale: string): SiteLocale {
  const next = normalize(locale);
  if (typeof document !== "undefined") {
    document.cookie = `novaorizon_locale=${next};path=/;max-age=${ONE_YEAR};samesite=lax`;
  }
  return next;
}

/** Reads the current storefront language in a client component. */
export function getSiteLocaleFromCookie(): SiteLocale {
  if (typeof document === "undefined") return "en";
  const match = document.cookie.match(
    /(?:^|;\s*)novaorizon_locale=(en|fr)(?:;|$)/,
  );
  return normalize(match?.[1]);
}
