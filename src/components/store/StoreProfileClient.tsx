"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { BlockRenderer } from "@/components/content/blocks/BlockRenderer";

type StoreReview = {
  _id: string;
  userName: string;
  userImage?: string | null;
  rating: number;
  reviewText: string;
  verifiedPurchase: boolean;
  createdAt: string;
};

type ReviewableOrder = {
  orderNumber: string;
  deliveredAt: string;
  reviewed: boolean;
  rating: number | null;
  reviewText: string;
};

export default function StoreProfileClient({ slug }: { slug: string }) {
  const router = useRouter();
  const [store, setStore] = useState<any>(null);
  const [reviews, setReviews] = useState<StoreReview[]>([]);
  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [storeBlocks, setStoreBlocks] = useState<any[]>([]);
  const [reviewableOrders, setReviewableOrders] = useState<ReviewableOrder[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followBusy, setFollowBusy] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/stores/${encodeURIComponent(slug)}`, {
        params: { page, pageSize: 10 },
      });
      const data = response.data?.data;
      setStore(data?.store ?? null);
      if (data?.store?._id) {
        try {
          const blockResponse = await api.get("/catalog/blocks", {
            params: { location: "Store", storeId: data.store._id },
          });
          setStoreBlocks(Array.isArray(blockResponse.data?.data) ? blockResponse.data.data : []);
        } catch {
          setStoreBlocks([]);
        }
      } else {
        setStoreBlocks([]);
      }
      setStoreProducts(Array.isArray(data?.products) ? data.products : []);
      setCollections(Array.isArray(data?.collections) ? data.collections : []);
      setPromotions(Array.isArray(data?.promotions) ? data.promotions : []);
      setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
      setReviewableOrders(Array.isArray(data?.reviewableOrders) ? data.reviewableOrders : []);
      setIsFollowing(data?.isFollowing === true);
      setTotalPages(Math.max(1, Number(data?.totalPages) || 1));
    } catch (err: any) {
      setError(err?.response?.data?.error || "Could not load this store.");
    } finally {
      setLoading(false);
    }
  }, [slug, page]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (orderNumber || reviewableOrders.length === 0) return;
    const firstOrder = reviewableOrders[0];
    setOrderNumber(firstOrder.orderNumber);
    if (firstOrder.reviewed) {
      setRating(Number(firstOrder.rating) || 5);
      setReviewText(firstOrder.reviewText ?? "");
    }
  }, [orderNumber, reviewableOrders]);

  const toggleFollow = async () => {
    setFollowBusy(true);
    setNotice("");
    try {
      const response = isFollowing
        ? await api.delete(`/stores/${encodeURIComponent(String(store._id))}/follow`)
        : await api.post(`/stores/${encodeURIComponent(String(store._id))}/follow`);
      setIsFollowing(response.data?.data?.following === true);
      setStore((current: any) => current ? {
        ...current,
        followerCount: Number(response.data?.data?.followerCount) || 0,
      } : current);
    } catch (err: any) {
      if (err?.response?.status === 401) {
        router.push(`/auth/login?callbackUrl=${encodeURIComponent(`/stores/${slug}`)}`);
      } else {
        setNotice(err?.response?.data?.error || "Could not update your follow.");
      }
    } finally {
      setFollowBusy(false);
    }
  };

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!orderNumber) return;
    setReviewBusy(true);
    setNotice("");
    try {
      await api.post(`/stores/${encodeURIComponent(String(store._id))}/reviews`, {
        orderNumber,
        rating,
        reviewText: reviewText.trim(),
      });
      setNotice("Your store review is saved.");
      setPage(1);
      await load();
    } catch (err: any) {
      if (err?.response?.status === 401) {
        router.push(`/auth/login?callbackUrl=${encodeURIComponent(`/stores/${slug}`)}`);
      } else {
        setNotice(err?.response?.data?.error || "Could not save your store review.");
      }
    } finally {
      setReviewBusy(false);
    }
  };

  if (loading && !store) return <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-muted-foreground">Loading store…</div>;
  if (error && !store) return <div className="mx-auto max-w-3xl px-4 py-16 text-center"><h1 className="text-xl font-semibold">Store unavailable</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p></div>;
  if (!store) return null;

  const selectedOrder = reviewableOrders.find((order) => order.orderNumber === orderNumber);

  return (
    <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6">
      <header className="rounded-3xl border border-border bg-card p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Store profile</p>
        <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 10h18M5 10v9h14v-9M4 10l2-6h12l2 6M9 19v-5h6v5" /></svg>
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold">{store.businessName}</h1>
              <p className="mt-1 text-sm text-muted-foreground">On Novaorizon since {new Date(store.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
          <button type="button" onClick={() => void toggleFollow()} disabled={followBusy} className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {followBusy ? "Saving…" : isFollowing ? "Following" : "Follow store"}
          </button>
        </div>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-5 text-sm">
          <span><strong>{Number(store.followerCount) || 0}</strong> followers</span>
          <span><strong>{Number(store.ratingAverage) ? Number(store.ratingAverage).toFixed(1) : "New"}</strong>{Number(store.ratingCount) > 0 ? ` / 5 · ${store.ratingCount} reviews` : " · no store reviews yet"}</span>
          {store.deliveryRegions?.length > 0 && <span className="text-muted-foreground">Delivers to {store.deliveryRegions.join(", ")}</span>}
        </div>
        {store.website && <a className="mt-4 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href={store.website} target="_blank" rel="noreferrer">Visit store website</a>}
      </header>

      {storeBlocks.length > 0 && <BlockRenderer blocks={storeBlocks} />}

      {notice && <p role="status" className="rounded-xl bg-primary/5 px-4 py-3 text-sm">{notice}</p>}

      {promotions.length > 0 && <section className="space-y-4">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Store offers</p><h2 className="mt-1 text-xl font-semibold">Promotions</h2></div>
        {promotions.map((promotion) => <article key={promotion._id} className="overflow-hidden rounded-2xl border border-primary/15 bg-primary/[.035] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{promotion.name}</h3>{promotion.description && <p className="mt-1 text-sm text-muted-foreground">{promotion.description}</p>}</div><span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">{promotion.label}</span></div>
          {promotion.code && <p className="mt-2 text-xs text-muted-foreground">Use code <strong className="tracking-wider text-foreground">{promotion.code}</strong></p>}
          <div className="mt-4 flex gap-3 overflow-x-auto pb-1">{promotion.products.map((product: any) => <StoreProductCard key={product._id} product={product} />)}</div>
        </article>)}
      </section>}

      {collections.length > 0 && <section className="space-y-5">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Curated by this store</p><h2 className="mt-1 text-xl font-semibold">Collections</h2></div>
        {collections.map((collection) => <article key={collection._id} className="space-y-3">
          <div className="flex items-end justify-between gap-3"><div><h3 className="font-semibold">{collection.name}</h3>{collection.description && <p className="mt-1 text-sm text-muted-foreground">{collection.description}</p>}</div><span className="text-xs text-muted-foreground">{collection.products.length} items</span></div>
          <div className="flex gap-3 overflow-x-auto pb-2">{collection.products.map((product: any) => <StoreProductCard key={product._id} product={product} />)}</div>
        </article>)}
      </section>}

      {storeProducts.length > 0 && <section className="space-y-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Available from this store</p><h2 className="mt-1 text-xl font-semibold">Products</h2></div><div className="flex gap-3 overflow-x-auto pb-2">{storeProducts.map((product) => <StoreProductCard key={product._id} product={product} />)}</div></section>}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Verified buyers</p><h2 className="mt-1 text-xl font-semibold">Store reviews</h2></div>
            <span className="text-sm text-muted-foreground">{store.ratingCount ?? 0} total</span>
          </div>
          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No reviews yet. Customers can review after a store delivery is complete.</div>
          ) : reviews.map((review) => (
            <article key={review._id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-4">
                <div><h3 className="font-semibold">{review.userName}</h3><p className="mt-1 text-xs text-muted-foreground">{new Date(review.createdAt).toLocaleDateString()} · Verified purchase</p></div>
                <span className="shrink-0 text-sm font-semibold text-amber-600">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
              </div>
              {review.reviewText && <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{review.reviewText}</p>}
            </article>
          ))}
          {totalPages > 1 && <div className="flex items-center justify-center gap-3 pt-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Previous</button><span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span><button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40">Next</button></div>}
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-card p-5">
          <h2 className="font-semibold">Rate this store</h2>
          <p className="mt-1 text-sm text-muted-foreground">Store feedback is separate from product reviews and is available after delivery.</p>
          {reviewableOrders.length === 0 ? (
            <p className="mt-4 rounded-xl bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">Sign in and complete a delivery from this store to leave a verified review.</p>
          ) : (
            <form onSubmit={submitReview} className="mt-4 space-y-3">
              <label className="block text-xs font-medium text-muted-foreground" htmlFor="store-review-order">Delivered order</label>
              <select id="store-review-order" value={orderNumber} onChange={(event) => {
                const order = reviewableOrders.find((item) => item.orderNumber === event.target.value);
                setOrderNumber(event.target.value);
                setRating(Number(order?.rating) || 5);
                setReviewText(order?.reviewText ?? "");
              }} className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm">
                {reviewableOrders.map((order) => <option key={order.orderNumber} value={order.orderNumber}>{order.orderNumber}{order.reviewed ? " · update review" : " · not reviewed"}</option>)}
              </select>
              <div role="radiogroup" aria-label="Store rating" className="flex gap-1">
                {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} stars`} aria-pressed={rating === value} onClick={() => setRating(value)} className={`text-2xl ${value <= rating ? "text-amber-500" : "text-muted-foreground/40"}`}>★</button>)}
              </div>
              <textarea value={reviewText} onChange={(event) => setReviewText(event.target.value)} maxLength={1000} rows={4} placeholder="How was your experience with this store?" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary" />
              <button type="submit" disabled={reviewBusy || !orderNumber} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{reviewBusy ? "Saving…" : selectedOrder?.reviewed ? "Update review" : "Submit review"}</button>
            </form>
          )}
        </aside>
      </section>
    </main>
  );
}

function StoreProductCard({ product }: { product: any }) {
  return <Link href={`/products/${encodeURIComponent(product.slug || "product")}/${product._id}`} className="w-40 shrink-0 overflow-hidden rounded-xl border border-border bg-card transition hover:-translate-y-0.5 hover:shadow-sm sm:w-48">
    <div className="aspect-square bg-muted/40">{product.image ? <img src={product.image} alt="" className="h-full w-full object-cover" loading="lazy" /> : <div className="grid h-full place-items-center text-muted-foreground"><span className="text-xs">No image</span></div>}</div>
    <div className="p-3"><p className="line-clamp-2 min-h-10 text-sm font-medium">{product.name}</p><p className="mt-1 text-sm font-bold">{Number(product.salePrice ?? product.price).toLocaleString()} CFA {product.salePrice != null && <span className="ml-1 text-xs font-normal text-muted-foreground line-through">{Number(product.price).toLocaleString()}</span>}</p></div>
  </Link>;
}
