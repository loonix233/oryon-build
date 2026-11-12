"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  getWatchlist,
  setWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  subscribeToWatchlist,
  type WatchlistItem,
} from "@/lib/dashboard/market-stream";
import { formatPrice, formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

const DEFAULT_WATCHLIST = [
  { symbol: "BTCUSDT", market: "crypto" as const, timeframe: "1h" as const },
  { symbol: "ETHUSDT", market: "crypto" as const, timeframe: "1h" as const },
  { symbol: "EURUSD", market: "forex" as const, timeframe: "1h" as const },
  { symbol: "GBPUSD", market: "forex" as const, timeframe: "1h" as const },
  { symbol: "XAUUSD", market: "forex" as const, timeframe: "1h" as const },
  { symbol: "NAS100", market: "forex" as const, timeframe: "1h" as const },
];

const CRYPTO_SYMBOLS: readonly string[] = [
  "BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT",
  "ADAUSDT", "DOGEUSDT", "AVAXUSDT", "LINKUSDT", "DOTUSDT",
  "LTCUSDT", "TRXUSDT", "ATOMUSDT", "NEARUSDT", "SUIUSDT",
  "ARBUSDT", "OPUSDT", "INJUSDT", "APTUSDT", "FILUSDT",
];

const FOREX_SYMBOLS: readonly string[] = [
  "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD",
  "USDCHF", "NZDUSD", "EURGBP", "EURJPY", "GBPJPY",
  "AUDJPY", "EURCHF", "XAUUSD", "XAGUSD", "USOIL",
  "UKOIL", "NAS100", "GER40",
];

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <span className="w-20 h-10" />;

  const width = 80;
  const height = 30;
  const padding = 2;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((value, index) => {
    const x = padding + (index / (data.length - 1)) * plotWidth;
    const y = padding + plotHeight - ((value - min) / range) * plotHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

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
  );
}

export function Watchlist() {
  const t = useT();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newSymbol, setNewSymbol] = useState("");
  const [newMarket, setNewMarket] = useState<"crypto" | "forex">("crypto");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getWatchlist().length === 0) {
      setWatchlist(DEFAULT_WATCHLIST);
    }

    const unsubscribe = subscribeToWatchlist((updated) => {
      setItems(updated);
    });

    return () => unsubscribe();
  }, []);

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const symbol = newSymbol.trim().toUpperCase().replace(/\s+/g, "");
    if (!symbol) return;

    if (!/^[A-Z0-9][A-Z0-9._/=-]{1,19}$/.test(symbol)) {
      setError(
        `${t("Símbolo no válido para")} ${newMarket === "crypto" ? t("Cripto") : t("Forex")}`,
      );
      return;
    }

    if (items.some((item) => item.symbol === symbol)) {
      setError(t("El símbolo ya está en la lista"));
      return;
    }

    setChecking(true);
    setError(null);

    try {
      // No limitamos a una lista fija: cualquier símbolo que el proveedor
      // reconozca se puede añadir. Así aparecen activos nuevos sin esperar a
      // una actualización de Oryon.
      const response = await fetch(
        `/api/dashboard/quotes?symbols=${encodeURIComponent(symbol)}&markets=${newMarket}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("network");

      const data = (await response.json()) as {
        quotes?: Array<{ last?: number }>;
      };
      const quote = data.quotes?.[0];
      if (
        !quote ||
        typeof quote.last !== "number" ||
        !Number.isFinite(quote.last)
      ) {
        setError(
          t("No se encontró el activo. Revisa el símbolo o el mercado."),
        );
        return;
      }

      addToWatchlist(symbol, newMarket, "1h");
      setNewSymbol("");
      setError(null);
      setShowAdd(false);
    } catch {
      setError(t("No se pudo comprobar el activo."));
    } finally {
      setChecking(false);
    }
  };

  const handleRemove = (symbol: string) => {
    removeFromWatchlist(symbol);
    setItems((prev) => prev.filter((i) => i.symbol !== symbol));
  };

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface flex flex-col h-full">
      <header className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="truncate font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Watchlist")}
          </h3>
          <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-muted/60">
            {items.length} {t("símbolos")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="shrink-0 whitespace-nowrap rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink hover:border-accent"
        >
          {showAdd ? t("Cancelar") : t("Añadir")}
        </button>
      </header>

      {showAdd && (
        <form onSubmit={handleAdd} className="px-4 pb-3 border-b border-line/70">
          <div className="flex flex-wrap gap-2">
            <select
              value={newMarket}
              onChange={(e) => setNewMarket(e.target.value as "crypto" | "forex")}
              className="field-sm flex-1 min-w-[100px] bg-surface border-line text-ink"
            >
              <option value="crypto">{t("Cripto")}</option>
              <option value="forex">{t("Forex")}</option>
            </select>
            <input
              type="text"
              value={newSymbol}
              list={`watchlist-symbols-${newMarket}`}
              onChange={(event) => {
                const value = event.target.value
                  .toUpperCase()
                  .replace(/\s+/g, "");
                setNewSymbol(value);
                // El mercado se ajusta solo cuando el símbolo lo deja claro:
                // un par USDT es cripto y un par de seis letras es forex. Así
                // no salta de mercado mientras se está escribiendo.
                if (/(USDT|USDC|FDUSD|BUSD)$/.test(value)) {
                  setNewMarket("crypto");
                } else if (/^[A-Z]{6}$/.test(value)) {
                  setNewMarket("forex");
                }
                if (error) setError(null);
              }}
              placeholder={newMarket === "crypto" ? "BTCUSDT" : "EURUSD"}
              className="field-sm flex-1 min-w-[100px] bg-surface border-line text-ink uppercase"
              maxLength={20}
              autoComplete="off"
              required
            />
            {/* Una lista por mercado: antes se mezclaban y salían los mismos
                símbolos eligieras cripto o forex. */}
            <datalist id={`watchlist-symbols-${newMarket}`}>
              {(newMarket === "crypto" ? CRYPTO_SYMBOLS : FOREX_SYMBOLS).map(
                (symbol) => (
                  <option key={symbol} value={symbol} />
                ),
              )}
            </datalist>
            <button
              type="submit"
              disabled={checking}
              className="rounded-full bg-accent px-4 py-1.5 text-[11.5px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {checking ? t("Comprobando.") : t("Añadir")}
            </button>
          </div>
          {error && <p className="mt-1.5 text-[11px] text-down">{error}</p>}
        </form>
      )}

      <div className="flex-1 overflow-y-auto divide-y divide-line/50">
        {items.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-[13px] text-muted">
            {t("Añade símbolos a tu watchlist")}
          </div>
        ) : (
          items.map((item) => (
            <WatchlistRow key={item.symbol} item={item} onRemove={handleRemove} />
          ))
        )}
      </div>
    </div>
  );
}

function WatchlistRow({
  item,
  onRemove,
}: {
  item: WatchlistItem;
  onRemove: (symbol: string) => void;
}) {
  const t = useT();
  const isPositive = (item.changePct ?? 0) >= 0;
  const changeColor = isPositive ? "text-up" : "text-down";
  const lastPrice = item.last ?? item.bid ?? item.ask;

  return (
    <div className="px-4 py-2.5 hover:bg-surface-2/50 transition-colors group">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex flex-col">
            <span className="font-mono text-[11px] font-medium text-ink truncate max-w-[80px]">
              {item.symbol}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
              {item.market === "crypto" ? t("Cripto") : t("Forex")}
            </span>
          </div>
          <span
            className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
              item.connected ? "bg-up" : "bg-muted"
            }`}
            title={
              item.connected ? t("Conectado") : t("Desconectado")
            }
          />
        </div>

        <div className="flex items-center gap-3 text-right min-w-0">
          <Sparkline
            data={item.sparkline || []}
            color={isPositive ? "#157f5b" : "#b4453b"}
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
            aria-label={`${t("Eliminar")} ${item.symbol}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}