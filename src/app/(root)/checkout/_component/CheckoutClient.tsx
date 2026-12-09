"use client";

import React, { useEffect, useMemo, useState, useRef } from "react";
import { useCart } from "@/app/context/CartContext";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUserData } from "@/app/context/UserDataContext";
import OrderSummary from "@/components/cart/OrderSummary";
import { createCheckoutOrderAction } from "@/lib/api/checkout";
import type {
  IAddress,
  IPaymentMethod,
} from "@/app/context/UserDataContext";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/utils/firebaseConfig";
import { toast } from "react-hot-toast";
import { getCarriers, calculateShippingPrice } from "@/lib/api/carrier";
import { findProducts } from "@/lib/api/products";
import Spinner from "@/components/Spinner";
import {
  previewCartDiscounts,
  validatePromotionCode,
  type DiscountResult,
  type Cart as ServerCart,
  type CustomerContext,
} from "@/lib/api/promotions";
import PaymentModal from "./PaymentModal";

// Online payments are intentionally disabled until the gateway is fully
// configured. Guests already use cash on delivery; signed-in customers must
// be steered to it as well.
const ONLINE_PAYMENTS_ENABLED =
  process.env.NEXT_PUBLIC_ONLINE_PAYMENTS_ENABLED === "true";

// ---------- Types ----------
export type CalcShippingPrice = {
  averageDeliveryTime: string;
  basePrice: number;
  region: string;
  shippingPrice: number;
  carrierId?: string;
  carrierName?: string;
};

type CarrierReason =
  | "idle"
  | "loading"
  | "no-products"
  | "no-common"
  | "none-serve-region"
  | "ok";

// ---------- Carrier helpers ----------
function normalizeCarrierIds(raw: any): string[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr
    .map((c) => {
      if (typeof c === "string") return c.trim();
      if (c && typeof c === "object") {
        if (c._id) return String(c._id);
        if (c.id) return String(c.id);
      }
      return "";
    })
    .filter((s) => s.length > 0);
}

function doesCarrierServeAddress(carrier: any, address: any): boolean {
  const regions = carrier?.regionsServed;
  if (!Array.isArray(regions) || regions.length === 0) return true;
  if (!address) return false;

  const addressStrings = [
    address.city,
    address.state,
    address.country,
    address.zipCode,
  ]
    .filter(Boolean)
    .map((s) => String(s).toLowerCase().trim())
    .filter((s) => s.length > 0);

  if (addressStrings.length === 0) return false;

  return regions.some((regionObj: any) => {
    const region = String(regionObj?.region ?? "")
      .toLowerCase()
      .trim();
    if (!region) return false;
    return addressStrings.some(
      (addrStr) => addrStr.includes(region) || region.includes(addrStr),
    );
  });
}

// ---------- Small UI atoms ----------
const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30";

const Section: React.FC<{
  step?: number;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ step, title, subtitle, action, children }) => (
  <section className="border-b border-border pb-6 last:border-0 last:pb-0">
    <header className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          {step !== undefined && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
              {step}
            </span>
          )}
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {action}
    </header>
    {children}
  </section>
);

const Field: React.FC<{
  label?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ label, className = "", children }) => (
  <div className={className}>
    {label && (
      <label className="mb-1 block text-xs font-medium text-muted-foreground">
        {label}
      </label>
    )}
    {children}
  </div>
);

