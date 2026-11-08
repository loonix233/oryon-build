"use client";

import { useEffect, useState, useRef } from "react";
import { subscribeToWatchlist, type WatchlistItem } from "@/lib/dashboard/market-stream";import { formatPrice, formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

export function MarketTicker({ maxItems = 10 }: { maxItems?: number } = {}) {
  const t = useT();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToWatchlist((updated) => {
      setItems(updated.slice(0, maxItems));
    });

    return () => unsubscribe();
  }, [maxItems]);

  // Auto-scroll animation. Se reinicia al cambiar la lista, no en cada frame.
  useEffect(() => {
    if (paused || items.length === 0) return;

    const container = containerRef.current;
    if (!container) return;

    const halfWidth = container.scrollWidth / 2;
    if (halfWidth <= 0) return;

    const duration = Math.max(15000, items.length * 3000);
    const startTime = performance.now();

    function animate(now: number) {
      const elapsed = now - startTime;
      const progress = (elapsed % duration) / duration;
      container!.scrollLeft = progress * halfWidth;
      animationRef.current = requestAnimationFrame(animate);
    }

    container.scrollLeft = 0;
    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [items.length, paused]);

  if (items.length === 0) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface h-14">
        <div className="flex h-full items-center justify-center px-4 text-[12px] text-muted">
          {t("Configura tu watchlist en el panel lateral para ver el ticker")}
        </div>
      </div>
    );
  }

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface h-14 relative">
      {/* Gradient masks on edges */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-surface to-transparent" />
        <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-surface to-transparent" />
      </div>

      <div
        ref={containerRef}
        className="flex h-full overflow-x-hidden whitespace-nowrap px-4"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        role="marquee"
        aria-label={t("Ticker de precios en tiempo real")}
      >
        {items.map((item, i) => (
          <TickerItem key={`${item.symbol}-${i}`} item={item} />
        ))}
        {/* Duplicate for seamless loop */}
        {items.map((item, i) => (
          <TickerItem key={`${item.symbol}-${i}-dup`} item={item} isDuplicate />
        ))}
      </div>
    </div>
  );
}

function TickerItem({ item, isDuplicate }: { item: WatchlistItem; isDuplicate?: boolean }) {
  const isPositive = (item.changePct ?? 0) >= 0;
  const lastPrice = item.last ?? item.bid ?? item.ask;

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 min-w-[180px] border-r border-line/30 last:border-r-0"
      aria-hidden={isDuplicate || undefined}
    >
      <span className="font-mono text-[11px] font-medium text-ink whitespace-nowrap">
        {item.symbol}
      </span>
      {lastPrice ? (
        <span className="font-mono text-[11px] text-ink whitespace-nowrap">
          {formatPrice(lastPrice)}
        </span>
      ) : (
        <span className="font-mono text-[11px] text-muted/60 whitespace-nowrap">—</span>
      )}
      {item.changePct !== undefined && (
        <span
          className={`font-mono text-[10px] whitespace-nowrap ${isPositive ? "text-up" : "text-down"}`}
        >
          {formatPct(item.changePct)}
        </span>
      )}
      <span
        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${item.connected ? "bg-up" : "bg-muted"}`}
      />
    </div>
  );
}