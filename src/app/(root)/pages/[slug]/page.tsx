import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiData } from "@/lib/server-api";
import { getSiteLocale, type SiteLocale } from "@/lib/locale";

/**
 * CMS page rendered by slug (`/pages/<slug>`). Pages are authored in the admin
 * and their HTML body is trusted content.
 */

export const dynamic = "force-dynamic";

interface CmsPage {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string;
  metaTitle?: string;
  metaDescription?: string;
  publishedAt?: string | null;
}

async function loadPage(
  slug: string,
  locale: SiteLocale,
): Promise<CmsPage | null> {
  const value = String(slug || "").trim();
  if (!value) return null;
  try {
    const suffix = locale === "fr" ? "?locale=fr" : "";
    const page = await apiData<CmsPage>(
      `/pages/by-slug/${encodeURIComponent(value)}${suffix}`,
    );
    if (!page || Array.isArray(page)) return null;
    return page;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getSiteLocale();
  const page = await loadPage(slug, locale);
  if (!page) return { title: "Page" };
  return {
    title: page.metaTitle || page.title || "Page",
    description: page.metaDescription || page.excerpt || undefined,
    alternates: { canonical: `/pages/${page.slug || slug}` },
  };
}

export default async function CmsPageView({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getSiteLocale();
  const page = await loadPage(slug, locale);
  if (!page) notFound();

  const title = page.title || "Page";
  const labels =
    locale === "fr"
      ? { home: "Accueil", published: "Publié le" }
      : { home: "Home", published: "Published" };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary">
          {labels.home}
        </Link>{" "}
        / <span className="text-foreground">{title}</span>
      </nav>

      <article>
        <header className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {page.excerpt ? (
            <p className="mt-2 text-muted-foreground">{page.excerpt}</p>
          ) : null}
          {page.publishedAt ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {labels.published}{" "}
              {new Date(page.publishedAt).toLocaleDateString(
                locale === "fr" ? "fr-FR" : "en-US",
                {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                },
              )}
            </p>
          ) : null}
        </header>

        {page.featuredImage ? (
          <div className="mb-6 overflow-hidden rounded-2xl bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={page.featuredImage}
              alt={title}
              className="h-auto w-full object-cover"
            />
          </div>
        ) : null}

        <div
          className="prose prose-neutral max-w-none dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: page.content || "" }}
        />
      </article>
    </div>
  );
}
