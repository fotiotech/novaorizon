"use client";

import { NotificationsOutlined } from "@mui/icons-material";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";

export default function NotificationBell() {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const response = await api.get("/notifications", {
        params: { limit: 1, unread: true },
      });
      setUnreadCount(Number(response.data?.data?.unreadCount) || 0);
    } catch {
      // Notifications are optional UI; keep the rest of the storefront usable.
    }
  }, [user]);

  useEffect(() => {
    void refresh();
    if (!user) return;
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(timer);
  }, [refresh, user]);

  return (
    <Link
      href={user ? "/notifications" : "/auth/login?callbackUrl=%2Fnotifications"}
      aria-label={
        unreadCount > 0
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      className="relative inline-flex h-10 w-10 flex-none items-center justify-center rounded-full text-primary-foreground transition-colors hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
    >
      <NotificationsOutlined />
      {unreadCount > 0 && (
        <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
