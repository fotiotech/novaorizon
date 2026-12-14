"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { cancelOrder, getOrderByNumber } from "@/lib/api/orders";
import BottomSheet from "@/components/ux/BottomSheet";
import Spinner from "@/components/Spinner";
import InvoiceDisplay from "@/components/InvoiceDisplay";

const ORDER_STEPS = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
] as const;
type OrderStep = (typeof ORDER_STEPS)[number];

/** Older orders may still carry "in transit" / "completed". */
const normalizeStatus = (status: string): string => {
  if (status === "in transit") return "shipped";
  if (status === "completed") return "delivered";
  return status;
};

const stepIndex = (status: string): number => {
  const normalized = normalizeStatus(status);
  if (normalized === "return_requested") return ORDER_STEPS.length - 1;
  const idx = ORDER_STEPS.indexOf(normalized as OrderStep);
  return idx === -1 ? -1 : idx;
};

const isTerminal = (status: string) =>
  ["cancelled", "returned", "return_requested"].includes(
    normalizeStatus(status),
  );

// ------------------------------------------------------------------
// Sheet — fetches the full order and renders the details UI
// ------------------------------------------------------------------
interface OrderDetailsSheetProps {
  open: boolean;
  orderNumber: string | null;
  onClose: () => void;
}

const OrderDetailsSheet: React.FC<OrderDetailsSheetProps> = ({
  open,
  orderNumber,
  onClose,
}) => {
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancellationError, setCancellationError] = useState("");
  const [cancellationNotice, setCancellationNotice] = useState("");

  // Fetch on open / when the order number changes
  useEffect(() => {
    if (!open || !orderNumber) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      setCancellationError("");
      setCancellationNotice("");
      try {
        const data = await getOrderByNumber(orderNumber);
        if (cancelled) return;
        if (!data) setError("Order not found");
        else setOrder(data);
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Failed to load order");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, orderNumber]);

  // Reset data when the sheet closes so the next open starts fresh
  useEffect(() => {
    if (!open) {
      setOrder(null);
      setError(null);
      setCancellationError("");
      setCancellationNotice("");
    }
  }, [open]);

  const submitCancellation = async (reason: string) => {
    if (!orderNumber || cancelling) return;
    setCancelling(true);
    setCancellationError("");
    setCancellationNotice("");
    try {
      const result = await cancelOrder(orderNumber, reason);
      if (!result.success) {
        setCancellationError(result.error);
        return;
      }
      const updated = result.order ?? (await getOrderByNumber(orderNumber));
      if (updated) setOrder(updated);
      setCancellationNotice("Your order was cancelled.");
    } catch (requestError: any) {
      setCancellationError(requestError?.message || "Unable to cancel this order.");
    } finally {
      setCancelling(false);
    }
  };

  const statusColor = (status: string) => {
    const map: Record<string, string> = {
      pending: "bg-yellow-100 text-yellow-800",
      confirmed: "bg-blue-100 text-blue-800",
      processing: "bg-blue-100 text-blue-800",
      shipped: "bg-indigo-100 text-indigo-800",
      delivered: "bg-green-100 text-green-800",
      "in transit": "bg-purple-100 text-purple-800",
      completed: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
      returned: "bg-gray-100 text-gray-800",
      return_requested: "bg-amber-100 text-amber-800",
    };
    return map[status] || "bg-gray-100 text-gray-800";
  };

  const paymentStatusColor = (status: string) => {
    const map: Record<string, string> = {
      pending: "bg-yellow-100 text-yellow-800",
      cod_pending: "bg-orange-100 text-orange-800",
      partially_paid: "bg-amber-100 text-amber-800",
      paid: "bg-green-100 text-green-800",
      failed: "bg-red-100 text-red-800",
      cancelled: "bg-gray-100 text-gray-800",
      refunded: "bg-purple-100 text-purple-800",
    };
    return map[status] || "bg-gray-100 text-gray-800";
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={orderNumber ? `Order #${orderNumber}` : "Order Details"}
      panelClassName="md:max-w-3xl md:mx-auto"
    >
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner />
        </div>
      ) : error ? (
        <div className="py-12 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <button
            onClick={onClose}
            className="mt-4 text-sm text-primary hover:underline"
          >
            Close
          </button>
        </div>
      ) : !order ? null : (
        <OrderDetailsContent
          key={orderNumber}
          order={order}
          statusColor={statusColor}
          paymentStatusColor={paymentStatusColor}
          onCancel={submitCancellation}
          cancelling={cancelling}
          cancellationError={cancellationError}
          cancellationNotice={cancellationNotice}
        />
      )}
    </BottomSheet>
  );
};

