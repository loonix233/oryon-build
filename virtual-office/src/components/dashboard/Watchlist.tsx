import { useEffect, useState } from 'react'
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

const DEFAULT_WATCHLIST: WatchlistItem[] = [
  { symbol: 'BTCUSDT', market: 'crypto', timeframe: '1h' },
  { symbol: 'ETHUSDT', market: 'crypto', timeframe: '1h' },
  { symbol: 'EURUSD', market: 'forex', timeframe: '1h' },
  { symbol: 'GBPUSD', market: 'forex', timeframe: '1h' },
  { symbol: 'XAUUSD', market: 'forex', timeframe: '1h' },
  { symbol: 'NAS100', market: 'forex', timeframe: '1h' },
]

const CRYPTO_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT']
const FOREX_SYMBOLS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURGBP', 'XAUUSD', 'NAS100', 'GER40']

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <span className="w-20 h-10" />

  const width = 80
  const height = 30
  const padding = 2
  const plotWidth = width - padding * 2
  const plotHeight = height - padding * 2

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  const points = data.map((value, index) => {
    const x = padding + (index / (data.length - 1)) * plotWidth
    const y = padding + plotHeight - ((value - min) / range) * plotHeight
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
      <path
        d={`M${points}`}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

export function Watchlist() {
  const [items, setItems] = useState<WatchlistItem[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [newSymbol, setNewSymbol] = useState('')
  const [newMarket, setNewMarket] = useState<'crypto' | 'forex'>('crypto')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Load from localStorage
    const stored = localStorage.getItem('oryon:watchlist')
    if (stored) {
      try {
        setItems(JSON.parse(stored))
      } catch {
        setItems(DEFAULT_WATCHLIST.map(i => ({ ...i, connected: false, lastUpdate: 0, sparkline: [] })))
      }
    } else {
      setItems(DEFAULT_WATCHLIST.map(i => ({ ...i, connected: false, lastUpdate: 0, sparkline: [] })))
    }

    // Subscribe to market stream from main app via SSE
    const eventSource = new EventSource('/api/dashboard/watchlist/stream')
    eventSource.onmessage = (event) => {
      try {
        const updated = JSON.parse(event.data)
        setItems(updated)
      } catch {}
    }

    return () => {
      eventSource.close()
    }
  }, [])

  const saveItems = (newItems: WatchlistItem[]) => {
    setItems(newItems)
    localStorage.setItem('oryon:watchlist', JSON.stringify(newItems))
    // Notify main app
    fetch('/api/dashboard/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbols: newItems.map(i => i.symbol) })
    }).catch(() => {})
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const symbol = newSymbol.trim().toUpperCase()
    if (!symbol) return

    const validSymbols = newMarket === 'crypto' ? CRYPTO_SYMBOLS : FOREX_SYMBOLS
    if (!validSymbols.includes(symbol)) {
      setError(`Símbolo no válido para ${newMarket === 'crypto' ? 'Cripto' : 'Forex'}`)
      return
    }

    if (items.some(i => i.symbol === symbol)) {
      setError('El símbolo ya está en la lista')
      return
    }

    const newItem: WatchlistItem = { symbol, market: newMarket, timeframe: '1h', connected: false, lastUpdate: 0, sparkline: [] }
    saveItems([...items, newItem])
    setNewSymbol('')
    setError(null)
    setShowAdd(false)
  }

  const handleRemove = (symbol: string) => {
    saveItems(items.filter(i => i.symbol !== symbol))
  }

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface flex flex-col h-full">
      <header className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Watchlist
          </h3>
          <span className="font-mono text-[10px] text-muted/60">
            {items.length} símbolos
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink hover:border-accent"
        >
          {showAdd ? 'Cancelar' : 'Añadir'}
        </button>
      </header>

      {showAdd && (
        <form onSubmit={handleAdd} className="px-4 pb-3 border-b border-line/70">
          <div className="flex flex-wrap gap-2">
            <select
              value={newMarket}
              onChange={(e) => setNewMarket(e.target.value as 'crypto' | 'forex')}
              className="field-sm flex-1 min-w-[100px] bg-surface border-line text-ink"
            >
              <option value="crypto">Cripto</option>
              <option value="forex">Forex</option>
            </select>
            <input
              type="text"
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value)}
              placeholder={newMarket === 'crypto' ? 'BTCUSDT' : 'EURUSD'}
              className="field-sm flex-1 min-w-[100px] bg-surface border-line text-ink uppercase"
              maxLength={12}
              autoComplete="off"
              required
            />
            <button
              type="submit"
              className="rounded-full bg-accent px-4 py-1.5 text-[11.5px] font-medium text-paper transition hover:bg-accent/90"
            >
              Añadir
            </button>
          </div>
          {error && <p className="mt-1.5 text-[11px] text-down">{error}</p>}
        </form>
      )}

      <div className="flex-1 overflow-y-auto divide-y divide-line/50">
        {items.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-[13px] text-muted">
            Añade símbolos a tu watchlist
          </div>
        ) : (
          items.map((item) => (
            <WatchlistRow key={item.symbol} item={item} onRemove={handleRemove} />
          ))
        )}
      </div>
    </div>
  )
}

function WatchlistRow({
  item,
  onRemove,
}: {
  item: WatchlistItem
  onRemove: (symbol: string) => void
}) {
  const isPositive = (item.changePct ?? 0) >= 0
  const changeColor = isPositive ? 'text-up' : 'text-down'
  const lastPrice = item.last ?? item.bid ?? item.ask

  return (
    <div className="px-4 py-2.5 hover:bg-surface-2/50 transition-colors group">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex flex-col">
            <span className="font-mono text-[11px] font-medium text-ink truncate max-w-[80px]">
              {item.symbol}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
              {item.market === 'crypto' ? 'Cripto' : 'Forex'}
            </span>
          </div>
          <span
            className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
              item.connected ? 'bg-up' : 'bg-muted'
            }`}
            title={item.connected ? 'Conectado' : 'Desconectado'}
          />
        </div>

        <div className="flex items-center gap-3 text-right min-w-0">
          <Sparkline
            data={item.sparkline || []}
            color={isPositive ? '#157f5b' : '#b4453b'}
          />

          <div className="flex flex-col items-end gap-0.5 min-w-[70px]">
            {lastPrice ? (
              <span className="font-mono text-[11px] text-ink whitespace-nowrap">
                {formatPrice(lastPrice)}
              </span>
            ) : (
              <span className="font-mono text-[11px] text-muted/60">—</span>
            )}
            {item.changePct !== undefined && (
              <span
                className={`font-mono text-[10px] ${changeColor} whitespace-nowrap`}
              >
                {formatPct(item.changePct)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onRemove(item.symbol)}
            className="opacity-0 group-hover:opacity-100 rounded p-1 text-muted hover:text-down transition-colors"
            aria-label={`Eliminar ${item.symbol}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}