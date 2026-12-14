"use client";

import { useRouter } from "next/navigation";
import {
  DEFAULT_SORT,
  SORT_OPTIONS,
  type ProductSort,
} from "./sort";

/**
 * URL-driven sort control for the all-products page. Changing the sort
 * navigates with `router.push` and resets pagination to page 1.
 */
export default function SortSelect({ value }: { value: ProductSort }) {
  const router = useRouter();

  const handleChange = (next: string) => {
    const params = new URLSearchParams();
    if (next !== DEFAULT_SORT) params.set("sort", next);
    const query = params.toString();
    router.push(query ? `/products?${query}` : "/products");
  };

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      <span className="whitespace-nowrap">Sort by</span>
      <select
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        className="rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
        aria-label="Sort products"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
