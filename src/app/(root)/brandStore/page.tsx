import { Suspense } from "react";
import { redirect } from "next/navigation";
import BrandStoreContent from "./_component/BrandStoreContent";

function BrandStoreFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
    </div>
  );
}

/**
 * Legacy brand route. Content links now use `/brands/<slug>/<id>`, so the old
 * `/brandStore?brandId=<id>` links are redirected to the canonical page.
 */
export default async function BrandStorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawBrandId = params.brandId;
  const brandId = Array.isArray(rawBrandId) ? rawBrandId[0] : rawBrandId;
  if (typeof brandId === "string" && brandId.trim().length > 0) {
    redirect(`/brands/${encodeURIComponent(brandId.trim())}`);
  }

  return (
    <Suspense fallback={<BrandStoreFallback />}>
      <BrandStoreContent />
    </Suspense>
  );
}
