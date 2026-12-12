import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentGrid } from "@/components/content/ContentGrid";
import type { ContentGridItem } from "@/components/content/ContentGrid";
import { apiData } from "@/lib/server-api";

/**
 * Promotion detail page.
 *
 * Reached from content blocks (`/promotions/<id>`) and promotion cards. The
 * trailing segment may be an id or a name/code slug; both are resolved through
 * the backend content-link endpoint.
 */

export const dynamic = "force-dynamic";

interface Promotion {
  _id: string;
  name?: string;
  displayLabel?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  code?: string | null;
  calculationType?: string | null;
  discountValue?: number | null;
  startDate?: string | null;
  endDate?: string | null;
}

interface PromotionDetail {
  promotion: Promotion;
  products: unknown[];
}

const OBJECT_ID = /^[a-f0-9]{24}$/i;

async function resolvePromotionId(raw: string): Promise<string> {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (OBJECT_ID.test(value)) return value;
  try {
    const resolved = await apiData<{ id?: string | null }>(
      "/catalog/resolve-link",
      { query: { url: `/promotions/${encodeURIComponent(value)}` } },
    );
    return resolved?.id ? String(resolved.id) : "";
  } catch {
    return "";
  }
}

async function loadPromotion(id: string): Promise<PromotionDetail | null> {
  if (!id) return null;
  try {
    return await apiData<PromotionDetail>(
      `/catalog/promotions/${encodeURIComponent(id)}`,
    );
  } catch {
    return null;
  }
}

function discountLabel(promotion: Promotion): string | null {
  const value = promotion.discountValue;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  switch (promotion.calculationType) {
    case "percentage":
      return `${value}% off`;
    case "fixed_amount":
      return `${value.toLocaleString("en-US")} F off`;
    case "bundle_discount":
      return `${value.toLocaleString("en-US")} F bundle discount`;
    default:
      return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const detail = await loadPromotion(await resolvePromotionId(id));
  if (!detail?.promotion) return { title: "Promotion" };
  const title = detail.promotion.displayLabel || detail.promotion.name || "Promotion";
  return {
    title,
    description: detail.promotion.description || `Shop the ${title} promotion.`,
    alternates: { canonical: `/promotions/${detail.promotion._id}` },
  };
}

export default async function PromotionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await loadPromotion(await resolvePromotionId(id));
  if (!detail?.promotion) notFound();

  const promotion = detail.promotion;
  const products = Array.isArray(detail.products) ? detail.products : [];
  const title = promotion.displayLabel || promotion.name || "Promotion";
  const discount = discountLabel(promotion);

  return (
    <div className="container mx-auto px-4 py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>{" "}
        / <span className="text-foreground">Promotion</span>
      </nav>

      <header className="mb-8 overflow-hidden rounded-2xl border border-border bg-card">
        {promotion.imageUrl ? (
          <div className="aspect-[21/7] w-full bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={promotion.imageUrl}
              alt={title}
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}
        <div className="p-6">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {promotion.description ? (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {promotion.description}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {discount ? (
              <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
                {discount}
              </span>
            ) : null}
            {promotion.code ? (
              <span className="rounded-full border border-border px-3 py-1 text-sm font-semibold">
                Code: {promotion.code}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <section>
        <h2 className="mb-4 text-xl font-bold tracking-tight">
          {products.length} eligible product{products.length === 1 ? "" : "s"}
        </h2>
        <ContentGrid items={products as ContentGridItem[]} />
      </section>
    </div>
  );
}
