import { useEffect, useState } from 'react'
import { formatNumber } from '@/lib/format'

interface PnLSummary {
  marginLevel: number
  marginFree: number
  exposurePct: number
  dailyLossPct: number
  dailyLossLimit: number
  unrealizedPnlPct: number
  equity: number
  balance: number
  margin: number
  leverage: number
  currency: string
}

interface RiskMetricsProps {
  dailyLossLimitPct?: number
  magic?: number
}

export function RiskMetrics({ dailyLossLimitPct = 3, magic }: RiskMetricsProps) {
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
        if (!res.ok) throw new Error('Error al cargar métricas de riesgo')
        const data: { positions: any[]; summary: PnLSummary } = await res.json()
        if (!cancelled) {
          setSummary(data.summary)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar métricas de riesgo')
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
            Métricas de riesgo
          </h3>
        </header>
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((i) => (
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
            Métricas de riesgo
          </h3>
        </header>
        <div className="p-4 text-center text-[13px] text-down">{error || 'No hay datos'}</div>
      </div>
    )
  }

  const { marginLevel, marginFree, exposurePct, dailyLossPct,
    unrealizedPnlPct, equity, balance, margin, leverage, currency } = summary

  // Risk level calculation (0-100)
  const riskScore = calculateRiskScore(summary)
  const riskLevel = getRiskLevel(riskScore)

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="border-b border-line/70 px-4 py-3">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          Métricas de riesgo
        </h3>
      </header>

      <div className="p-4 space-y-4">
        {/* Risk Score */}
        <div className="rounded-lg border border-line bg-surface-2/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              Score de riesgo
            </span>
            <div className="flex items-center gap-2">
              <span className={`font-mono text-2xl font-medium ${getRiskColor(riskScore)}`}>
                {riskScore}
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-medium ${getRiskBg(riskScore)}`}>
                {riskLevel}
              </span>
            </div>
          </div>
          <div className="h-2 bg-surface rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${getRiskColor(riskScore).replace('text-', 'bg-')}`}
              style={{ width: `${riskScore}%` }}
            />
          </div>
        </div>

        {/* Risk Indicators */}
        <div className="space-y-3">
          <RiskIndicator
            label="Margin Level"
            value={marginLevel > 0 ? `${marginLevel.toFixed(0)}%` : '—'}
            threshold={100}
            current={marginLevel}
            inverse={true}
                      />
          <RiskIndicator
            label="Exposición"
            value={`${exposurePct.toFixed(1)}%`}
            threshold={80}
            current={exposurePct}
                      />
          <RiskIndicator
            label="Pérdida diaria"
            value={`${dailyLossPct.toFixed(1)}%`}
            threshold={dailyLossLimitPct}
            current={dailyLossPct}
                      />
          <RiskIndicator
            label="Drawdown no realizado"
            value={unrealizedPnlPct <= 0 ? `${unrealizedPnlPct.toFixed(2)}%` : `+${unrealizedPnlPct.toFixed(2)}%`}
            threshold={-10}
            current={unrealizedPnlPct}
            inverse={true}
                      />
          <RiskIndicator
            label="Apalancamiento"
            value={leverage > 0 ? `${leverage.toFixed(1)}:1` : '—'}
            threshold={30}
            current={leverage}
                      />
        </div>

        {/* Warnings */}
        {getWarnings(summary, dailyLossLimitPct).length > 0 && (
          <div className="rounded-lg border border-warning/30 bg-warning/5 p-3">
            <div className="flex items-center gap-2 text-warning mb-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em]">Advertencias</span>
            </div>
            <ul className="space-y-1 text-[11px] text-muted">
              {getWarnings(summary, dailyLossLimitPct).map((w, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-warning mt-0.5">•</span>
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Account Info */}
        <div className="rounded-lg border border-line bg-surface-2/50 p-3">
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Cuenta</span>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-muted">Balance</span>
              <div className="font-mono text-ink">{formatNumber(balance, 2)} {currency}</div>
            </div>
            <div>
              <span className="text-muted">Equity</span>
              <div className="font-mono text-ink">{formatNumber(equity, 2)} {currency}</div>
            </div>
            <div>
              <span className="text-muted">Margen usado</span>
              <div className="font-mono text-ink">{formatNumber(margin, 2)} {currency}</div>
            </div>
            <div>
              <span className="text-muted">Margen libre</span>
              <div className="font-mono text-ink">{formatNumber(marginFree, 2)} {currency}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function calculateRiskScore(summary: PnLSummary): number {
  let score = 0

  // Margin level risk (0-30 points)
  if (summary.marginLevel > 0) {
    if (summary.marginLevel < 100) score += 30
    else if (summary.marginLevel < 150) score += 20
    else if (summary.marginLevel < 200) score += 10
    else if (summary.marginLevel < 500) score += 5
  }

  // Exposure risk (0-25 points)
  if (summary.exposurePct > 90) score += 25
  else if (summary.exposurePct > 70) score += 15
  else if (summary.exposurePct > 50) score += 10
  else if (summary.exposurePct > 30) score += 5

  // Daily loss risk (0-25 points)
  if (summary.dailyLossPct > 100) score += 25
  else if (summary.dailyLossPct > 80) score += 20
  else if (summary.dailyLossPct > 60) score += 15
  else if (summary.dailyLossPct > 40) score += 10
  else if (summary.dailyLossPct > 20) score += 5

  // Unrealized drawdown (0-20 points)
  if (summary.unrealizedPnlPct < -20) score += 20
  else if (summary.unrealizedPnlPct < -15) score += 15
  else if (summary.unrealizedPnlPct < -10) score += 10
  else if (summary.unrealizedPnlPct < -5) score += 5

  return Math.min(100, score)
}

function getRiskLevel(score: number): string {
  if (score >= 80) return 'CRÍTICO'
  if (score >= 60) return 'ALTO'
  if (score >= 40) return 'MEDIO'
  if (score >= 20) return 'BAJO'
  return 'MÍNIMO'
}

function getRiskColor(score: number): string {
  if (score >= 80) return 'text-down'
  if (score >= 60) return 'text-warning'
  if (score >= 40) return 'text-warning'
  return 'text-up'
}

function getRiskBg(score: number): string {
  if (score >= 80) return 'bg-down/10 text-down'
  if (score >= 60) return 'bg-warning/10 text-warning'
  if (score >= 40) return 'bg-warning/10 text-warning'
  return 'bg-up/10 text-up'
}

function getWarnings(summary: PnLSummary, dailyLossLimitPct: number): string[] {
  const warnings: string[] = []

  if (summary.marginLevel > 0 && summary.marginLevel < 150) {
    warnings.push(`Margin Level crítico: ${summary.marginLevel.toFixed(0)}% (mín. recomendado 150%)`)
  }
  if (summary.exposurePct > 80) {
    warnings.push(`Exposición muy alta: ${summary.exposurePct.toFixed(1)}%`)
  }
  if (summary.dailyLossPct > dailyLossLimitPct * 0.8) {
    warnings.push(`Cerca del límite de pérdida diaria: ${summary.dailyLossPct.toFixed(1)}%`)
  }
  if (summary.unrealizedPnlPct < -10) {
    warnings.push(`Drawdown no realizado significativo: ${summary.unrealizedPnlPct.toFixed(2)}%`)
  }
  if (summary.leverage > 30) {
    warnings.push(`Apalancamiento alto: ${summary.leverage.toFixed(1)}:1`)
  }

  return warnings
}

interface RiskIndicatorProps {
  label: string
  value: string
  threshold: number
  current: number
  inverse?: boolean
}

function RiskIndicator({ label, value, threshold, current, inverse }: RiskIndicatorProps) {
  const isWarning = inverse ? current < threshold : current > threshold
  const isCritical = inverse ? current < threshold * 0.7 : current > threshold * 1.3

  return (
    <div className="rounded-lg border border-line bg-surface-2/50 p-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{label}</span>
        <span className={`font-mono text-[12px] ${isCritical ? 'text-down' : isWarning ? 'text-warning' : 'text-up'}`}>
          {value}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 bg-surface rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isCritical ? 'bg-down' : isWarning ? 'bg-warning' : 'bg-up'
          }`}
          style={{ width: `${Math.min(100, inverse ? (threshold / Math.max(current, 0.1)) * 100 : (current / Math.max(threshold, 0.1)) * 100)}%` }}
        />
      </div>
    </div>
  )
}