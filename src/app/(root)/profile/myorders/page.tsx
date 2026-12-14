"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/session";
import { useRouter, useSearchParams } from "next/navigation";
import { findOrders } from "@/lib/api/orders";
import Spinner from "@/components/Spinner";
import OrderDetailsSheet from "./_component/OrderDetailsSheet";

const ORDERS_PER_PAGE = 10;

const ORDER_STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "return_requested", label: "Return requested" },
];

const MyOrders = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedOrderNumber = searchParams.get("order");
  const user: any = session?.user;
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [orderStatus, setOrderStatus] = useState("");

  // Which order's details are open in the sheet (null = closed)
  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (status === "loading") return;
    if (!session) {
      router.push("/auth/login");
      return;
    }

    async function fetchOrders() {
      setLoading(true);
      try {
        const result = await findOrders({
          page,
          limit: ORDERS_PER_PAGE,
          orderStatus: orderStatus || undefined,
        });
        setOrders(result.orders || []);
        setTotalPages(Math.max(1, result.totalPages || 1));
      } catch (error) {
        console.error("Failed to fetch orders:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchOrders();
  }, [session, user, status, router, page, orderStatus]);

  useEffect(() => {
    if (!requestedOrderNumber || orders.length === 0) return;
    if (orders.some((order) => order.orderNumber === requestedOrderNumber)) {
      setSelectedOrderNumber(requestedOrderNumber);
    }
  }, [requestedOrderNumber, orders]);

  if (status === "loading" || loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      <div className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="font-semibold text-xl text-gray-800">My Orders</div>
          <Link
            href="/profile"
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            Back to Profile
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span className="whitespace-nowrap font-medium">Filter by status</span>
            <select
              value={orderStatus}
              onChange={(event) => {
                setOrderStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500"
              aria-label="Filter orders by status"
            >
              {ORDER_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-8 text-center">
            <div className="text-gray-400 mb-4">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-16 w-16 mx-auto"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                />
              </svg>
            </div>
            <p className="text-gray-500 text-lg">
              {orderStatus ? "No orders match this filter" : "No orders yet"}
            </p>
            {orderStatus ? (
              <button
                type="button"
                onClick={() => {
                  setOrderStatus("");
                  setPage(1);
                }}
                className="inline-block mt-4 text-blue-600 hover:text-blue-800 font-medium"
              >
                Clear filter
              </button>
            ) : (
              <Link
                href="/products"
                className="inline-block mt-4 text-blue-600 hover:text-blue-800 font-medium"
              >
                Browse products
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orders.map((order) => (
              <div
                key={order._id}
                className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100 hover:shadow-lg transition-shadow"
              >
                {/* Card body — click opens the details sheet */}
                <button
                  type="button"
                  onClick={() => setSelectedOrderNumber(order.orderNumber)}
                  className="w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset"
                >
                  <div className="p-5">
                    <div className="flex justify-between items-start mb-3">
                      <div className="font-bold text-lg text-gray-800">
                        Order #{order.orderNumber}
                      </div>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          order.paymentStatus === "paid"
                            ? "bg-green-100 text-green-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {order.paymentStatus}
                      </span>
                    </div>
                    <div className="text-gray-600 mb-1">
                      Total: {order.total} CFA
                    </div>
                    <div className="text-sm text-gray-500">
                      Status: {order.orderStatus}
                    </div>
                    <div className="text-xs text-gray-400 mt-2">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </div>
                    <div className="text-xs text-blue-600 mt-3 font-medium">
                      View details →
                    </div>
                  </div>
                </button>

                {/* Separate action — stays a link */}
                {order.paymentMethod === "CashOnDelivery" &&
                  order.sellerFulfillments?.length > 0 &&
                  !["paid", "cancelled"].includes(order.paymentStatus) && (
                    <div className="px-5 pb-5 text-sm text-muted-foreground">
                      Sellers coordinate delivery and collect cash directly.
                    </div>
                  )}

                {order.paymentStatus !== "paid" &&
                  order.paymentStatus !== "cancelled" &&
                  order.paymentMethod !== "CashOnDelivery" && (
                  <div className="px-5 pb-5">
                    <Link
                      href={`/checkout/payment?payment_ref=${order.orderNumber}&paymentMethod=${order.paymentMethod}`}
                      className="block w-full text-center bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg transition-colors"
                    >
                      Complete Payment
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page === 1}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Previous
            </button>
            <div className="flex items-center gap-1">
              {Array.from(
                { length: Math.min(totalPages, 5) },
                (_, index) => index + 1,
              ).map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  aria-current={page === pageNumber ? "page" : undefined}
                  className={`h-9 w-9 rounded text-sm transition-colors ${
                    page === pageNumber
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 hover:bg-gray-100"
                  }`}
                >
                  {pageNumber}
                </button>
              ))}
            </div>
            <span className="text-xs text-gray-500">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
      <OrderDetailsSheet
        open={selectedOrderNumber !== null}
        orderNumber={selectedOrderNumber}
        onClose={() => setSelectedOrderNumber(null)}
      />
    </div>
  );
};

export default MyOrders;
