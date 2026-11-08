import { useEffect, useState } from 'react'
import { formatNumber } from '@/lib/format'

interface PnLSummary {
  equity: number
  balance: number
  unrealizedPnl: number
  unrealizedPnlPct: number
  realizedToday: number
  realizedWeek: number
  dailyLossLimit: number
  dailyLossPct: number
  dailyLossHit: boolean
  marginLevel: number
  marginFree: number
  exposurePct: number
  openPositions: number
  totalVolume: number
}

interface PnLSummaryProps {
  dailyLossLimitPct?: number
  magic?: number
}

export function PnLSummary({ dailyLossLimitPct = 3, magic }: PnLSummaryProps) {
  const [summary, setSummary] = useState<PnLSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        const url = new URL('/api/dashboard/positions', window.location.origin)
        if (magic) url.searchParams.set('magic', String(magic))
        url.searchParams.set('dailyLossLimitPct', String(dailyLossLimitPct))
        const res = await fetch(url)
        if (!res.ok) throw new Error('Error al cargar resumen P&L')
        const data: { positions: any[]; summary: PnLSummary } = await res.json()
        if (!cancelled) {
          setSummary(data.summary)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar resumen P&L')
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
  }, [dailyLossLimitPct, magic])

  if (loading) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Resumen P&L
          </h3>
        </header>
        <div className="p-4 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-surface-2/60" />
          ))}
        </div>
      </div>
    )
  }

  if (error || !summary) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Resumen P&L
          </h3>
        </header>
        <div className="p-4 text-center text-[13px] text-down">{error || 'No hay datos'}</div>
      </div>
    )
  }

  const { equity, balance, unrealizedPnl, unrealizedPnlPct, realizedToday, realizedWeek,
    dailyLossPct, dailyLossHit, marginLevel, marginFree, exposurePct,
    openPositions, totalVolume } = summary

  const totalPnl = unrealizedPnl + realizedToday
  const totalPnlPct = balance > 0 ? (totalPnl / balance) * 100 : 0
  const isTotalPositive = totalPnl >= 0
  const isUnrealizedPositive = unrealizedPnl >= 0
  const isRealizedTodayPositive = realizedToday >= 0

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="border-b border-line/70 px-4 py-3">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          Resumen P&L
        </h3>
      </header>

      <div className="p-4 space-y-3">
        {/* Total P&L Card */}
        <div className="rounded-lg border border-line bg-surface-2/50 p-4">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              Total P&L
            </span>
            <span className={`font-mono text-[14px] font-medium ${isTotalPositive ? 'text-up' : 'text-down'}`}>
              {totalPnl >= 0 ? '+' : ''}{formatNumber(totalPnl, 2)}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className={`font-mono ${isTotalPositive ? 'text-up' : 'text-down'}`}>
              {totalPnlPct >= 0 ? '+' : ''}{totalPnlPct.toFixed(2)}%
            </span>
            <span className="text-muted">Equity: {formatNumber(equity, 2)}</span>
          </div>
        </div>

        {/* Unrealized + Realized Today */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
              No realizado
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className={`font-mono text-[13px] ${isUnrealizedPositive ? 'text-up' : 'text-down'}`}>
                {unrealizedPnl >= 0 ? '+' : ''}{formatNumber(unrealizedPnl, 2)}
              </span>
              <span className={`font-mono text-[10px] ${isUnrealizedPositive ? 'text-up' : 'text-down'}`}>
                {unrealizedPnlPct >= 0 ? '+' : ''}{unrealizedPnlPct.toFixed(2)}%
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
              Realizado hoy
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className={`font-mono text-[13px] ${isRealizedTodayPositive ? 'text-up' : 'text-down'}`}>
                {realizedToday >= 0 ? '+' : ''}{formatNumber(realizedToday, 2)}
              </span>
              <span className="font-mono text-[10px] text-muted">
                Semana: {realizedWeek >= 0 ? '+' : ''}{formatNumber(realizedWeek, 2)}
              </span>
            </div>
          </div>
        </div>

        {/* Daily Loss Limit Progress */}
        <div className="rounded-lg border border-line bg-surface-2/50 p-4">
          <div className="flex items-center justify-between text-[10px] text-muted mb-2">
            <span className="font-mono uppercase tracking-[0.1em]">Límite pérdida diaria</span>
            <span className={`font-mono ${dailyLossHit ? 'text-down' : 'text-muted'}`}>
              {dailyLossPct.toFixed(1)}% / {dailyLossLimitPct}%
            </span>
          </div>
          <div className="h-2 bg-surface rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                dailyLossHit ? 'bg-down' : dailyLossPct > dailyLossLimitPct * 0.7 ? 'bg-warning' : 'bg-up'
              }`}
              style={{ width: `${Math.min(100, (dailyLossPct / dailyLossLimitPct) * 100)}%` }}
            />
          </div>
          {dailyLossHit && (
            <p className="mt-1.5 text-[10px] text-down font-mono">⚠ Límite de pérdida diaria alcanzado</p>
          )}
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 gap-3 text-[11px]">
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Margin Level</span>
            <div className="mt-1 font-mono text-[13px]">
              {marginLevel > 0 ? marginLevel.toFixed(0) + '%' : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Margen libre</span>
            <div className="mt-1 font-mono text-[13px]">{formatNumber(marginFree, 2)}</div>
          </div>
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Exposición</span>
            <div className="mt-1 font-mono text-[13px]">{exposurePct.toFixed(1)}%</div>
          </div>
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Posiciones</span>
            <div className="mt-1 font-mono text-[13px]">{openPositions} / {formatNumber(totalVolume, 2)} lots</div>
          </div>
        </div>
      </div>
    </div>
  )
}