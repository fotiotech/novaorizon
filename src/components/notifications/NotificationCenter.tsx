"use client";

import {
  DeleteOutline,
  MarkEmailReadOutlined,
  NotificationsNoneOutlined,
  RefreshOutlined,
  ShoppingBagOutlined,
} from "@mui/icons-material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";

type NotificationItem = {
  _id: string;
  title?: string;
  message: string;
  type?: string;
  isRead: boolean;
  timestamp?: string;
  orderNumber?: string;
  data?: { orderNumber?: string };
};

export default function NotificationCenter() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async (silent = false) => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }
    if (silent) setRefreshing(true);
    else {
      setLoading(true);
      setError("");
    }
    try {
      const response = await api.get("/notifications", {
        params: { limit: 50 },
      });
      const data = response.data?.data;
      setItems(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unreadCount) || 0);
      setError("");
    } catch (requestError: any) {
      setError(
        requestError?.response?.data?.error ||
          "Could not load notifications. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    void load();
    if (!user) return;
    const timer = window.setInterval(() => void load(true), 30_000);
    return () => window.clearInterval(timer);
  }, [authLoading, load, user]);

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      setError("Could not mark notifications as read. Please try again.");
    }
  };

  const openNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await api.patch(`/notifications/${encodeURIComponent(item._id)}/read`);
        setItems((current) =>
          current.map((entry) =>
            entry._id === item._id ? { ...entry, isRead: true } : entry,
          ),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Still let the customer open the related order if marking read fails.
      }
    }
    const orderNumber = item.orderNumber || item.data?.orderNumber;
    if (orderNumber) {
      router.push(`/profile/myorders?order=${encodeURIComponent(orderNumber)}`);
    }
  };

  const deleteNotification = async (id: string) => {
    const selected = items.find((item) => item._id === id);
    try {
      await api.delete(`/notifications/${encodeURIComponent(id)}`);
      setItems((current) => current.filter((item) => item._id !== id));
      if (selected && !selected.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch {
      setError("Could not remove this notification. Please try again.");
    }
  };

  if (!authLoading && !user) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-4 py-12">
        <div className="text-center">
          <NotificationsNoneOutlined className="text-muted-foreground" sx={{ fontSize: 42 }} />
          <h1 className="mt-3 text-xl font-semibold">Your notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in to see order updates and account messages.
          </p>
          <Link
            href="/auth/login?callbackUrl=%2Fnotifications"
            className="mt-5 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[60vh] w-full max-w-4xl px-3 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Order updates and account messages.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-primary hover:bg-primary/10 sm:px-3 sm:text-sm"
            >
              <MarkEmailReadOutlined fontSize="small" />
              <span className="hidden sm:inline">Mark all read</span>
            </button>
          )}
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => void load()}
            aria-label="Refresh notifications"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            <RefreshOutlined className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 text-center">
          <NotificationsNoneOutlined className="text-muted-foreground" sx={{ fontSize: 44 }} />
          <h2 className="mt-3 font-semibold">You’re all caught up</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Order updates will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <article
              key={item._id}
              className={`flex items-start gap-3 rounded-xl border border-border p-3 sm:p-4 ${
                item.isRead ? "bg-card" : "bg-primary/5"
              }`}
            >
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-primary/10 text-primary">
                <ShoppingBagOutlined fontSize="small" />
              </span>
              <button
                type="button"
                onClick={() => void openNotification(item)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold">
                    {item.title || item.type || "Update"}
                  </span>
                  {!item.isRead && <span className="h-2 w-2 flex-none rounded-full bg-primary" />}
                </span>
                <span className="mt-1 block text-sm leading-5 text-muted-foreground">
                  {item.message}
                </span>
                <time className="mt-2 block text-xs text-muted-foreground/80">
                  {item.timestamp ? new Date(item.timestamp).toLocaleString() : ""}
                </time>
              </button>
              <button
                type="button"
                onClick={() => void deleteNotification(item._id)}
                aria-label="Delete notification"
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <DeleteOutline fontSize="small" />
              </button>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
