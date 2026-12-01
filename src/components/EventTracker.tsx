"use client";

import { useEffect, useRef, useCallback } from "react";
import { enqueue, flush } from "@/app/lib/events/trackQueue";

type EventType = "view" | "cart_add" | "purchase" | "like" | "page_view";

interface EventTrackerProps {
  itemId?: string;
  eventType: EventType;
  metadata?: Record<string, any>;
  autoTrack?: boolean;
  trackOnChange?: boolean;
  dependencies?: any[];
  onTrack?: (data: any) => void;
  children?: React.ReactNode;
}

export function EventTracker({
  itemId,
  eventType,
  metadata = {},
  autoTrack = true,
  trackOnChange = false,
  dependencies = [],
  onTrack,
  children,
}: EventTrackerProps) {
  const hasTracked = useRef(false);

  const track = useCallback(() => {
    if (!itemId && eventType !== "page_view") {
      console.warn("EventTracker: itemId required for", eventType);
      return;
    }
    enqueue({ itemId, eventType, metadata });
    onTrack?.({ queued: true });
  }, [itemId, eventType, metadata, onTrack]);

  useEffect(() => {
    if (autoTrack && !hasTracked.current) {
      track();
      hasTracked.current = true;
    }
  }, [autoTrack, track]);

  useEffect(() => {
    if (trackOnChange) track();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackOnChange, ...dependencies]);

  return <>{children}</>;
}

export function useTrackEvent() {
  return useCallback(
    ({
      itemId,
      eventType,
      metadata = {},
    }: {
      itemId?: string;
      eventType: EventType;
      metadata?: Record<string, any>;
    }) => {
      enqueue({ itemId, eventType, metadata });
    },
    [],
  );
}

// Manual flush helper (e.g. on checkout completion)
export { flush };