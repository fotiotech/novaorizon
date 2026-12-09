"use client";

import React, { FC, ReactNode, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "@/lib/session";
import { useCart } from "@/app/context/CartContext";

interface Product {
  _id: string;
  name?: string;
  mainImage?: string;
  price?: number;
}

interface CheckoutProps {
  width?: string;
  height?: string;
  bgColor?: string;
  textColor?: string;
  product?: Product;
  variant?: string | null;
  sellerListingId?: string | null;
  maxQuantity?: number;
  children: ReactNode;
}

const CheckoutButton: FC<CheckoutProps> = ({
  width = "w-44",
  height = "h-10",
  bgColor = "bg-primary-500", // now uses theme primary
  textColor = "text-primary-foreground",
  product,
  variant,
  sellerListingId,
  maxQuantity,
  children,
}) => {
  const { data: session } = useSession();
  const user = session?.user as any;
  const { addItem } = useCart();
  const router = useRouter();
  const [processing, setProcessing] = useState(false);
  const [adding, setAdding] = useState(false);

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!session) return signIn();

    if (product) {
      setAdding(true);
      try {
        await addItem(
          product._id,
          variant ?? undefined,
          1,
          sellerListingId ?? undefined,
        );
      } catch (error) {
        console.error("Failed to add product to cart:", error);
        setAdding(false);
        return;
      } finally {
        setAdding(false);
      }
    }

    setProcessing(true);
    router.push("/checkout");
  };

  return (
    <button
      title="Check Out"
      type="button"
      onClick={handleClick}
      disabled={adding || processing || (maxQuantity != null && maxQuantity < 1)}
      className={`${width} ${height} ${bgColor} ${textColor} mx-auto rounded-lg shadow-lg font-semibold flex items-center justify-center p-2 hover:opacity-90 disabled:opacity-50 transition`}
    >
      {adding
        ? "Adding..."
        : processing
          ? "Processing..."
          : maxQuantity != null && maxQuantity < 1
            ? "Out of stock"
            : children}
    </button>
  );
};

export default CheckoutButton;
