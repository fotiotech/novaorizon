"use client";

import { persistSiteLocale, type SiteLocale } from "@/lib/locale-client";

/**
 * Storefront language switch. Persists the choice in a cookie (read by server
 * components for localized CMS content) and reloads the page.
 */
export default function LanguageSwitcher({ locale = "en" }: { locale?: SiteLocale }) {
  const changeLanguage = (value: string) => {
    persistSiteLocale(value);
    if (typeof window !== "undefined") window.location.reload();
  };

  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <span className="sr-only">Language</span>
      <select
        name="language"
        value={locale}
        onChange={(event) => changeLanguage(event.target.value)}
        className="rounded-md border border-border bg-background px-2 py-1 text-xs"
        aria-label="Language"
      >
        <option value="en">English</option>
        <option value="fr">Français</option>
      </select>
    </label>
  );
}
