import { useState } from 'react'
import { Watchlist } from './Watchlist'
import { PositionsTable } from './PositionsTable'
import { PnLSummary } from './PnLSummary'
import { RiskMetrics } from './RiskMetrics'
import { MarketTicker } from './MarketTicker'
import { PriceAlerts } from './PriceAlerts'

export function DashboardClient() {
  const [activeTab, setActiveTab] = useState<'trading' | 'alerts'>('trading')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <div className="flex h-screen bg-paper overflow-hidden">
      {/* Sidebar - Watchlist */}
      {sidebarOpen && (
        <aside className="w-72 flex-shrink-0 border-r border-line bg-surface flex flex-col">
          <div className="p-3 border-b border-line flex items-center justify-between">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              Watchlist
            </h2>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1 rounded hover:bg-surface-2 text-muted"
              aria-label="Cerrar sidebar"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          <Watchlist />
        </aside>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar - Market Ticker */}
        <div className="border-b border-line bg-surface">
          <MarketTicker maxItems={12} />
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-line bg-surface px-4">
          <nav className="flex gap-1 h-10" role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === 'trading'}
              onClick={() => setActiveTab('trading')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition ${
                activeTab === 'trading'
                  ? 'bg-accent text-paper'
                  : 'text-muted hover:text-ink hover:bg-surface-2'
              }`}
            >
              Trading
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'alerts'}
              onClick={() => setActiveTab('alerts')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition ${
                activeTab === 'alerts'
                  ? 'bg-accent text-paper'
                  : 'text-muted hover:text-ink hover:bg-surface-2'
              }`}
            >
              Alertas
            </button>
          </nav>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'trading' ? (
            <TradingView />
          ) : (
            <AlertsView />
          )}
        </div>
      </main>

      {/* Mobile sidebar toggle */}
      {!sidebarOpen && (
        <button
          onClick={() => setSidebarOpen(true)}
          className="fixed bottom-4 left-4 z-20 rounded-full bg-accent p-2 text-paper shadow-xl"
          aria-label="Abrir watchlist"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      )}
    </div>
  )
}

function TradingView() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-full">
      {/* Left: Positions Table */}
      <div className="lg:col-span-2 flex flex-col min-w-0">
        <PositionsTable />
      </div>

      {/* Right: P&L Summary + Risk Metrics */}
      <div className="flex flex-col gap-4 min-w-0">
        <PnLSummary dailyLossLimitPct={3} />
        <RiskMetrics dailyLossLimitPct={3} />
      </div>
    </div>
  )
}

function AlertsView() {
  return (
    <div className="h-full">
      <PriceAlerts />
    </div>
  )
}