import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentGrid } from "@/components/content/ContentGrid";
import { apiData } from "@/lib/server-api";

/**
 * Brand detail page.
 *
 * Reached from content blocks (`/brands/<slug>/<id>`), the legacy brand store
 * route and product pages. The trailing id is authoritative; the leading slug
 * is cosmetic, so stale slugs keep working.
 */

export const dynamic = "force-dynamic";

interface Brand {
  _id: string;
  name?: string;
  url_slug?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  status?: string;
}

interface BrandProduct {
  _id: string;
  name?: string;
  slug?: string;
  images?: string[];
  price?: number | null;
  listPrice?: number | null;
}

const OBJECT_ID = /^[a-f0-9]{24}$/i;

function isObjectId(value: string) {
  return OBJECT_ID.test(value);
}

async function resolveBrandId(parts: string[]): Promise<string> {
  const tail = parts[parts.length - 1] ?? "";
  if (isObjectId(tail)) return tail;
  try {
    const resolved = await apiData<{ id?: string | null }>(
      "/catalog/resolve-link",
      {
        query: {
          url: `/brands/${parts.map((part) => encodeURIComponent(part)).join("/")}`,
        },
      },
    );
    return resolved?.id ? String(resolved.id) : "";
  } catch {
    return "";
  }
}

async function loadBrand(id: string): Promise<Brand | null> {
  if (!id) return null;
  try {
    const brands = await apiData<Brand[]>("/catalog/brands");
    return (
      (Array.isArray(brands) ? brands : []).find(
        (brand) => String(brand?._id) === id,
      ) ?? null
    );
  } catch {
    return null;
  }
}

async function loadBrandProducts(id: string): Promise<BrandProduct[]> {
  if (!id) return [];
  try {
    const products = await apiData<BrandProduct[]>(
      `/catalog/brands/${encodeURIComponent(id)}/products`,
    );
    return Array.isArray(products) ? products : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ parts: string[] }>;
}): Promise<Metadata> {
  const { parts } = await params;
  const brandId = await resolveBrandId(Array.isArray(parts) ? parts : []);
  const brand = await loadBrand(brandId);
  if (!brand) return { title: "Brand" };
  const name = brand.name || "Brand";
  return {
    title: name,
    description: brand.description || `Shop ${name} products on Novaorizon.`,
    alternates: {
      canonical: `/brands/${brand.url_slug || "brand"}/${brand._id}`,
    },
  };
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ parts: string[] }>;
}) {
  const { parts } = await params;
  const segments = Array.isArray(parts) ? parts : [];
  const brandId = await resolveBrandId(segments);
  if (!brandId) notFound();

  const [brand, products] = await Promise.all([
    loadBrand(brandId),
    loadBrandProducts(brandId),
  ]);
  if (!brand) notFound();

  const name = brand.name || "Brand";

  return (
    <div className="container mx-auto px-4 py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>{" "}
        / <span className="text-foreground">{name}</span>
      </nav>

      <header className="mb-8 flex flex-col items-start gap-4 md:flex-row md:items-center">
        {brand.logoUrl ? (
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-card p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={brand.logoUrl}
              alt={`${name} logo`}
              className="h-full w-full object-contain"
            />
          </div>
        ) : null}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{name}</h1>
          {brand.description ? (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {brand.description}
            </p>
          ) : null}
        </div>
      </header>

      <section>
        <h2 className="mb-4 text-xl font-bold tracking-tight">
          {products.length} product{products.length === 1 ? "" : "s"}
        </h2>
        <ContentGrid items={products} />
      </section>
    </div>
  );
}
