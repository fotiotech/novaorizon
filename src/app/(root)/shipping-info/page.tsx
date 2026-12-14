// app/shipping-info/page.tsx
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shipping Information",
  description:
    "Delivery times, shipping fees, order tracking and returns for Novaorizon orders in Cameroon.",
  alternates: { canonical: "/shipping-info" },
  openGraph: {
    type: "article",
    title: "Shipping Information",
    description:
      "Delivery times, shipping fees, order tracking and returns for Novaorizon orders.",
    url: "/shipping-info",
  },
};

export default function ShippingInfoPage() {
  return (
    <main className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto bg-white shadow-lg rounded-lg p-6 sm:p-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Shipping Information
        </h1>
        <p className="text-sm text-gray-500 mb-8">
          Last Updated: December 2026
        </p>

        <div className="prose prose-gray max-w-none">
          <p className="text-gray-700">
            This page explains how Novaorizon delivers your orders, how shipping
            fees are calculated, how to track a package and how returns work.
            Delivery is available across Cameroon, with the fastest service in
            Douala and Yaoundé.
          </p>

          <hr className="my-6 border-gray-200" />

          <h2 className="text-xl font-semibold text-gray-800 mt-6">
            1. Delivery Times
          </h2>
          <ul className="list-disc pl-6 text-gray-700 space-y-1">
            <li>
              <strong>Douala &amp; Yaoundé:</strong> 1–3 business days after the
              order is confirmed.
            </li>
            <li>
              <strong>Other urban centres:</strong> 3–7 business days.
            </li>
            <li>
              <strong>Remote areas:</strong> up to 10 business days.
            </li>
          </ul>
          <p className="text-gray-700 mt-2">
            Orders placed on Sundays or public holidays are prepared on the next
            business day. Some items may ship separately when they come from
            different stores or warehouses.
          </p>

          <h2 className="text-xl font-semibold text-gray-800 mt-6">
            2. Shipping Fees
          </h2>
          <p className="text-gray-700">
            Shipping fees are calculated at checkout from the delivery address
            and the total weight of the items in your order. Each store
            allocation may carry its own delivery fee, and the exact amount is
            always shown before you confirm payment.
          </p>
          <ul className="list-disc pl-6 text-gray-700 space-y-1">
            <li>
              Pickup and local delivery options, when offered by a store, are
              displayed at checkout.
            </li>
            <li>
              Cash-on-delivery orders are paid directly to the delivering store
              when the package arrives.
            </li>
            <li>
              We never charge a shipping fee that was not shown in your order
              summary.
            </li>
          </ul>

          <h2 className="text-xl font-semibold text-gray-800 mt-6">
            3. Tracking Your Order
          </h2>
          <p className="text-gray-700">
            Once your order ships you can follow its progress in real time. Use
            your order number together with the email address or phone number
            used at checkout:
          </p>
          <ul className="list-disc pl-6 text-gray-700 space-y-1">
            <li>
              <Link
                href="/track-order"
                className="text-blue-600 hover:underline"
              >
                Track your order
              </Link>{" "}
              — works for guests and signed-in customers.
            </li>
            <li>
              <Link
                href="/profile/myorders"
                className="text-blue-600 hover:underline"
              >
                My Orders
              </Link>{" "}
              — view your order history and details.
            </li>
          </ul>
          <p className="text-gray-700 mt-2">
            The tracking page shows the order status, payment status, shipping
            status, the carrier and tracking number (when available) and the
            full status history of the order.
          </p>

          <h2 className="text-xl font-semibold text-gray-800 mt-6">
            4. Delivery Issues
          </h2>
          <p className="text-gray-700">
            If a package is delayed, arrives damaged or is missing items, contact
            us within 48 hours of delivery with your order number and photos of
            the package. We will investigate with the carrier or store and offer
            a replacement, a partial refund or a full refund as appropriate.
          </p>

          <h2 className="text-xl font-semibold text-gray-800 mt-6">
            5. Returns &amp; Refunds
          </h2>
          <p className="text-gray-700">
            Consumers in Cameroon have 15 business days from delivery to
            withdraw from a purchase. Items must be unused and returned in their
            original packaging. To start a return, open the{" "}
            <Link
              href="/returns-refunds"
              className="text-blue-600 hover:underline"
            >
              Returns &amp; Refunds
            </Link>{" "}
            page with your order number. Refunds are issued after the store
            receives and verifies the returned items.
          </p>

          <h2 className="text-xl font-semibold text-gray-800 mt-6">
            6. Contact Us
          </h2>
          <p className="text-gray-700">
            Questions about a delivery? Reach our support team:
          </p>
          <ul className="list-none pl-6 text-gray-700 space-y-1">
            <li>
              <strong>Email:</strong>{" "}
              <a
                href="mailto:support@novaorizon.com"
                className="text-blue-600 hover:underline"
              >
                support@novaorizon.com
              </a>
            </li>
            <li>
              <strong>Phone:</strong> +237 696 210 939
            </li>
            <li>
              <strong>Hours:</strong> Mon – Sat, 8:00 – 18:00 WAT
            </li>
          </ul>

          <hr className="my-6 border-gray-200" />
        </div>

        <div className="mt-8 pt-6 border-t border-gray-200 flex flex-wrap gap-x-6 gap-y-2">
          <Link
            href="/"
            className="inline-flex items-center text-blue-600 hover:text-blue-800 font-medium"
          >
            ← Back to Home
          </Link>
          <Link
            href="/track-order"
            className="inline-flex items-center text-blue-600 hover:text-blue-800 font-medium"
          >
            Track an order →
          </Link>
        </div>
      </div>
    </main>
  );
}
