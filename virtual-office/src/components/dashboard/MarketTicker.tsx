import { useEffect, useState, useRef } from 'react'
import { formatPrice, formatPct } from '@/lib/format'

interface WatchlistItem {
  symbol: string
  market: 'crypto' | 'forex'
  timeframe: string
  connected?: boolean
  lastUpdate?: number
  sparkline?: number[]
  last?: number
  bid?: number
  ask?: number
  changePct?: number
}

export function MarketTicker({ maxItems = 10 }: { maxItems?: number } = {}) {
  const [items, setItems] = useState<WatchlistItem[]>(() => {
    const stored = localStorage.getItem('oryon:watchlist')
    return stored ? JSON.parse(stored).slice(0, maxItems) : []
  })
  const containerRef = useRef<HTMLDivElement>(null)
  const animationRef = useRef(0)
  const [scrollPosition, setScrollPosition] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const eventSource = new EventSource('/api/dashboard/watchlist/stream')
    eventSource.onmessage = (event) => {
      try {
        const updated = JSON.parse(event.data)
        setItems(updated.slice(0, maxItems))
      } catch {}
    }
    return () => eventSource.close()
  }, [maxItems])

  // Auto-scroll animation
  useEffect(() => {
    if (paused || items.length === 0) return

    const container = containerRef.current
    if (!container) return

    const scrollWidth = container.scrollWidth - container.clientWidth
    if (scrollWidth <= 0) return

    const duration = items.length * 3000 // 3 seconds per item
    const startTime = Date.now()

    function animate() {
      if (paused) return
      const c = containerRef.current
      if (!c) return

      const elapsed = Date.now() - startTime
      const progress = (elapsed % duration) / duration
      const targetPos = progress * scrollWidth

      c.scrollLeft = targetPos
      setScrollPosition(targetPos)

      animationRef.current = requestAnimationFrame(animate)
    }

    animationRef.current = requestAnimationFrame(animate)

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
    }
  }, [items.length, paused, scrollPosition])

  if (items.length === 0) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface h-14">
        <div className="flex h-full items-center justify-center px-4 text-[12px] text-muted">
          Configura tu watchlist en el panel lateral para ver el ticker
        </div>
      </div>
    )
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
        className="flex h-full whitespace-nowrap px-4"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        role="marquee"
        aria-label="Ticker de precios en tiempo real"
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
  )
}

function TickerItem({ item, isDuplicate }: { item: WatchlistItem; isDuplicate?: boolean }) {
  const isPositive = (item.changePct ?? 0) >= 0
  const lastPrice = item.last ?? item.bid ?? item.ask

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 min-w-[180px] border-r border-line/30 last:border-r-0"
      style={{ opacity: isDuplicate ? 0 : 1 }}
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
          className={`font-mono text-[10px] whitespace-nowrap ${isPositive ? 'text-up' : 'text-down'}`}
        >
          {formatPct(item.changePct)}
        </span>
      )}
      <span
        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${item.connected ? 'bg-up' : 'bg-muted'}`}
      />
    </div>
  )
}