// ------------------------------------------------------------------
// Content — moved from the OrderTracking page (no page-level wrappers)
// ------------------------------------------------------------------
interface OrderDetailsContentProps {
  order: any;
  statusColor: (status: string) => string;
  paymentStatusColor: (status: string) => string;
  onCancel: (reason: string) => Promise<void>;
  cancelling: boolean;
  cancellationError: string;
  cancellationNotice: string;
}

const OrderDetailsContent: React.FC<OrderDetailsContentProps> = ({
  order,
  statusColor,
  paymentStatusColor,
  onCancel,
  cancelling,
  cancellationError,
  cancellationNotice,
}) => {
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const normalizedOrderStatus = normalizeStatus(order.orderStatus || "");
  const inventoryStatus = String(order.inventoryStatus || "");
  const paymentStatus = String(order.paymentStatus || "");
  const refundStatus = String(order.refundStatus || "");
  const refundComplete = paymentStatus === "refunded" || refundStatus === "completed";
  const canCancel =
    ["pending", "confirmed", "processing"].includes(normalizedOrderStatus) &&
    !["processing", "shortage"].includes(inventoryStatus) &&
    !["cancelled", "refunded"].includes(paymentStatus);
  const currentStatus = order.orderStatus;
  const normalizedStatus = normalizeStatus(currentStatus);
  const currentStepIdx = stepIndex(currentStatus);
  const isTerminalState = isTerminal(currentStatus);

  return (
    <div className="space-y-6">
      {/* Status pills */}
      <div className="flex flex-wrap gap-2">
        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${statusColor(
            currentStatus,
          )}`}
        >
          Order: {normalizedStatus.replace(/_/g, " ")}
        </span>
        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${paymentStatusColor(
            order.paymentStatus,
          )}`}
        >
          Payment: {order.paymentStatus}
        </span>
        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${
            order.shippingStatus === "delivered"
              ? "bg-green-100 text-green-800"
              : order.shippingStatus === "shipped"
                ? "bg-blue-100 text-blue-800"
                : "bg-yellow-100 text-yellow-800"
          }`}
        >
          Shipping: {order.shippingStatus}
        </span>
      </div>

      {Array.isArray(order.sellerFulfillments) && order.sellerFulfillments.length > 0 && (
        <section className="rounded-xl border border-border bg-muted/20 p-4">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Seller delivery and cash collection
          </h3>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Each store allocation includes its delivery fee. For COD orders, the customer pays the store directly when the package arrives.
          </p>
          <div className="mt-3 divide-y divide-border">
            {order.sellerFulfillments.map((fulfillment: any) => {
              const isCod = String(fulfillment.payment?.method ?? "")
                .toLowerCase()
                .replace(/[^a-z]/g, "") === "cashondelivery";
              const paymentState = isCod
                ? fulfillment.codStatus === "collected" ? "COD collected" : "COD due"
                : String(fulfillment.payment?.status ?? "Payment pending").replace(/_/g, " ");
              const returnMessage = fulfillment.returnStatus === "approved_for_return"
                ? "Return approved. The store will refund you after it receives and verifies the items."
                : fulfillment.returnStatus === "seller_refund_due"
                  ? `Returned items were verified. Your ${isCod ? "COD " : ""}refund is due.`
                  : fulfillment.returnStatus === "refunded"
                    ? `The store recorded your ${isCod ? "cash " : ""}refund.`
                    : null;

              return (
                <div key={fulfillment.id} className="grid gap-3 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M3 10h18M5 10v9h14v-9M4 10l2-6h12l2 6M9 19v-5h6v5" />
                        </svg>
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{fulfillment.sellerName || "Store"}</p>
                        <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                          {String(fulfillment.status ?? "unknown").replace(/_/g, " ")} · {paymentState}
                        </p>
                      </div>
                    </div>
                    {fulfillment.deliveryInstructions && (
                      <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{fulfillment.deliveryInstructions}</p>
                    )}
                    {returnMessage && (
                      <p className={`mt-2 text-xs font-medium ${fulfillment.returnStatus === "refunded" ? "text-emerald-700" : "text-amber-700"}`}>
                        {returnMessage}
                      </p>
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-3 sm:block sm:text-right">
                    <p className="font-semibold">
                      {fulfillment.status === "cancelled"
                        ? "Delivery cancelled"
                        : `${Number(fulfillment.payment?.amount ?? fulfillment.codAmount).toLocaleString()} CFA`}
                    </p>
                    {fulfillment.status !== "cancelled" && <p className="text-xs text-muted-foreground">Includes {Number(fulfillment.deliveryFee ?? 0).toLocaleString()} CFA delivery</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Progress / terminal message */}
      {!isTerminalState && currentStepIdx >= 0 ? (
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
            Order Progress
          </h3>
          <div className="relative">
            <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-muted">
              <div
                style={{
                  width: `${
                    (currentStepIdx / (ORDER_STEPS.length - 1)) * 100
                  }%`,
                }}
                className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-blue-500 transition-all duration-500"
              />
            </div>
            <div className="flex justify-between relative">
              {ORDER_STEPS.map((step, idx) => {
                const isActive = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <div
                    key={step}
                    className="flex flex-col items-center flex-1 min-w-0"
                  >
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-medium border-2 ${
                        isActive
                          ? "bg-blue-500 border-blue-500 text-white"
                          : "bg-muted border-border text-muted-foreground"
                      } ${
                        isCurrent
                          ? "ring-2 ring-blue-300 ring-offset-2 ring-offset-background"
                          : ""
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <span
                      className={`mt-1.5 text-[10px] sm:text-xs font-medium capitalize text-center leading-tight ${
                        isActive ? "text-blue-600" : "text-muted-foreground"
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : isTerminalState ? (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-destructive font-medium capitalize text-sm">
            This order is {normalizedStatus.replace(/_/g, " ")}.
          </p>
          <p className="text-xs text-destructive/80 mt-1">
            {normalizedStatus === "cancelled"
              ? "The order was cancelled and will not be processed."
              : order.returnStatus === "approved_for_return"
                ? "Your return was approved. Refund follows after the store receives and verifies the items."
                : order.returnStatus === "items_verified"
                  ? "The returned items were verified. Your refund is now due."
                  : order.returnStatus === "refunded"
                    ? "Your refund has been completed."
                    : normalizedStatus === "return_requested"
                      ? "A return has been requested. Our team will review it and contact you."
                      : "The order was returned. Please contact support if you have any questions."}
          </p>
        </div>
      ) : null}

      {/* Lifecycle timeline */}
      {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && (
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
            Status history
          </h3>
          <ol className="space-y-2">
            {order.statusHistory.map((event: any, index: number) => (
              <li key={index} className="flex items-start gap-2 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                <span className="min-w-0">
                  <span className="font-medium capitalize">
                    {String(event.status ?? "").replace(/_/g, " ")}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {event.at ? new Date(event.at).toLocaleString() : "—"}
                    {event.note ? ` · ${event.note}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Details + Address */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
            Order Details
          </h3>
          <div className="space-y-1 text-sm">
            <p>
              <span className="font-medium">Date:</span>{" "}
              {new Date(order.createdAt).toLocaleString()}
            </p>
            <p>
              <span className="font-medium">Total:</span> {order.total} CFA
            </p>
            <p>
              <span className="font-medium">Subtotal:</span> {order.subtotal}{" "}
              CFA
            </p>
            <p>
              <span className="font-medium">Tax:</span> {order.tax} CFA
            </p>
            <p>
              <span className="font-medium">Shipping Cost:</span>{" "}
              {order.shippingCost} CFA
            </p>
            {order.discount > 0 && (
              <p>
                <span className="font-medium">Discount:</span> -{order.discount}{" "}
                CFA
              </p>
            )}
            {order.couponCode && (
              <p>
                <span className="font-medium">Coupon:</span> {order.couponCode}
              </p>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
            Shipping Address
          </h3>
          <div className="text-sm space-y-0.5">
            <p>{order.shippingAddress?.street}</p>
            <p>{order.shippingAddress?.city}</p>
            <p>{order.shippingAddress?.region}</p>
            <p>{order.shippingAddress?.country}</p>
            {order.shippingAddress?.carrier && (
              <p className="mt-1">
                <span className="font-medium">Carrier:</span>{" "}
                {order.shippingAddress.carrier}
              </p>
            )}
            {order.shippingDate && (
              <p>
                <span className="font-medium">Shipped on:</span>{" "}
                {new Date(order.shippingDate).toLocaleDateString()}
              </p>
            )}
            {order.deliveryDate && (
              <p>
                <span className="font-medium">Delivered on:</span>{" "}
                {new Date(order.deliveryDate).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Products */}
      <div>
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
          Products
        </h3>
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Qty
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Price
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {order.products?.map((item: any, idx: number) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      {item.name}{item.sellerName ? ` · ${item.sellerName}` : ""}
                      {item.sellerCancelled && <span className="ml-2 text-xs text-destructive">Cancelled by seller</span>}
                    </td>
                    <td className="px-3 py-2">{item.quantity}</td>
                    <td className="px-3 py-2">{item.sellerCancelled ? "—" : `${item.price} CFA`}</td>
                    <td className="px-3 py-2">
                      {item.sellerCancelled ? "Cancelled" : `${item.price * item.quantity} CFA`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Complete Payment CTA */}
      {order.paymentStatus !== "paid" && order.paymentMethod !== "CashOnDelivery" && (
        <Link
          href={`/checkout/payment?payment_ref=${order.orderNumber}&paymentMethod=${order.paymentMethod}`}
          className="block w-full text-center bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 rounded-lg transition-colors font-medium"
        >
          Complete Payment
        </Link>
      )}

      {order.paymentMethod === "CashOnDelivery" && !["paid", "cancelled"].includes(order.paymentStatus) && (
        <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
          {order.sellerFulfillments?.length
            ? "No online payment is due. Pay each seller directly in cash when their items are delivered."
            : "Cash on delivery is selected. Pay when the order arrives."}
        </p>
      )}

      {(canCancel || normalizedOrderStatus === "cancelled") && (
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">
              {normalizedOrderStatus === "cancelled" ? "Cancellation" : "Cancel order"}
            </h3>
            {normalizedOrderStatus === "cancelled" && (
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {refundComplete
                  ? "Refund complete"
                  : paymentStatus === "paid"
                    ? refundStatus === "processing"
                      ? "Refund processing"
                      : refundStatus === "failed"
                        ? "Refund needs attention"
                        : "Refund pending"
                  : "Cancelled"}
              </span>
            )}
          </div>

          {normalizedOrderStatus === "cancelled" ? (
            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
              <p>
                {refundComplete
                  ? "Your refund has been processed."
                  : paymentStatus === "paid"
                    ? refundStatus === "processing"
                      ? "Your refund is being processed."
                      : refundStatus === "failed"
                        ? "We could not complete your refund. Please contact support."
                        : "Your refund is pending and will be processed."
                  : "This order was cancelled and will not be processed."}
              </p>
              {order.cancellationReason && (
                <p><span className="font-medium text-foreground">Reason:</span> {order.cancellationReason}</p>
              )}
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                {paymentStatus === "paid"
                  ? `You can cancel before the order ships. Your ${Number(order.refundAmount || order.total || 0).toLocaleString()} CFA refund will be marked pending until it is processed.`
                  : "You can cancel before the order ships. It will not be processed."}
              </p>
              {canCancel && (
                showCancelForm ? (
                  <form
                    className="mt-3 space-y-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (cancelReason.trim()) void onCancel(cancelReason.trim());
                    }}
                  >
                    <label className="block text-sm font-medium" htmlFor="cancel-order-reason">
                      Why are you cancelling?
                    </label>
                    <textarea
                      id="cancel-order-reason"
                      required
                      minLength={3}
                      maxLength={500}
                      value={cancelReason}
                      onChange={(event) => setCancelReason(event.target.value)}
                      disabled={cancelling}
                      rows={3}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                      placeholder="Enter a short reason"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={cancelling || cancelReason.trim().length < 3}
                        className="rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {cancelling ? "Cancelling…" : "Confirm cancellation"}
                      </button>
                      <button
                        type="button"
                        disabled={cancelling}
                        onClick={() => setShowCancelForm(false)}
                        className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                      >
                        Keep order
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(true)}
                    className="mt-3 rounded-lg border border-destructive/40 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5"
                  >
                    Cancel order
                  </button>
                )
              )}
            </>
          )}

          {cancellationError && (
            <p role="alert" className="mt-3 text-sm text-destructive">{cancellationError}</p>
          )}
          {cancellationNotice && (
            <p role="status" className="mt-3 text-sm text-primary">{cancellationNotice}</p>
          )}
        </section>
      )}

      {/* Invoice */}
      {order.paymentStatus === "paid" && (
        <InvoiceDisplay orderNumber={order.orderNumber} />
      )}

      {/* Returns CTA */}
      {order.paymentStatus === "paid" &&
        normalizedOrderStatus === "delivered" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <h3 className="text-sm font-medium text-amber-700">
              Need to return this order?
            </h3>
            <p className="mt-1 text-sm text-amber-700">
              Visit our Returns &amp; Refunds page to submit a return request
              for this order.
            </p>
            <Link
              href={`/returns-refunds?order=${order.orderNumber}`}
              className="mt-3 inline-block rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
            >
              Go to Returns &amp; Refunds →
            </Link>
          </div>
        )}

      {/* Return Reason */}
      {order.returnReason && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h3 className="text-sm font-medium text-amber-700">Return Reason</h3>
          <p className="mt-1 text-sm text-amber-800">{order.returnReason}</p>
        </div>
      )}

      {/* Notes */}
      {order.notes && (
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
            Notes
          </h3>
          <p className="text-sm bg-muted/50 p-3 rounded">{order.notes}</p>
        </div>
      )}
    </div>
  );
};

export default OrderDetailsSheet;
