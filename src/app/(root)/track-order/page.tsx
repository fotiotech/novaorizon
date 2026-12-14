// app/track-order/page.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import Spinner from "@/components/Spinner";
import { trackOrder, type OrderTracking } from "@/lib/api/track";

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const humanise = (value?: string | null): string => {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const formatDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
};

const statusPillClass = (value?: string | null): string => {
  const status = String(value ?? "").toLowerCase();
  if (
    ["delivered", "paid", "completed", "fulfilled", "refunded"].includes(status)
  ) {
    return "bg-green-100 text-green-800";
  }
  if (
    ["shipped", "in_transit", "processing", "confirmed", "out_for_delivery"].includes(
      status,
    )
  ) {
    return "bg-blue-100 text-blue-800";
  }
  if (
    ["cancelled", "failed", "returned", "return_requested"].includes(status)
  ) {
    return "bg-red-100 text-red-800";
  }
  return "bg-yellow-100 text-yellow-800";
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(orderNumber: string, contact: string): string | null {
  if (orderNumber.trim().length < 4) {
    return "Enter the order number from your confirmation email or receipt.";
  }
  const trimmed = contact.trim();
  if (!trimmed) {
    return "Enter the email address or phone number used for this order.";
  }
  if (trimmed.includes("@")) {
    if (!EMAIL_RE.test(trimmed)) return "Enter a valid email address.";
    return null;
  }
  const digits = trimmed.replace(/[^\d]/g, "");
  if (digits.length < 8) {
    return "Enter a valid phone number, or the email address used for this order.";
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*                                   Page                                     */
/* -------------------------------------------------------------------------- */

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tracking, setTracking] = useState<OrderTracking | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    const validationError = validate(orderNumber, contact);
    if (validationError) {
      setError(validationError);
      setNotFound(false);
      setTracking(null);
      return;
    }

    setLoading(true);
    setError(null);
    setNotFound(false);
    setTracking(null);

    const result = await trackOrder(orderNumber, contact);
    setLoading(false);

    if (!result.success) {
      setError(result.error);
      setNotFound(result.notFound);
      return;
    }

    setTracking(result.tracking);
  };

  const history = tracking?.statusHistory ?? [];

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <div className="bg-white shadow-sm">
        <div className="container mx-auto max-w-3xl px-4 py-8">
          <h1 className="text-3xl font-bold text-gray-900">Track Your Order</h1>
          <p className="mt-2 text-sm text-gray-500">
            Enter your order number together with the email address or phone
            number used at checkout. No account needed.
          </p>
        </div>
      </div>

      <div className="container mx-auto max-w-3xl px-4 mt-8">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="orderNumber"
                  className="block text-sm font-medium text-gray-700"
                >
                  Order number <span className="text-red-500">*</span>
                </label>
                <input
                  id="orderNumber"
                  name="orderNumber"
                  type="text"
                  autoComplete="off"
                  value={orderNumber}
                  onChange={(e) => {
                    setOrderNumber(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. NOV-2026-00123"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="contact"
                  className="block text-sm font-medium text-gray-700"
                >
                  Email or phone <span className="text-red-500">*</span>
                </label>
                <input
                  id="contact"
                  name="contact"
                  type="text"
                  autoComplete="email"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="you@example.com or +237 6XX XXX XXX"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-4"
              >
                <p className="text-sm text-red-700">{error}</p>
                {notFound && (
                  <p className="mt-1 text-xs text-red-600">
                    Double-check for typos, or{" "}
                    <Link href="/contact" className="underline">
                      contact support
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-gray-400">
                Your order number is in your order confirmation.
              </p>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="mr-2 inline-flex">
                      <Spinner size={16} />
                    </span>
                    Tracking...
                  </>
                ) : (
                  "Track order"
                )}
              </button>
            </div>
          </form>
        </div>

        {tracking && (
          <div className="mt-6 space-y-6">
            {/* Summary card */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    Order
                  </p>
                  <h2 className="text-xl font-bold text-gray-900">
                    #{tracking.orderNumber}
                  </h2>
                  <p className="mt-1 text-xs text-gray-500">
                    Placed on {formatDateTime(tracking.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${statusPillClass(
                      tracking.orderStatus,
                    )}`}
                  >
                    Order: {humanise(tracking.orderStatus)}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${statusPillClass(
                      tracking.paymentStatus,
                    )}`}
                  >
                    Payment: {humanise(tracking.paymentStatus)}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${statusPillClass(
                      tracking.shippingStatus,
                    )}`}
                  >
                    Shipping: {humanise(tracking.shippingStatus)}
                  </span>
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    Tracking number
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-gray-800 break-all">
                    {tracking.trackingNumber || "Available once shipped"}
                  </dd>
                </div>
                <div className="rounded-lg border border-gray-200 p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">
                    Carrier
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-gray-800">
                    {humanise(tracking.carrier) === "—"
                      ? "Not assigned yet"
                      : humanise(tracking.carrier)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Timeline */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">
                Status history
              </h2>
              {history.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">
                  No status updates yet. Check back after your order is
                  processed.
                </p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {history.map((event, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800">
                          {humanise(event.status)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDateTime(event.at)}
                          {event.note ? ` · ${event.note}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}

        <p className="mt-8 text-center text-sm text-gray-500">
          Signed in? See all your orders in{" "}
          <Link href="/profile/myorders" className="text-blue-600 underline">
            My Orders
          </Link>
          . Need help?{" "}
          <Link href="/contact" className="text-blue-600 underline">
            Contact support
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
