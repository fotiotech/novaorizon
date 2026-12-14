import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { apiData } from "@/lib/server-api";
import { getSiteLocale } from "@/lib/locale";
import SortSelect from "./_component/SortSelect";
import {
  DEFAULT_SORT,
  SORT_OPTIONS,
  SORT_PARAMS,
  type ProductSort,
} from "./_component/sort";

export const metadata: Metadata = {
  title: "All Products",
  description: "Browse the full catalogue of products.",
  alternates: { canonical: "/products" },
};

const PAGE_SIZE = 24;

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function normalizeSort(raw: string): ProductSort {
  return SORT_OPTIONS.some((option) => option.value === raw)
    ? (raw as ProductSort)
    : DEFAULT_SORT;
}

// Simple slugify for product names
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatPrice(value: any): string {
  if (value === undefined || value === null || value === "") return "";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return String(value);
  return `${n.toLocaleString("en-US")} F`;
}

/**
 * Return the first positive, finite numeric candidate.
 * This makes `listPrice` reachable when `price` is 0.
 */
function pickPrice(...candidates: any[]): number {
  for (const c of candidates) {
    if (c === undefined || c === null || c === "") continue;
    const n = typeof c === "number" ? c : Number(c);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
}

/** Builds a `/products` URL while preserving the active sort. */
function pageHref(page: number, sort: ProductSort): string {
  const params = new URLSearchParams();
  if (sort !== DEFAULT_SORT) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/products?${query}` : "/products";
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const locale = await getSiteLocale();

  const sort = normalizeSort(firstValue(params.sort).trim());
  const requestedPage = Number.parseInt(firstValue(params.page), 10);
  const page = Number.isFinite(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1;

  const { sort: sortField, sortDir } = SORT_PARAMS[sort];

  const data = await apiData<{
    products?: Array<{
      _id: string;
      name: string;
      images?: string[];
      price?: number;
      listPrice?: number;
    }>;
    total?: number;
    totalPages?: number;
  }>("/catalog/products", {
    query: {
      page,
      pageSize: PAGE_SIZE,
      sort: sortField,
      sortDir,
      ...(locale === "fr" ? { locale: "fr" } : {}),
    },
  });

  const products = Array.isArray(data?.products) ? data.products : [];
  const total = Number(data?.total) || 0;
  const totalPages = Math.max(1, Number(data?.totalPages) || 1);
  const currentPage = Math.min(page, totalPages);

  if (products.length === 0) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-gray-700">
          {locale === "fr" ? "Aucun produit trouvé" : "No products found"}
        </h1>
        <p className="text-gray-500 mt-2">
          {locale === "fr"
            ? "Revenez plus tard pour découvrir les nouveautés."
            : "Check back later for new arrivals."}
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {locale === "fr" ? "Tous les produits" : "All Products"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {total.toLocaleString(locale === "fr" ? "fr-FR" : "en-US")}{" "}
            {locale === "fr"
              ? "produit" + (total === 1 ? "" : "s")
              : total === 1
                ? "product"
                : "products"}
          </p>
        </div>
        <SortSelect value={sort} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {products.map((product) => {
          const slug = slugify(product.name);
          const imageUrl =
            product.images && product.images.length > 0
              ? product.images[0]
              : "/placeholder.png";

          const displayPrice = pickPrice(product.price, product.listPrice);
          const numericListPrice = Number(product.listPrice) || 0;
          const showListPrice =
            numericListPrice > displayPrice && displayPrice > 0;

          return (
            <Link
              key={product._id}
              href={`/products/${slug}/${product._id}`}
              className="group block bg-card rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden"
            >
              <div className="relative aspect-square bg-gray-100">
                <Image
                  src={imageUrl}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3">
                <h2 className="text-sm font-medium text-foreground line-clamp-2 group-hover:underline">
                  {product.name}
                </h2>
                <div className="flex items-baseline gap-2 mt-1">
                  {displayPrice > 0 ? (
                    <p className="text-sm text-primary font-semibold">
                      {formatPrice(displayPrice)}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Price on request
                    </p>
                  )}
                  {showListPrice && (
                    <p className="text-xs text-muted-foreground line-through">
                      {formatPrice(numericListPrice)}
                    </p>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Server-side pagination */}
      {totalPages > 1 && (
        <nav
          className="mt-8 flex items-center justify-center gap-3"
          aria-label="Pagination"
        >
          {currentPage > 1 ? (
            <Link
              href={pageHref(currentPage - 1, sort)}
              rel="prev"
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
            >
              ← Previous
            </Link>
          ) : (
            <span className="rounded-lg border border-border px-4 py-2 text-sm opacity-40">
              ← Previous
            </span>
          )}

          <span className="text-sm text-muted-foreground">
            Page {currentPage} of {totalPages}
          </span>

          {currentPage < totalPages ? (
            <Link
              href={pageHref(currentPage + 1, sort)}
              rel="next"
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
            >
              Next →
            </Link>
          ) : (
            <span className="rounded-lg border border-border px-4 py-2 text-sm opacity-40">
              Next →
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
