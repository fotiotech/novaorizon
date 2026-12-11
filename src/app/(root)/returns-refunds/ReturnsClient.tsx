// app/returns-refunds/ReturnsClient.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { getOrderByNumber, requestReturn } from "@/lib/api/orders";
import Spinner from "@/components/Spinner";
import { useSearchParams } from "next/navigation";

type LookupState = "idle" | "loading" | "found" | "error";

const ReturnsClient = () => {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("order") || "",
  );
  const [order, setOrder] = useState<any>(null);
  const [state, setState] = useState<LookupState>("idle");
  const [error, setError] = useState<string | null>(null);

  const [returnReason, setReturnReason] = useState("");
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnSuccess, setReturnSuccess] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = orderNumber.trim();
    if (!trimmed) {
      setError("Please enter an order number.");
      setState("error");
      return;
    }

    setState("loading");
    setError(null);
    setOrder(null);
    setReturnSuccess(false);

    try {
      const data = await getOrderByNumber(trimmed);
      if (!data) {
        setError("No order found with that number.");
        setState("error");
      } else {
        setOrder(data);
        setState("found");
      }
    } catch (err: any) {
      setError(err.message || "Failed to load order.");
      setState("error");
    }
  };

  const handleRequestReturn = async () => {
    if (!order?.orderNumber) return;
    setSubmittingReturn(true);
    setReturnError(null);
    try {
      const result = await requestReturn(order.orderNumber, returnReason);
      if (result.success) {
        setOrder((prev: any) => ({
          ...prev,
          orderStatus: "return_requested",
          returnStatus: "requested",
          returnReason: returnReason || prev.returnReason,
        }));
        setReturnReason("");
        setReturnSuccess(true);
      } else {
        setReturnError(result.error || "Unable to submit return request.");
      }
    } catch (requestError: any) {
      setReturnError(requestError?.message || "Unable to submit return request.");
    } finally {
      setSubmittingReturn(false);
    }
  };

  const normalizedOrderStatus = String(order?.orderStatus ?? "")
    .trim()
    .toLowerCase();
  const canRequestReturn =
    order &&
    order.paymentStatus === "paid" &&
    ["delivered", "completed"].includes(normalizedOrderStatus) &&
    !["returned", "return_requested", "cancelled"].includes(
      normalizedOrderStatus,
    );

  const statusColor = (status: string) => {
    const map: Record<string, string> = {
      pending: "bg-yellow-100 text-yellow-800",
      processing: "bg-blue-100 text-blue-800",
      shipped: "bg-indigo-100 text-indigo-800",
      "in transit": "bg-purple-100 text-purple-800",
      completed: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
      returned: "bg-gray-100 text-gray-800",
      return_requested: "bg-amber-100 text-amber-800",
    };
    return map[status] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <div className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Returns &amp; Refunds
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Look up your order to request a return or refund.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 mt-8 max-w-3xl">
        <form
          onSubmit={handleLookup}
          className="bg-white rounded-xl shadow-sm p-6"
        >
          <label
            htmlFor="orderNumber"
            className="block text-sm font-medium text-gray-700"
          >
            Order Number
          </label>
          <div className="mt-2 flex gap-3">
            <input
              id="orderNumber"
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. 6a3f9c2b1d4e8"
              className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={state === "loading"}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {state === "loading" ? "Searching..." : "Find Order"}
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <p className="mt-3 text-xs text-gray-400">
            You can find your order number in the confirmation email or on your{" "}
            <Link
              href="/profile/myorders"
              className="text-blue-600 hover:underline"
            >
              orders page
            </Link>
            .
          </p>
        </form>

        {state === "loading" && (
          <div className="mt-8 flex justify-center">
            <Spinner />
          </div>
        )}

        {state === "found" && order && (
          <div className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap gap-3 mb-6">
              <span
                className={`px-3 py-1 rounded-full text-sm font-medium ${statusColor(
                  order.orderStatus,
                )}`}
              >
                Order: {order.orderStatus}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  order.paymentStatus === "paid"
                    ? "bg-green-100 text-green-800"
                    : "bg-yellow-100 text-yellow-800"
                }`}
              >
                Payment: {order.paymentStatus}
              </span>
            </div>

            {order.returnStatus && order.returnStatus !== "not_requested" && (
              <div className="mb-6 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4" role="status" aria-live="polite">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  {order.returnStatus === "requested" && "Your return request is waiting for review."}
                  {order.returnStatus === "approved_for_return" && "Your return was approved. The store will refund you after it receives and verifies the returned items."}
                  {order.returnStatus === "items_verified" && "The returned items were received and verified. Your refund is now due."}
                  {order.returnStatus === "refunded" && "Your refund has been completed."}
                  {order.returnStatus === "rejected" && "Your return request was declined."}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground">
                  Order Details
                </h3>
                <div className="mt-2 space-y-1 text-sm">
                  <p>
                    <span className="font-medium">Order #:</span>{" "}
                    {order.orderNumber}
                  </p>
                  <p>
                    <span className="font-medium">Date:</span>{" "}
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                  <p>
                    <span className="font-medium">Total:</span> {order.total}{" "}
                    CFA
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-muted-foreground">
                  Shipping Address
                </h3>
                <div className="mt-2 text-sm">
                  <p>{order.shippingAddress.street}</p>
                  <p>{order.shippingAddress.city}</p>
                  <p>{order.shippingAddress.region}</p>
                  <p>{order.shippingAddress.country}</p>
                </div>
              </div>
            </div>

            <div className="mb-6">
                <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
                Products
              </h3>
              <div className="border rounded-lg overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium text-gray-500">
                        Product
                      </th>
                      <th className="px-4 py-2 text-left font-medium text-gray-500">
                        Qty
                      </th>
                      <th className="px-4 py-2 text-left font-medium text-gray-500">
                        Price
                      </th>
                      <th className="px-4 py-2 text-left font-medium text-gray-500">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {order.products.map((item: any, idx: number) => (
                      <tr key={idx}>
                        <td className="px-4 py-2">{item.name}</td>
                        <td className="px-4 py-2">{item.quantity}</td>
                        <td className="px-4 py-2">{item.price} CFA</td>
                        <td className="px-4 py-2">
                          {item.price * item.quantity} CFA
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {returnSuccess && (
              <div className="mb-6 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4" role="status" aria-live="polite">
                <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                  Your return request has been submitted. We&apos;ll review it
                  and get back to you shortly.
                </p>
              </div>
            )}

            {canRequestReturn && !returnSuccess && (
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Request a return
                </h3>
                {order.sellerFulfillments?.length > 0 && (
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    For COD orders, the store handles the cash refund after it receives and verifies the returned items.
                  </p>
                )}
                <label htmlFor="return-reason" className="mt-3 block text-xs font-medium text-muted-foreground">
                  Reason for return
                </label>
                <textarea
                  id="return-reason"
                  value={returnReason}
                  onChange={(e) => { setReturnReason(e.target.value); setReturnError(null); }}
                  placeholder="Tell us why you want to return this order"
                  className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                  rows={3}
                />
                {returnError && <p className="mt-2 text-sm text-destructive" role="alert">{returnError}</p>}
                <button
                  type="button"
                  onClick={handleRequestReturn}
                  disabled={submittingReturn}
                  className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                >
                  {submittingReturn ? "Submitting…" : "Submit return request"}
                </button>
              </div>
            )}

            {!canRequestReturn && !returnSuccess && (
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-sm text-muted-foreground">
                  {order.paymentStatus !== "paid"
                    ? "Only paid orders can be returned or refunded."
                    : `This order is currently marked as "${order.orderStatus}" and cannot be returned. Please contact support if you need help.`}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReturnsClient;
