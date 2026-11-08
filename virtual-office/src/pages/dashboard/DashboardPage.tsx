'use client';

import { useState, useEffect } from 'react';
import { Watchlist } from '@/components/dashboard/Watchlist';
import { PositionsTable } from '@/components/dashboard/PositionsTable';
import { PnLSummary } from '@/components/dashboard/PnLSummary';
import { RiskMetrics } from '@/components/dashboard/RiskMetrics';
import { MarketTicker } from '@/components/dashboard/MarketTicker';
import { PriceAlerts } from '@/components/dashboard/PriceAlerts';

export function DashboardPage({ onClose }: { onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'trading' | 'alerts'>('trading');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative w-full h-full max-w-7xl max-h-[90vh] mx-4 my-8 bg-paper rounded-xl border border-line overflow-hidden flex flex-col">
        {/* Header */}
        <header className="flex items-center justify-between p-4 border-b border-line bg-surface">
          <div className="flex items-center gap-4">
            <h1 className="font-mono text-[14px] font-bold tracking-[0.1em] text-ink">ORYON Dashboard</h1>
            <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.1em] bg-accent/20 text-accent rounded">LIVE</span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-colors"
            aria-label="Cerrar dashboard"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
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
              className="fixed bottom-4 left-4 z-20 rounded-full bg-accent p-2 text-paper shadow-xl lg:hidden"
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
      </div>
    </div>
  );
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
  );
}

function AlertsView() {
  return (
    <div className="h-full">
      <PriceAlerts />
    </div>
  );
}