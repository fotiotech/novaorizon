import api from "@/lib/api";

/**
 * Public order tracking — `POST /api/checkout/track`.
 *
 * The endpoint is public but requires an order number **and** the matching
 * contact (order email or phone). A mismatch returns 404 on purpose — the API
 * never confirms whether an order exists otherwise.
 */

export interface TrackingEvent {
  status: string;
  at?: string | null;
  note?: string | null;
}

export interface OrderTracking {
  orderNumber: string;
  orderStatus?: string | null;
  paymentStatus?: string | null;
  shippingStatus?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  statusHistory?: TrackingEvent[];
  createdAt?: string | null;
}

export type TrackOrderResult =
  | { success: true; tracking: OrderTracking }
  | { success: false; error: string; notFound: boolean };

export async function trackOrder(
  orderNumber: string,
  contact: string,
): Promise<TrackOrderResult> {
  try {
    const res = await api.post<{ data: OrderTracking }>("/checkout/track", {
      orderNumber: orderNumber.trim(),
      contact: contact.trim(),
    });

    const tracking = res.data?.data;
    if (!tracking) {
      return {
        success: false,
        error: "We could not load tracking details for this order.",
        notFound: false,
      };
    }

    return { success: true, tracking };
  } catch (error: any) {
    const status = error?.response?.status;
    const apiMessage =
      error?.response?.data?.error ?? error?.response?.data?.message;

    if (status === 404) {
      return {
        success: false,
        notFound: true,
        error:
          "No order matches that order number and contact. Check the details and try again.",
      };
    }

    return {
      success: false,
      notFound: false,
      error:
        typeof apiMessage === "string" && apiMessage
          ? apiMessage
          : "Unable to track this order right now. Please try again later.",
    };
  }
}
