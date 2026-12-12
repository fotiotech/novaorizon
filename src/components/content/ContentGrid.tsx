import Link from "next/link";

/**
 * Product card used by the content-link destination pages
 * (brand, promotion, CMS page) so they match the collection grid.
 */

export interface ContentGridItem {
  _id: string;
  name?: string;
  slug?: string;
  image?: string | null;
  images?: string[];
  price?: number | null;
  listPrice?: number | null;
  href?: string;
  badge?: string | null;
  promotions?: { label?: string | null }[] | null;
}

export function slugifyContent(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatPrice(value: number | null | undefined): string | null {
  if (typeof value !== "number") return null;
  return `${value.toLocaleString("en-US")} F`;
}

export function ContentGridCard({ item }: { item: ContentGridItem }) {
  const id = String(item._id ?? "");
  if (!id) return null;
  const name = item.name || "Product";
  const image = item.image || item.images?.[0] || "";
  const href =
    typeof item.href === "string" && item.href.startsWith("/")
      ? item.href
      : `/products/${slugifyContent(name)}/${id}`;
  const price = formatPrice(item.price ?? null);
  const original =
    typeof item.listPrice === "number" &&
    typeof item.price === "number" &&
    item.listPrice > item.price
      ? formatPrice(item.listPrice)
      : null;
  const promotionLabel =
    item.badge ?? item.promotions?.[0]?.label ?? null;

  return (
    <Link
      href={href}
      className="group block overflow-hidden rounded-xl border border-border bg-card shadow-sm transition hover:shadow-md"
    >
      <div className="relative aspect-square bg-muted">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
            No image
          </div>
        )}
        {promotionLabel ? (
          <span className="absolute left-2 top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
            {promotionLabel}
          </span>
        ) : null}
      </div>
      <div className="p-3">
        <h2 className="line-clamp-2 text-sm font-semibold text-foreground group-hover:underline">
          {name}
        </h2>
        {price ? (
          <div className="mt-1 flex items-baseline gap-2">
            <p className="text-sm font-bold">{price}</p>
            {original ? (
              <p className="text-xs text-muted-foreground line-through">
                {original}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </Link>
  );
}

export function ContentGrid({ items }: { items: ContentGridItem[] }) {
  if (!items || items.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground">Nothing to show yet.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {items.map((item) => (
        <ContentGridCard key={String(item._id)} item={item} />
      ))}
    </div>
  );
}