const CheckoutClient = () => {
  const { user, addresses, paymentMethods, loading } = useUserData();
  const { items, tax, discount } = useCart();
  const router = useRouter();

  // ---------- Promotion state ----------
  const [promoInput, setPromoInput] = useState<string>("");
  const [appliedCodes, setAppliedCodes] = useState<string[]>([]);
  const [discountResult, setDiscountResult] = useState<DiscountResult | null>(
    null,
  );
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // ---------- Base state ----------
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] =
    useState<string>("");
  const [roomId, setRoomId] = useState<string>("");
  const [orderNumber, setOrderNumber] = useState<string>("");
  const [processing, setProcessing] = useState<boolean>(false);
  const [processingAction, setProcessingAction] = useState<
    "pay-now" | "cash-on-delivery" | null
  >(null);

  // ---------- Payment modal state ----------
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [activePaymentMethod, setActivePaymentMethod] = useState<string>("");
  const [activePaymentRef, setActivePaymentRef] = useState<string>("");

  // ---------- Carrier & shipping state ----------
  const [selectedCarrierId, setSelectedCarrierId] = useState<string>("");
  const [availableCarriers, setAvailableCarriers] = useState<any[]>([]);
  const [carrierLoading, setCarrierLoading] = useState<boolean>(false);
  const [carrierReason, setCarrierReason] = useState<CarrierReason>("idle");
  const [shippingPrice, setShippingPrice] = useState<CalcShippingPrice | null>(
    null,
  );
  const [shippingLoading, setShippingLoading] = useState<boolean>(false);

  // ---------- Product fetching ----------
  const [cartProducts, setCartProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(false);

  // ---------- Guest form ----------
  const [guestForm, setGuestForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    country: "",
  });
  const [deliveryPhone, setDeliveryPhone] = useState("");

  useEffect(() => {
    if (deliveryPhone) return;
    const phone = (user as any)?.phone;
    if (phone) {
      setDeliveryPhone(
        typeof phone === "string" ? phone : String(phone.e164 || phone.number || ""),
      );
    }
  }, [user, deliveryPhone]);

  const marketplaceDelivery = useMemo(() => {
    const productsById = new Map(
      cartProducts.map((product: any) => [String(product?._id ?? product?.id ?? ""), product]),
    );
    const groups = new Map<string, any>();
    const legacyProductIds = new Set<string>();
    let listedLineCount = 0;
    let legacyLineCount = 0;
    let unavailableSellerLineCount = 0;
    let currentSubtotal = 0;
    const itemPrices: Record<string, number> = {};

    for (const item of items) {
      const itemKey = String(item._id ?? item.productId);
      const product: any = productsById.get(String(item.productId));
      if (!product) {
        const fallback = Number(item.price) || 0;
        itemPrices[itemKey] = fallback;
        currentSubtotal += fallback * Number(item.quantity || 0);
        continue;
      }
      const variant = item.variant
        ? (product.variants ?? []).find((entry: any) =>
            [entry?.variantId, entry?._id, entry?.sku, entry?.value]
              .filter(Boolean)
              .some((value: unknown) => String(value) === String(item.variant)),
          )
        : null;
      const offers: any[] = variant?.sellerOffers ?? product.sellerOffers ?? [];
      const selectedListingId = item.sellerListingId ? String(item.sellerListingId) : "";
      const sorted = [...offers]
        .filter((entry) => !selectedListingId || String(entry.sellerListingId ?? entry._id) === selectedListingId)
        .sort((a, b) => Number(a.price) - Number(b.price));
      if (selectedListingId && sorted.length === 0) {
        unavailableSellerLineCount += 1;
        const fallback = Number(item.price) || 0;
        itemPrices[itemKey] = fallback;
        currentSubtotal += fallback * Number(item.quantity || 0);
        continue;
      }
      const offer = sorted.find((entry) => Number(entry.availableQuantity) >= Number(item.quantity));
      if (sorted.length > 0 && !offer) {
        unavailableSellerLineCount += 1;
        const fallback = Number(sorted[0].price) || Number(item.price) || 0;
        itemPrices[itemKey] = fallback;
        currentSubtotal += fallback * Number(item.quantity || 0);
        continue;
      }
      if (!offer?.sellerId) {
        legacyLineCount += 1;
        legacyProductIds.add(String(item.productId));
        const price = Number(variant?.price) || Number(product.price) || Number(product.listPrice) || Number(item.price) || 0;
        itemPrices[itemKey] = price;
        currentSubtotal += price * Number(item.quantity || 0);
        continue;
      }
      listedLineCount += 1;
      const unitPrice = Number(offer.price) || 0;
      itemPrices[itemKey] = unitPrice;
      currentSubtotal += unitPrice * Number(item.quantity || 0);
      const key = String(offer.sellerId);
      const group = groups.get(key) ?? {
        sellerId: key,
        sellerName: offer.sellerName || "Novaorizon store",
        subtotal: 0,
        deliveryFee: Number(offer.deliveryFee) || 0,
        freeDeliveryThreshold:
          offer.freeDeliveryThreshold == null ? null : Number(offer.freeDeliveryThreshold),
        estimateDays: Number(offer.estimatedDeliveryDays) || 3,
        deliveryRegions: Array.isArray(offer.deliveryRegions)
          ? offer.deliveryRegions.filter(Boolean)
          : [],
        deliveryInstructions: offer.deliveryInstructions || "",
      };
      group.subtotal += (Number(offer.price) || 0) * Number(item.quantity || 0);
      groups.set(key, group);
    }

    const rows = Array.from(groups.values()).map((group) => ({
      ...group,
      deliveryFee:
        group.freeDeliveryThreshold !== null &&
        Number.isFinite(group.freeDeliveryThreshold) &&
        group.subtotal >= group.freeDeliveryThreshold
          ? 0
          : group.deliveryFee,
    }));
    return {
      groups: rows,
      subtotal: currentSubtotal,
      itemPrices,
      listedLineCount,
      legacyLineCount,
      unavailableSellerLineCount,
      legacyProductIds,
      shippingCost: rows.reduce((sum, group) => sum + group.deliveryFee, 0),
    };
  }, [items, cartProducts]);

  const checkoutSubtotal = marketplaceDelivery.subtotal;

  const isSellerMarketplaceCart = marketplaceDelivery.listedLineCount > 0;
  const hasMixedSellerCart =
    isSellerMarketplaceCart && marketplaceDelivery.legacyLineCount > 0;
  const sellerOnlyCart =
    isSellerMarketplaceCart && marketplaceDelivery.legacyLineCount === 0;
  const checkoutShippingCost =
    marketplaceDelivery.shippingCost +
    (marketplaceDelivery.legacyLineCount > 0
      ? Number(shippingPrice?.shippingPrice) || 0
      : 0);
  const contactPhone = user ? deliveryPhone : guestForm.phone;
  const shippingReady =
    !loadingProducts &&
    marketplaceDelivery.unavailableSellerLineCount === 0 &&
    (sellerOnlyCart
      ? true
      : hasMixedSellerCart
        ? false
        : availableCarriers.length > 0);

  // ---------- Ref for synchronous processing lock ----------
  const processingRef = useRef(false);

  // Build the server-side cart payload from local state.
  const buildServerCart = (): ServerCart => {
    const productMap = new Map<string, any>(
      cartProducts.map((p) => [String(p?._id ?? p?.id ?? ""), p]),
    );

    return {
      items: items.map((item) => {
        const p: any = productMap.get(String(item.productId));

        // Product model stores a single `categoryId` (ObjectId, or
        // `{ _id, name }` after findProducts populates it). Wrap it in
        // an array so the storefront evaluator gets a consistent shape.
        // Fall back to the older multi-category keys defensively in
        // case the model changes later.
        const rawCategories =
          p?.categoryId ?? p?.categories ?? p?.categoryIds ?? [];
        const categoryIds: string[] = (
          Array.isArray(rawCategories) ? rawCategories : [rawCategories]
        )
          .filter(Boolean)
          .map((c: any) => (typeof c === "object" ? c?._id : c))
          .filter(Boolean)
          .map(String);

        const rawBrand = p?.brand ?? p?.brandId;
        const brandId = rawBrand
          ? String(typeof rawBrand === "object" ? rawBrand._id : rawBrand)
          : undefined;

        return {
          productId: String(item.productId),
          quantity: item.quantity,
          unitPrice: marketplaceDelivery.itemPrices[String(item._id ?? item.productId)] ?? item.price,
          categoryIds,
          brandId,
        };
      }),
      subtotal: checkoutSubtotal,
      shippingCost: checkoutShippingCost,
    };
  };

  const customerCtx: CustomerContext = {
    customerId: (user as any)?.id ?? null,
    customerGroupIds: ((user as any)?.customerGroupIds ?? []).map(String),
  };

  const getGuestIdentity = () => {
    if (typeof window === "undefined") return "";
    const guestId = document.cookie
      .split("; ")
      .find((row) => row.startsWith("guestId="))
      ?.split("=")[1];
    const sessionId = localStorage.getItem("sessionId") || "";
    return guestId || sessionId;
  };

  // Recompute server-authoritative discounts whenever the cart, shipping,
  // applied codes, or user change.
  useEffect(() => {
    if (items.length === 0) {
      setDiscountResult(null);
      return;
    }
    if (cartProducts.length === 0) return;

    let cancelled = false;

    previewCartDiscounts(buildServerCart(), customerCtx, appliedCodes)
      .then((result) => {
        if (!cancelled) setDiscountResult(result);
      })
      .catch((err) => {
        console.error("Failed to compute discounts:", err);
        if (!cancelled) setDiscountResult(null);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    items,
    checkoutSubtotal,
    checkoutShippingCost,
    appliedCodes,
    (user as any)?.id,
    cartProducts,
  ]);

  // Generate order number and room ID
  useEffect(() => {
    const generateOrderNumber = (): string => {
      const datePart = new Date()
        .toISOString()
        .replace(/[-:ZT.]/g, "")
        .slice(0, 14);
      const randomStr = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();
      return `ORD${datePart}${randomStr}`;
    };
    const newOrderNumber = generateOrderNumber();
    setOrderNumber(newOrderNumber);
    setRoomId(newOrderNumber);
  }, []);

  // Auto-select default address
  useEffect(() => {
    if (user && addresses.length > 0 && !selectedAddressId) {
      const defaultAddr: any = addresses.find((a) => a.isDefault);
      setSelectedAddressId(
        defaultAddr
          ? defaultAddr._id?.toString()
          : (addresses[0]._id || "").toString(),
      );
    }
  }, [addresses, selectedAddressId, user]);

  useEffect(() => {
    if (user) {
      setGuestForm((prev) => ({
        ...prev,
        firstName:
          user?.firstName || user?.name?.split(" ")[0] || prev.firstName,
        lastName:
          user?.lastName ||
          user?.name?.split(" ").slice(1).join(" ") ||
          prev.lastName,
        email: user?.email || prev.email,
      }));
    }
  }, [user]);

  // Auto-select first payment method
  useEffect(() => {
    if (paymentMethods.length > 0 && !selectedPaymentMethodId) {
      const firstPaymentMethod = paymentMethods[0] as IPaymentMethod & {
        _id?: string | { toString(): string };
        id?: string | { toString(): string };
      };
      const firstPaymentMethodId =
        firstPaymentMethod._id?.toString() || firstPaymentMethod.id?.toString();
      if (firstPaymentMethodId) {
        setSelectedPaymentMethodId(firstPaymentMethodId);
      }
    }
  }, [paymentMethods, selectedPaymentMethodId]);

  // Fetch product details
  useEffect(() => {
    if (items.length === 0) {
      setCartProducts([]);
      setAvailableCarriers([]);
      setSelectedCarrierId("");
      setCarrierReason("no-products");
      return;
    }

    const fetchProducts = async () => {
      setLoadingProducts(true);
      try {
        const productIds = items.map((item) => item.productId);
        const products = await Promise.all(
          productIds.map((id) => findProducts(id)),
        );
        const normalized = products.map((p) => (Array.isArray(p) ? p[0] : p));
        setCartProducts(normalized);
      } catch (err) {
        console.error("Failed to load products:", err);
        toast.error("Could not load product details for shipping.");
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchProducts();
  }, [items]);

  // Compute available carriers
  useEffect(() => {
    const legacyProducts = cartProducts.filter((product: any) =>
      marketplaceDelivery.legacyProductIds.has(String(product?._id ?? product?.id ?? "")),
    );
    if (legacyProducts.length === 0) {
      setAvailableCarriers([]);
      setSelectedCarrierId("");
      setCarrierReason(isSellerMarketplaceCart ? "ok" : "no-products");
      return;
    }

    const carrierSets = legacyProducts.map((p) =>
      normalizeCarrierIds(p?.carrier),
    );

    const productsWithCarriers = carrierSets.filter((a) => a.length > 0);

    const allowedIds: string[] | null =
      productsWithCarriers.length === 0
        ? null
        : productsWithCarriers.reduce<string[]>(
            (acc, arr) => acc.filter((id) => arr.includes(id)),
            productsWithCarriers[0],
          );

    if (allowedIds && allowedIds.length === 0) {
      setAvailableCarriers([]);
      setSelectedCarrierId("");
      setCarrierReason("no-common");
      return;
    }

    const selectedAddress = addresses.find(
      (a: any) => a._id?.toString() === selectedAddressId,
    );

    const fetchCarriers = async () => {
      setCarrierLoading(true);
      setCarrierReason("loading");
      try {
        const allCarriers = await getCarriers();

        let pool = allowedIds
          ? allCarriers.filter((c) => allowedIds.includes(String(c._id)))
          : allCarriers;

        if (selectedAddress) {
          const regional = pool.filter((c) =>
            doesCarrierServeAddress(c, selectedAddress),
          );
          if (regional.length > 0) {
            pool = regional;
          } else if (pool.length > 0) {
            setCarrierReason("none-serve-region");
            setAvailableCarriers(pool);
            setSelectedCarrierId(String(pool[0]._id));
            return;
          }
        }

        setAvailableCarriers(pool);
        if (pool.length > 0) {
          setSelectedCarrierId((prev) =>
            pool.some((c) => String(c._id) === prev)
              ? prev
              : String(pool[0]._id),
          );
          setCarrierReason("ok");
        } else {
          setSelectedCarrierId("");
          setCarrierReason(allowedIds ? "no-common" : "none-serve-region");
        }
      } catch (err) {
        console.error("Failed to fetch carriers:", err);
        toast.error("Could not load carrier options.");
        setAvailableCarriers([]);
        setSelectedCarrierId("");
        setCarrierReason("no-products");
      } finally {
        setCarrierLoading(false);
      }
    };

    fetchCarriers();
  }, [cartProducts, addresses, selectedAddressId, marketplaceDelivery, isSellerMarketplaceCart]);

  // Calculate shipping
  useEffect(() => {
    if (marketplaceDelivery.legacyLineCount === 0) {
      setShippingPrice(null);
      return;
    }
    if (!selectedCarrierId || !selectedAddressId) {
      setShippingPrice(null);
      return;
    }

    const selectedAddress = addresses.find(
      (a: any) => a._id?.toString() === selectedAddressId,
    );
    if (!selectedAddress) return;

    const region = selectedAddress.state || selectedAddress.city;
    if (!region) return;

    setShippingLoading(true);
    calculateShippingPrice(selectedCarrierId, region)
      .then((result) => {
        setShippingPrice({
          ...result,
          carrierId: selectedCarrierId,
          carrierName: availableCarriers.find(
            (c) => c._id === selectedCarrierId,
          )?.name,
        });
      })
      .catch((err) => {
        console.error("Error calculating shipping:", err);
        toast.error("Failed to calculate shipping cost.");
      })
      .finally(() => setShippingLoading(false));
  }, [selectedCarrierId, selectedAddressId, addresses, availableCarriers, marketplaceDelivery.legacyLineCount]);

  const selectedAddress = addresses.find(
    (a: any) => a._id?.toString() === selectedAddressId,
  );

  // Build order data
  const addressData =
    user && selectedAddress
      ? {
          street: selectedAddress.street || "",
          city: selectedAddress.city || "",
          region: selectedAddress.state || selectedAddress.city || "",
          address: selectedAddress.street || "",
          country: selectedAddress.country || "",
        }
      : {
          street: guestForm.street || "",
          city: guestForm.city || "",
          region: guestForm.state || guestForm.city || "",
          address: guestForm.street || "",
          country: guestForm.country || "",
        };

  const guestAddressValid =
    !user &&
    guestForm.firstName &&
    guestForm.lastName &&
    guestForm.email &&
    guestForm.street &&
    guestForm.city &&
    guestForm.country &&
    (!isSellerMarketplaceCart || guestForm.phone);

  /**
   * The browser only chooses what to buy, where to ship it, and how to
   * pay. Prices, discounts, shipping and totals are recomputed on the
   * server by createCheckoutOrderAction.
   */
  const buildCheckoutInput = (
    paymentMethod: string,
    paymentMethodId?: string,
    keyOverride?: string,
  ) => ({
    idempotencyKey: keyOverride || orderNumber || undefined,
    items: items.map((item) => ({
      productId: String(item.productId),
      quantity: Number(item.quantity),
      variant: item.variant ? String(item.variant) : undefined,
      sellerListingId: item.sellerListingId ? String(item.sellerListingId) : undefined,
    })),
    appliedCodes,
    carrierId:
      marketplaceDelivery.legacyLineCount > 0
        ? selectedCarrierId || undefined
        : undefined,
    customerPhone: contactPhone || undefined,
    shippingAddress: {
      street: addressData.street,
      city: addressData.city,
      region: addressData.region,
      address: addressData.address,
      country: addressData.country,
      carrier: sellerOnlyCart
        ? "Seller-coordinated delivery"
        : shippingPrice?.carrierName || "",
    },
    billingAddress: {
      street: addressData.street,
      city: addressData.city,
      region: addressData.region,
      address: addressData.address,
      country: addressData.country,
    },
    billingAddressId: selectedAddressId || null,
    paymentMethod,
    paymentMethodId: paymentMethodId || null,
    guest: !user
      ? {
          firstName: guestForm.firstName,
          lastName: guestForm.lastName,
          email: guestForm.email,
          phone: guestForm.phone,
        }
      : undefined,
  });

  const selectedPaymentMethod = paymentMethods.find(
    (pm: any) => pm._id?.toString() === selectedPaymentMethodId,
  );

  const openPaymentModal = (method: string, ref: string) => {
    setActivePaymentMethod(method);
    setActivePaymentRef(ref);
    setPaymentModalOpen(true);
  };

  const closePaymentModal = () => {
    setPaymentModalOpen(false);
  };

  // ---------- Promo handlers ----------
  const handleApplyCode = async () => {
    const code = promoInput.trim();
    if (!code) return;

    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await validatePromotionCode(
        code,
        buildServerCart(),
        customerCtx,
      );
      if (res.ok) {
        const upper = code.toUpperCase();
        setAppliedCodes((prev) =>
          prev.includes(upper) ? prev : [...prev, upper],
        );
        setPromoInput("");
      } else {
        setPromoError(res.reason);
      }
    } catch (err: any) {
      setPromoError(err?.message ?? "Could not apply code");
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemoveCode = (code: string) => {
    setAppliedCodes((prev) => prev.filter((c) => c !== code));
  };

  // ---------- Checkout handlers ----------
  const handlePayNow = async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    setProcessingAction("pay-now");

    let finalOrderNumber = orderNumber;
    if (!finalOrderNumber) {
      const datePart = new Date()
        .toISOString()
        .replace(/[-:ZT.]/g, "")
        .slice(0, 14);
      const randomStr = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();
      finalOrderNumber = `ORD${datePart}${randomStr}`;
      setOrderNumber(finalOrderNumber);
      setRoomId(finalOrderNumber);
    }

    if (
      (!selectedAddressId && !guestAddressValid) ||
      !selectedPaymentMethodId ||
      items.length === 0
    ) {
      toast.error(
        "Please enter your guest details and address, select a payment method, and ensure your cart is not empty.",
      );
      processingRef.current = false;
      setProcessing(false);
      setProcessingAction(null);
      return;
    }

    if (!selectedPaymentMethod) {
      toast.error("Selected payment method not found. Please choose again.");
      processingRef.current = false;
      setProcessing(false);
      setProcessingAction(null);
      return;
    }

    try {
      const result = await createCheckoutOrderAction(
        buildCheckoutInput(
          selectedPaymentMethod.methodType,
          selectedPaymentMethodId,
          finalOrderNumber,
        ),
      );
      if (!result.success) {
        throw new Error(result.error || "Failed to create order");
      }

      const created = result.order;
      setOrderNumber(created.orderNumber);
      setRoomId(created.orderNumber);
      openPaymentModal(selectedPaymentMethod.methodType, created.orderNumber);
    } catch (error: any) {
      console.error("Pay Now error:", error.message || error);
      toast.error(error.message || "Failed to proceed to payment");
    } finally {
      processingRef.current = false;
      setProcessing(false);
      setProcessingAction(null);
    }
  };

  const handleCashOnDelivery = async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    setProcessingAction("cash-on-delivery");

    let finalOrderNumber = orderNumber;
    if (!finalOrderNumber) {
      const datePart = new Date()
        .toISOString()
        .replace(/[-:ZT.]/g, "")
        .slice(0, 14);
      const randomStr = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();
      finalOrderNumber = `ORD${datePart}${randomStr}`;
      setOrderNumber(finalOrderNumber);
      setRoomId(finalOrderNumber);
    }

    if ((!selectedAddressId && !guestAddressValid) || items.length === 0) {
      toast.error(
        "Please enter your guest details and address, and ensure your cart is not empty.",
      );
      processingRef.current = false;
      setProcessing(false);
      setProcessingAction(null);
      return;
    }
    if (isSellerMarketplaceCart && !String(contactPhone || "").trim()) {
      toast.error("Add a phone number so the store can coordinate delivery.");
      processingRef.current = false;
      setProcessing(false);
      setProcessingAction(null);
      return;
    }

    try {
      const result = await createCheckoutOrderAction(
        buildCheckoutInput("CashOnDelivery", undefined, finalOrderNumber),
      );
      if (!result.success) {
        throw new Error(result.error || "Failed to create order");
      }

      const created = result.order;
      setOrderNumber(created.orderNumber);
      setRoomId(created.orderNumber);
      openPaymentModal("CashOnDelivery", created.orderNumber);
    } catch (error: any) {
      console.error("COD order error:", error.message || error);
      toast.error(error.message || "Failed to place order");
    } finally {
      processingRef.current = false;
      setProcessing(false);
      setProcessingAction(null);
    }
  };

  // ---------- Render ----------
  if (loading) {
    return (
      <div className="m-1 p-2 lg:mx-6 lg:p-3 bg-background rounded-xl border border-border">
        <div className="flex h-64 items-center justify-center">
          <Spinner size={40} />
        </div>
      </div>
    );
  }

  return (
    <div className="m-1 p-2 lg:mx-6 lg:p-3 bg-background rounded-xl border border-border">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-6 text-2xl font-bold text-foreground md:text-3xl">
          Checkout
        </h1>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-12">
          {/* Left column */}
          <div className="space-y-6 lg:col-span-3">
            {/* Address */}
            <Section
              step={1}
              title={user ? "Billing address" : "Contact & address"}
              subtitle={
                user
                  ? "Where should we send your order?"
                  : "No account needed — we'll email your receipt."
              }
            >
              {!user && (
                <div className="mb-4 grid gap-3 md:grid-cols-2">
                  <Field label="First name">
                    <input
                      value={guestForm.firstName}
                      onChange={(e) =>
                        setGuestForm((p) => ({
                          ...p,
                          firstName: e.target.value,
                        }))
                      }
                      placeholder="Jane"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Last name">
                    <input
                      value={guestForm.lastName}
                      onChange={(e) =>
                        setGuestForm((p) => ({
                          ...p,
                          lastName: e.target.value,
                        }))
                      }
                      placeholder="Doe"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Email" className="md:col-span-2">
                    <input
                      type="email"
                      value={guestForm.email}
                      onChange={(e) =>
                        setGuestForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="jane@example.com"
                      className={inputClass}
                    />
                  </Field>
                </div>
              )}

              {addresses.length === 0 || !user ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Street" className="md:col-span-2">
                    <input
                      value={guestForm.street}
                      onChange={(e) =>
                        setGuestForm((p) => ({ ...p, street: e.target.value }))
                      }
                      placeholder="123 Main St"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="City">
                    <input
                      value={guestForm.city}
                      onChange={(e) =>
                        setGuestForm((p) => ({ ...p, city: e.target.value }))
                      }
                      placeholder="Douala"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="State / Region">
                    <input
                      value={guestForm.state}
                      onChange={(e) =>
                        setGuestForm((p) => ({ ...p, state: e.target.value }))
                      }
                      placeholder="Littoral"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Country" className="md:col-span-2">
                    <input
                      value={guestForm.country}
                      onChange={(e) =>
                        setGuestForm((p) => ({ ...p, country: e.target.value }))
                      }
                      placeholder="Cameroon"
                      className={inputClass}
                    />
                  </Field>
                </div>
              ) : (
                <div className="space-y-3">
                  <Field label="Saved address">
                    <select
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className={inputClass}
                    >
                      {addresses.map((addr: any) => (
                        <option
                          key={addr._id?.toString()}
                          value={addr._id?.toString()}
                        >
                          {addr.label} – {addr.street}, {addr.city}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {selectedAddress && (
                    <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                      {selectedAddress.street}, {selectedAddress.city}
                      {selectedAddress.state
                        ? `, ${selectedAddress.state}`
                        : ""}
                      {selectedAddress.country
                        ? `, ${selectedAddress.country}`
                        : ""}
                    </div>
                  )}
                  <Link
                    href="/profile/address"
                    className="inline-block text-sm font-medium text-primary hover:underline"
                  >
                    Manage addresses
                  </Link>
                </div>
              )}
              {isSellerMarketplaceCart && (
                <div className="mt-4">
                  <Field label="Phone number for delivery">
                    <input
                      type="tel"
                      value={user ? deliveryPhone : guestForm.phone}
                      onChange={(e) =>
                        user
                          ? setDeliveryPhone(e.target.value)
                          : setGuestForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      placeholder="+237 6XX XXX XXX"
                      className={inputClass}
                    />
                  </Field>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Stores use this number to coordinate delivery and cash on delivery.
                  </p>
                </div>
              )}
            </Section>

            {/* Shipping */}
            <Section
              step={2}
              title="Shipping"
              subtitle={
                sellerOnlyCart
                  ? "Each store arranges delivery for its items."
                  : "Select your preferred carrier."
              }
            >
              {marketplaceDelivery.unavailableSellerLineCount > 0 && (
                <div className="mb-3 rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  A store offer in your cart is no longer available. Remove that item and choose a current offer again.
                </div>
              )}
              {sellerOnlyCart ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-muted/40 px-3 py-3 text-sm text-muted-foreground">
                    Stores arrange delivery directly and collect cash when each package arrives.
                  </div>
                  {marketplaceDelivery.groups.map((group: any) => (
                    <div
                      key={group.sellerId}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-medium text-foreground">{group.sellerName}</p>
                        <p className="text-xs text-muted-foreground">
                          Estimated delivery: {group.estimateDays} day(s)
                        </p>
                        {group.deliveryRegions.length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Delivers to {group.deliveryRegions.join(", ")}
                          </p>
                        )}
                        {group.deliveryInstructions && (
                          <p className="mt-1 text-xs text-muted-foreground">{group.deliveryInstructions}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-semibold text-foreground">
                        {group.deliveryFee > 0 ? `${group.deliveryFee} CFA` : "Free"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : hasMixedSellerCart ? (
                <div className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  Store offers and Novaorizon-managed items need separate checkouts for now.
                </div>
              ) : selectedAddress || !user ? (
                <div className="space-y-3">
                  {loadingProducts || carrierLoading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Spinner size={16} />
                      Loading carriers…
                    </div>
                  ) : availableCarriers.length === 0 ? (
                    <div className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">
                      {carrierReason === "no-products" ? (
                        <>No products in the cart to ship.</>
                      ) : carrierReason === "no-common" ? (
                        <>
                          The items in your cart don&apos;t share a common
                          carrier. Remove an item or contact support.
                        </>
                      ) : (
                        <>
                          We couldn&apos;t find a carrier for your region.
                          Update your address or contact support.
                        </>
                      )}
                    </div>
                  ) : (
                    <>
                      <Field label="Carrier">
                        <select
                          value={selectedCarrierId}
                          onChange={(e) => setSelectedCarrierId(e.target.value)}
                          className={inputClass}
                        >
                          {availableCarriers.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </Field>

                      {carrierReason === "none-serve-region" && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                          We couldn&apos;t match your region to a carrier&apos;s
                          service area. Showing all carriers — please verify the
                          shipping price before placing the order.
                        </p>
                      )}

                      {shippingLoading ? (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Spinner size={16} />
                          Calculating shipping…
                        </div>
                      ) : shippingPrice ? (
                        <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
                          <span className="text-muted-foreground">
                            Estimated delivery:{" "}
                            {shippingPrice.averageDeliveryTime}
                          </span>
                          <span className="font-semibold text-foreground">
                            {shippingPrice.shippingPrice} CFA
                          </span>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Select an address above to see shipping options.
                </p>
              )}
            </Section>

            {/* Payment */}
            <Section
              step={3}
              title="Payment"
              subtitle={
                isSellerMarketplaceCart
                  ? "Cash on delivery only. Each store collects its order total at delivery."
                  : !user
                  ? "Guest checkout pays with cash on delivery."
                  : "Choose how you'd like to pay."
              }
            >
              {isSellerMarketplaceCart ? (
                <div className="rounded-lg bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  Pay each store in cash when its package arrives. Stores coordinate delivery and receive payment directly.
                </div>
              ) : !user && paymentMethods.length === 0 ? (
                <div className="rounded-lg bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  Cash on delivery is the only option for guest checkout.
                </div>
              ) : paymentMethods.length === 0 ? (
                <div className="rounded-lg bg-muted/40 px-4 py-3 text-sm">
                  <p className="text-muted-foreground">
                    You don&apos;t have any saved payment methods yet.
                  </p>
                  <Link
                    href="/profile/payment"
                    className="mt-1 inline-block font-medium text-primary hover:underline"
                  >
                    Add a payment method
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <Field label="Saved method">
                    <select
                      value={selectedPaymentMethodId}
                      onChange={(e) =>
                        setSelectedPaymentMethodId(e.target.value)
                      }
                      className={inputClass}
                    >
                      {paymentMethods.map((pm: any) => (
                        <option
                          key={pm._id?.toString()}
                          value={pm._id?.toString()}
                        >
                          {pm.methodType} –{" "}
                          {pm.methodType === "CreditCard"
                            ? `•••• ${pm.details.last4 || "XXXX"}`
                            : pm.methodType === "MobileMoney"
                              ? `${pm.details.provider} ${pm.details.phoneNumber}`
                              : pm.details.email || ""}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Link
                    href="/profile/payment"
                    className="inline-block text-sm font-medium text-primary hover:underline"
                  >
                    Manage payment methods
                  </Link>
                </div>
              )}
            </Section>

            {/* Promo code */}
            <Section
              step={4}
              title="Promo code"
              subtitle="Have a code? Apply it here."
            >
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      if (promoError) setPromoError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleApplyCode();
                      }
                    }}
                    placeholder="e.g., WELCOME10"
                    className={`${inputClass} font-mono tracking-wide`}
                    disabled={promoLoading}
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyCode()}
                    disabled={promoLoading || !promoInput.trim()}
                    className="shrink-0 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {promoLoading ? "Checking…" : "Apply"}
                  </button>
                </div>

                {promoError && (
                  <p className="text-xs text-destructive">{promoError}</p>
                )}

                {appliedCodes.length > 0 && (
                  <ul className="space-y-1.5">
                    {appliedCodes.map((code) => {
                      const entry = discountResult?.applied.find(
                        (a) => a.code === code,
                      );
                      return (
                        <li
                          key={code}
                          className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="font-mono font-medium text-foreground">
                              {code}
                            </span>
                            {entry ? (
                              <span className="truncate text-xs text-emerald-600">
                                {entry.label} · −{entry.discount}
                              </span>
                            ) : (
                              <span className="truncate text-xs text-muted-foreground">
                                Not applicable to this cart
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCode(code)}
                            className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
                          >
                            Remove
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {discountResult &&
                  discountResult.applied.filter((a) => !a.code).length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        Applied automatically
                      </p>
                      <ul className="space-y-1.5">
                        {discountResult.applied
                          .filter((a) => !a.code)
                          .map((a) => (
                            <li
                              key={a._id}
                              className="flex items-center justify-between rounded-lg bg-emerald-500/5 px-3 py-2 text-sm"
                            >
                              <span className="truncate text-foreground">
                                {a.name}
                              </span>
                              <span className="shrink-0 text-xs text-emerald-600">
                                {a.label} · −{a.discount}
                              </span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
              </div>
            </Section>
          </div>

          {/* Right column — order summary + actions */}
          <div className="lg:col-span-2">
            <div className="lg:sticky lg:top-24">
              <div className="rounded-xl bg-muted/30 p-5">
                <h2 className="mb-4 text-base font-semibold text-foreground">
                  Order summary
                </h2>
                {shippingLoading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner size={16} />
                    Calculating totals…
                  </div>
                ) : (
                  <OrderSummary
                    subtotalOverride={checkoutSubtotal}
                    itemPrices={marketplaceDelivery.itemPrices}
                    shippingPrice={
                      sellerOnlyCart
                        ? {
                            shippingPrice: checkoutShippingCost,
                            averageDeliveryTime: "Delivery arranged by each store",
                            basePrice: checkoutShippingCost,
                            region: addressData.region,
                          }
                        : shippingPrice
                    }
                    discount={discountResult?.totalDiscount ?? discount}
                    appliedPromotions={discountResult?.applied ?? []}
                  />
                )}
              </div>

              <div className="mt-6 space-y-3">
                {!ONLINE_PAYMENTS_ENABLED && (
                  <div className="rounded-lg border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
                    Online payment is not fully configured yet. Please place
                    your order with <strong>Cash on delivery</strong>.
                  </div>
                )}

                {!user || isSellerMarketplaceCart ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleCashOnDelivery();
                    }}
                    disabled={
                      (!selectedAddressId && !guestAddressValid) ||
                      items.length === 0 ||
                      shippingLoading ||
                      promoLoading ||
                      processing ||
                      !shippingReady ||
                      hasMixedSellerCart ||
                      (isSellerMarketplaceCart && !String(contactPhone || "").trim())
                    }
                    className="w-full rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {processingAction === "cash-on-delivery"
                      ? "Placing order…"
                      : "Place order"}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void handlePayNow();
                      }}
                      disabled={
                        !ONLINE_PAYMENTS_ENABLED ||
                        !selectedAddressId ||
                        !selectedPaymentMethodId ||
                        items.length === 0 ||
                        shippingLoading ||
                        promoLoading ||
                        processing ||
                        !shippingReady
                      }
                      title={
                        ONLINE_PAYMENTS_ENABLED
                          ? undefined
                          : "Online payment is not configured yet. Use cash on delivery."
                      }
                      className="w-full rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {!ONLINE_PAYMENTS_ENABLED
                        ? "Pay now unavailable"
                        : processingAction === "pay-now"
                          ? "Processing…"
                          : "Pay now"}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void handleCashOnDelivery();
                      }}
                      disabled={
                        !selectedAddressId ||
                        items.length === 0 ||
                        shippingLoading ||
                        promoLoading ||
                        processing ||
                        !shippingReady ||
                        hasMixedSellerCart ||
                        (isSellerMarketplaceCart && !String(contactPhone || "").trim())
                      }
                      className={`w-full rounded-lg px-6 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        ONLINE_PAYMENTS_ENABLED
                          ? "border border-border bg-background text-foreground hover:bg-muted"
                          : "bg-primary text-primary-foreground hover:bg-primary/90"
                      }`}
                    >
                      {processingAction === "cash-on-delivery"
                        ? "Placing order…"
                        : ONLINE_PAYMENTS_ENABLED
                          ? "Cash on delivery"
                          : "Place order — Cash on delivery"}
                    </button>
                  </>
                )}

                {/* Inline validation summary */}
                <div className="space-y-1 pt-1 text-xs">
                  {!user && !guestAddressValid && (
                    <p className="text-destructive">
                      Complete your contact and address details.
                    </p>
                  )}
                  {user && !selectedAddressId && (
                    <p className="text-destructive">
                      Select a billing address.
                    </p>
                  )}
                  {ONLINE_PAYMENTS_ENABLED && user && !selectedPaymentMethodId && (
                    <p className="text-destructive">Select a payment method.</p>
                  )}
                  {availableCarriers.length === 0 &&
                    !loadingProducts &&
                    !carrierLoading && (
                      <p className="text-destructive">
                        {carrierReason === "no-common"
                          ? "Your cart has no common carrier for all items."
                          : "No carrier available for your region."}
                      </p>
                    )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PaymentModal
        isOpen={paymentModalOpen}
        onClose={closePaymentModal}
        paymentMethod={activePaymentMethod}
        paymentRef={activePaymentRef}
      />
    </div>
  );
};

export default CheckoutClient;
