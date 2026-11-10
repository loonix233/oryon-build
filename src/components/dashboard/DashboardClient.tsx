"use client";

import { useState } from "react";
import { Watchlist } from "./Watchlist";
import { PositionsTable } from "./PositionsTable";
import { PnLSummary } from "./PnLSummary";
import { RiskMetrics } from "./RiskMetrics";
import { MarketTicker } from "./MarketTicker";
import { PriceAlerts } from "./PriceAlert";
import { DashboardSidePanel } from "./DashboardSidePanel";
import { useT } from "@/components/I18nProvider";

export function DashboardClient() {
  const t = useT();
  const [activeTab, setActiveTab] = useState<"trading" | "alerts">("trading");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* Top bar with Market Ticker */}
      <MarketTicker maxItems={12} />

      {/* Main content */}
      <div className="flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-xl border border-line/70 bg-surface/40 lg:flex-row">
        {/* Watchlist: barra superior en móvil/tablet, lateral en escritorio. */}
        <aside className="h-[360px] w-full flex-shrink-0 border-b border-line/50 bg-surface/50 lg:h-auto lg:w-64 lg:border-b-0 lg:border-r">
          <Watchlist />
        </aside>

        {/* Center - Positions & P&L */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Tab navigation */}
          <div className="flex gap-1 px-4 py-2 border-b border-line/50 bg-surface/50">
            <button
              onClick={() => setActiveTab("trading")}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-medium transition ${
                activeTab === "trading"
                  ? "bg-accent text-paper"
                  : "text-muted hover:text-ink hover:bg-surface"
              }`}
            >
              {t("Trading")}
            </button>
            <button
              onClick={() => setActiveTab("alerts")}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-medium transition ${
                activeTab === "alerts"
                  ? "bg-accent text-paper"
                  : "text-muted hover:text-ink hover:bg-surface"
              }`}
            >
              {t("Alertas")}
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeTab === "trading" && (
              <div className="flex flex-col gap-4">
                <PositionsTable />
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <PnLSummary />
                  <RiskMetrics />
                </div>
              </div>
            )}

            {activeTab === "alerts" && (
              <div className="max-w-2xl mx-auto">
                <PriceAlerts />
              </div>
            )}
          </div>
        </main>

        {/* Right sidebar - quick status and links */}
        <aside className="w-56 flex-shrink-0 border-l border-line/50 bg-surface/50 hidden xl:block">
          <DashboardSidePanel />
        </aside>
      </div>
    </div>
  );
}