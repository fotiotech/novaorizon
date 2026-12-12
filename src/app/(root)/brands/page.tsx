import type { Metadata } from "next";
import Link from "next/link";
import { apiData } from "@/lib/server-api";
import { slugifyContent } from "@/components/content/ContentGrid";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Brands",
  description: "Shop the brands available on Novaorizon.",
  alternates: { canonical: "/brands" },
};

interface Brand {
  _id: string;
  name?: string;
  url_slug?: string | null;
  logoUrl?: string | null;
  description?: string | null;
}

export default async function BrandsPage() {
  let brands: Brand[] = [];
  try {
    const rows = await apiData<Brand[]>("/catalog/brands");
    brands = Array.isArray(rows) ? rows : [];
  } catch {
    brands = [];
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Brands</h1>
      {brands.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          No brands to show yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {brands.map((brand) => {
            const name = brand.name || "Brand";
            const slug = brand.url_slug || slugifyContent(name);
            return (
              <Link
                key={String(brand._id)}
                href={`/brands/${slug}/${brand._id}`}
                className="group flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-5 text-center transition hover:shadow-md"
              >
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-muted p-2">
                  {brand.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={brand.logoUrl}
                      alt={`${name} logo`}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-lg font-bold text-muted-foreground">
                      {name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <span className="text-sm font-semibold group-hover:text-primary">
                  {name}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
