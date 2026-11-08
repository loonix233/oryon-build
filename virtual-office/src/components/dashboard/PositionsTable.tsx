import { useEffect, useState } from 'react'
import { formatNumber, formatPrice } from '@/lib/format'

interface DashboardPosition {
  ticket: number
  symbol: string
  type: 'buy' | 'sell'
  volume: number
  priceOpen: number
  priceCurrent: number
  sl: number
  tp: number
  profit: number
  swap: number
  commission: number
  pips: number
  margin: number
  comment: string
  magic: number
  timeOpen: number
}

interface PositionsResponse {
  positions: DashboardPosition[]
  summary: {
    equity: number
    balance: number
    unrealizedPnl: number
    unrealizedPnlPct: number
    marginLevel: number
    marginFree: number
    exposurePct: number
  }
}

export function PositionsTable({ magic }: { magic?: number } = {}) {
  const [positions, setPositions] = useState<DashboardPosition[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        const url = new URL('/api/dashboard/positions', window.location.origin)
        if (magic) url.searchParams.set('magic', String(magic))
        const res = await fetch(url)
        if (!res.ok) throw new Error('Error al cargar posiciones')
        const data: PositionsResponse = await res.json()
        if (!cancelled) {
          setPositions(data.positions)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar posiciones')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    const interval = setInterval(load, 5000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [magic])

  if (loading) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface flex-1">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Posiciones abiertas
          </h3>
        </header>
        <div className="p-4 space-y-3 flex-1">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-surface-2/60" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface flex-1">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Posiciones abiertas
          </h3>
        </header>
        <div className="p-4 text-center text-[13px] text-down">{error}</div>
      </div>
    )
  }

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface flex-1 flex flex-col">
      <header className="border-b border-line/70 px-4 py-3">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Posiciones abiertas
          </h3>
          <span className="font-mono text-[11px] text-muted">
            {positions.length} abiertas
          </span>
        </div>
      </header>

      {positions.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[13px] text-muted">
          No hay posiciones abiertas
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <table className="w-full text-[11px]" role="table">
            <thead>
              <tr className="border-b border-line/70 bg-surface-2/50">
                <th className="px-3 py-2 text-left font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Símbolo</th>
                <th className="px-3 py-2 text-left font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Tipo</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Vol</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Entrada</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Actual</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Pips</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-muted">P&L</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.1em] text-muted">SL / TP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/50">
              {positions.map((pos) => (
                <tr key={pos.ticket} className="hover:bg-surface-2/50 transition-colors">
                  <td className="px-3 py-2 font-mono text-ink">{pos.symbol}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-medium ${
                      pos.type === 'buy' ? 'bg-up/10 text-up' : 'bg-down/10 text-down'
                    }`}>
                      {pos.type === 'buy' ? '📈' : '📉'} {pos.type.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-ink">{formatNumber(pos.volume, 2)}</td>
                  <td className="px-3 py-2 text-right font-mono text-muted">{formatPrice(pos.priceOpen)}</td>
                  <td className="px-3 py-2 text-right font-mono text-ink">{formatPrice(pos.priceCurrent)}</td>
                  <td className="px-3 py-2 text-right font-mono">
                    <span className={pos.pips >= 0 ? 'text-up' : 'text-down'}>
                      {pos.pips >= 0 ? '+' : ''}{pos.pips.toFixed(1)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono">
                    <span className={pos.profit >= 0 ? 'text-up' : 'text-down'}>
                      {pos.profit >= 0 ? '+' : ''}{formatNumber(pos.profit, 2)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-muted">
                    {pos.sl > 0 ? formatPrice(pos.sl) : '—'} / {pos.tp > 0 ? formatPrice(pos.tp) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}