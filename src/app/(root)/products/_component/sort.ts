/**
 * Shared sort definitions for the all-products page. Kept in a plain module
 * (no `"use client"`) so both the server page and the client select can import
 * the same values — importing plain constants from a `"use client"` module into
 * a Server Component is not supported.
 */

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name-asc", label: "Name: A–Z" },
] as const;

export type ProductSort = (typeof SORT_OPTIONS)[number]["value"];

export const DEFAULT_SORT: ProductSort = "featured";

/** Maps the URL `sort` value to the API `sort` / `sortDir` pair. */
export const SORT_PARAMS: Record<
  ProductSort,
  { sort: string; sortDir: "asc" | "desc" }
> = {
  featured: { sort: "createdAt", sortDir: "desc" },
  "price-asc": { sort: "price", sortDir: "asc" },
  "price-desc": { sort: "price", sortDir: "desc" },
  "name-asc": { sort: "name", sortDir: "asc" },
};
