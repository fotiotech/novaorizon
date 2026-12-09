"use client";

import { useCart } from "@/app/context/CartContext";
import { useState } from "react";
import { useTrackEvent } from "./EventTracker";

interface Product {
  _id: string;
  name: string;
  image?: string;
  gallery?: string[];
  price: number;
}

interface AddToCartProps {
  product: Product | null;
  /** Selected variant identity (variantId / legacy _id) when applicable. */
  variant?: string | null;
  sellerListingId?: string | null;
  maxQuantity?: number;
  showQuantityWhenInCart?: boolean;
}

// Try several shapes in case the cart line doesn't key on the product _id.
function findCartLine(
  items: any[],
  productId: string,
  variant?: string | null,
  sellerListingId?: string | null,
) {
  if (!Array.isArray(items)) return undefined;
  return items.find((it: any) => {
    const sameProduct =
      it?._id === productId ||
      it?.productId === productId ||
      it?.product?._id === productId;
    if (!sameProduct) return false;
    if (String(it?.variant ?? "") !== String(variant ?? "")) return false;
    return String(it?.sellerListingId ?? "") === String(sellerListingId ?? "");
  });
}

const AddToCart = ({
  product,
  variant,
  sellerListingId,
  maxQuantity,
  showQuantityWhenInCart = true,
}: AddToCartProps) => {
  const track = useTrackEvent();
  const cart = useCart() as any;
  const items: any[] = Array.isArray(cart?.items) ? cart.items : [];
  const addItem = cart?.addItem;
  const loading = !!cart?.loading;
  const [isAdding, setIsAdding] = useState(false);
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const line = showQuantityWhenInCart
    ? findCartLine(items, product._id, variant, sellerListingId)
    : undefined;
  const stockLimit =
    maxQuantity == null
      ? 99
      : Math.max(0, Math.min(99, Math.floor(maxQuantity)));
  const maxAddable = Math.max(0, stockLimit - (Number(line?.quantity) || 0));

  const handleAddToCart = async () => {
    if (!addItem) {
      console.error("[AddToCart] cart context has no addItem()");
      return;
    }
    if (maxAddable <= 0) return;
    const addQuantity = Math.min(quantity, maxAddable);
    setIsAdding(true);
    try {
      await addItem(
        product._id,
        variant ?? undefined,
        addQuantity,
        sellerListingId ?? undefined,
      );

      await track({
        itemId: product._id,
        eventType: "cart_add",
        metadata: { quantity: addQuantity, sellerListingId },
      });

      // 2. Fire the Meta Pixel event
      if (typeof window !== "undefined" && window.fbq) {
        window.fbq("track", "AddToCart", {
          content_ids: product._id, // ID of the product
          content_type: "product",
          content_name: product.name,
          value: product.price * addQuantity,
          currency: "XAF",
        });
      }
    } catch (error) {
      console.error("Failed to add to cart:", error);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="w-full space-y-1.5">
      <div className="flex w-full items-stretch gap-2">
        <div className="flex shrink-0 items-center rounded-lg border border-input bg-background">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={loading || quantity <= 1}
            aria-label="Decrease quantity"
            className="px-3 py-2 text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            −
          </button>
          <span className="min-w-8 px-1 text-center text-sm font-medium text-foreground">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(maxAddable, q + 1))}
            disabled={loading || quantity >= maxAddable}
            aria-label="Increase quantity"
            className="px-3 py-2 text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isAdding || loading || maxAddable <= 0}
          className="flex-1 rounded-lg border border-border bg-accent p-2 font-semibold text-primary-foreground shadow-lg transition hover:bg-primary/90 disabled:opacity-50"
        >
          {isAdding
            ? "Adding..."
            : maxQuantity != null && maxQuantity <= 0
              ? "Out of stock"
              : maxAddable <= 0
              ? "Stock limit reached"
              : "Add To Cart"}
        </button>
      </div>

      {line ? (
        <p className="text-[11px] text-muted-foreground">
          {Number(line.quantity) || 0} already in cart
        </p>
      ) : null}
    </div>
  );
};

export default AddToCart;
