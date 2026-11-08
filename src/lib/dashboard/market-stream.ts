/**
 * Real-time market data streaming for the trading dashboard.
 *
 * Provides WebSocket connections to Binance (crypto) and MT5 bridge (forex).
 * Falls back to polling if WebSocket unavailable.
 */

import type { Market, Timeframe } from "@/lib/market/types";
import { toBinanceSymbol } from "@/lib/dashboard/symbols";

export interface TickData {
  symbol: string;
  bid: number;
  ask: number;
  last: number;
  time: number;
  change24h?: number;
  volume24h?: number;
}

export interface WatchlistItem {
  symbol: string;
  market: Market;
  timeframe: Timeframe;
  // Real-time data
  bid?: number;
  ask?: number;
  last?: number;
  changePct?: number;
  changeAbs?: number;
  volume24h?: number;
  // Sparkline data (last 50 closes)
  sparkline?: number[];
  // Connection status
  connected: boolean;
  lastUpdate: number;
}

type TickCallback = (tick: TickData) => void;
type WatchlistCallback = (items: WatchlistItem[]) => void;

const BINANCE_WS_BASE = "wss://stream.binance.com:9443/ws";
const RECONNECT_DELAY_MS = 3000;
const MAX_RECONNECT_ATTEMPTS = 10;
const SPARKLINE_POINTS = 50;
const POLL_INTERVAL_MS = 5000;

// In-memory cache for fallback polling data
const priceCache = new Map<string, { bid: number; ask: number; last: number; time: number }>();

class BinanceWSManager {
  private ws: WebSocket | null = null;
  private subscriptions = new Set<string>();
  private callbacks = new Map<string, TickCallback[]>();
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setTimeout> | null = null;

  subscribe(symbol: string, callback: TickCallback) {
    const streamName = `${symbol.toLowerCase()}@ticker`;
    this.subscriptions.add(streamName);

    if (!this.callbacks.has(streamName)) {
      this.callbacks.set(streamName, []);
    }
    this.callbacks.get(streamName)!.push(callback);

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendSubscription();
    } else if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.connect();
    }
  }

  unsubscribe(symbol: string, callback?: TickCallback) {
    const streamName = `${symbol.toLowerCase()}@ticker`;
    if (callback) {
      const cbs = this.callbacks.get(streamName);
      if (cbs) {
        const idx = cbs.indexOf(callback);
        if (idx >= 0) cbs.splice(idx, 1);
      }
    } else {
      this.callbacks.delete(streamName);
    }

    if (!this.callbacks.has(streamName) || this.callbacks.get(streamName)!.length === 0) {
      this.subscriptions.delete(streamName);
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.sendUnsubscription();
      }
    }
  }

  private connect() {
    if (this.ws?.readyState === WebSocket.CONNECTING) return;

    try {
      this.ws = new WebSocket(BINANCE_WS_BASE);
      this.ws.binaryType = "arraybuffer";

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.sendSubscription();
        this.startPing();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch {
          // Ignore parse errors
        }
      };

      this.ws.onclose = () => {
        this.stopPing();
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        // Error handled by onclose
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private sendSubscription() {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    const params = Array.from(this.subscriptions);
    if (params.length === 0) return;
    this.ws.send(JSON.stringify({ method: "SUBSCRIBE", params, id: Date.now() }));
  }

  private sendUnsubscription() {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    const params = Array.from(this.subscriptions);
    if (params.length === 0) return;
    this.ws.send(JSON.stringify({ method: "UNSUBSCRIBE", params, id: Date.now() }));
  }

  private handleMessage(data: unknown) {
    // Binance ticker format: { e: "24hrTicker", s: "BTCUSDT", c: "price", P: "change%", ... }
    if (typeof data === "object" && data !== null && "e" in data) {
      const msg = data as { e: string; s: string; c: string; p?: string; P?: string; v?: string; q?: string };
      if (msg.e === "24hrTicker" && msg.s) {
        const streamName = `${msg.s.toLowerCase()}@ticker`;
        const callbacks = this.callbacks.get(streamName);
        if (callbacks) {
          const tick: TickData = {
            symbol: msg.s,
            bid: parseFloat(msg.c),
            ask: parseFloat(msg.c),
            last: parseFloat(msg.c),
            time: Date.now(),
            change24h: msg.P ? parseFloat(msg.P) : undefined,
            volume24h: msg.v ? parseFloat(msg.v) : undefined,
          };
          // Update cache for fallback
          priceCache.set(msg.s, { bid: tick.bid, ask: tick.ask, last: tick.last, time: tick.time });
          callbacks.forEach((cb) => cb(tick));
        }
      }
    }
    // Handle combined stream format: { stream: "btcusdt@ticker", data: {...} }
    else if (typeof data === "object" && data !== null && "stream" in data && "data" in data) {
      const combined = data as { stream: string; data: Record<string, unknown> };
      const streamName = combined.stream;
      const callbacks = this.callbacks.get(streamName);
      if (callbacks && combined.data) {
        const d = combined.data;
        const tick: TickData = {
          symbol: String(d.s || ""),
          bid: parseFloat(String(d.c || "0")),
          ask: parseFloat(String(d.c || "0")),
          last: parseFloat(String(d.c || "0")),
          time: Date.now(),
          change24h: d.P ? parseFloat(String(d.P)) : undefined,
          volume24h: d.v ? parseFloat(String(d.v)) : undefined,
        };
        priceCache.set(tick.symbol, { bid: tick.bid, ask: tick.ask, last: tick.last, time: tick.time });
        callbacks.forEach((cb) => cb(tick));
      }
    }
  }

  private startPing() {
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ method: "PING", id: Date.now() }));
      }
    }, 20000);
  }

  private stopPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) return;

    const delay = RECONNECT_DELAY_MS * Math.pow(1.5, this.reconnectAttempts);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.connect();
    }, delay);
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.stopPing();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.subscriptions.clear();
    this.callbacks.clear();
    this.reconnectAttempts = 0;
  }
}

// Singleton instance
const binanceWS = new BinanceWSManager();

// Polling de cotizaciones a través del servidor (Yahoo no permite CORS).
let pollingTimer: ReturnType<typeof setInterval> | null = null;
let pollingInFlight = false;
const pollingSymbols = new Map<string, Market>();
const pollingCallbacks = new Map<string, TickCallback[]>();

async function pollQuotes() {
  if (pollingInFlight) return;
  const entries = Array.from(pollingSymbols.entries());
  if (entries.length === 0) return;

  pollingInFlight = true;
  try {
    const params = new URLSearchParams({
      symbols: entries.map(([symbol]) => symbol).join(","),
      markets: entries.map(([, market]) => market).join(","),
    });
    const response = await fetch(`/api/dashboard/quotes?${params.toString()}`, {
      cache: "no-store",
    });
    if (!response.ok) return;

    const payload = (await response.json()) as {
      quotes?: Array<TickData & { symbol: string }>;
    };
    for (const quote of payload.quotes ?? []) {
      const callbacks = pollingCallbacks.get(quote.symbol.toUpperCase());
      callbacks?.forEach((callback) => callback(quote));
    }
  } catch {
    // Sin conexión: se reintenta en el siguiente ciclo.
  } finally {
    pollingInFlight = false;
  }
}

function startPolling() {
  if (pollingTimer) return;
  void pollQuotes();
  pollingTimer = setInterval(() => void pollQuotes(), POLL_INTERVAL_MS);
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
  pollingSymbols.clear();
  pollingCallbacks.clear();
}

export function subscribeToTicks(
  symbol: string,
  market: Market,
  callback: TickCallback
): () => void {
  const normalized = symbol.toUpperCase();
  // El callback siempre recibe el símbolo original, aunque Binance use otro par.
  const forward = (tick: TickData) => callback({ ...tick, symbol: normalized });

  if (market === "crypto") {
    const binanceSymbol = toBinanceSymbol(normalized);
    binanceWS.subscribe(binanceSymbol, forward);
    return () => binanceWS.unsubscribe(binanceSymbol, forward);
  }

  pollingCallbacks.set(normalized, [
    ...(pollingCallbacks.get(normalized) || []),
    forward,
  ]);
  pollingSymbols.set(normalized, market);
  startPolling();

  return () => {
    const callbacks = pollingCallbacks.get(normalized);
    if (callbacks) {
      const index = callbacks.indexOf(forward);
      if (index >= 0) callbacks.splice(index, 1);
      if (callbacks.length === 0) pollingCallbacks.delete(normalized);
    }
    if (!pollingCallbacks.has(normalized)) {
      pollingSymbols.delete(normalized);
    }
    if (pollingSymbols.size === 0 && pollingTimer) {
      clearInterval(pollingTimer);
      pollingTimer = null;
    }
  };
}

// Watchlist management
const WATCHLIST_STORAGE_KEY = "oryon:dashboard-watchlist";

let watchlist: WatchlistItem[] = [];
let watchlistCallbacks: WatchlistCallback[] = [];
let watchlistLoaded = false;
const watchlistStreams = new Map<string, () => void>();

function loadWatchlist() {
  if (watchlistLoaded || typeof window === "undefined") return;
  watchlistLoaded = true;

  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    watchlist = parsed
      .filter(
        (item): item is { symbol: string; market: Market; timeframe: Timeframe } =>
          Boolean(item?.symbol) &&
          (item.market === "crypto" || item.market === "forex"),
      )
      .map((item) => createWatchlistItem(item.symbol, item.market, item.timeframe ?? "1h"));
  } catch {
    // Datos corruptos: se empieza con la lista vacía.
  }
}

function persistWatchlist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      WATCHLIST_STORAGE_KEY,
      JSON.stringify(
        watchlist.map(({ symbol, market, timeframe }) => ({
          symbol,
          market,
          timeframe,
        })),
      ),
    );
  } catch {
    // Si el navegador bloquea el almacenamiento, la lista sigue en memoria.
  }
}

function createWatchlistItem(symbol: string, market: Market, timeframe: Timeframe): WatchlistItem {
  return {
    symbol,
    market,
    timeframe,
    connected: false,
    lastUpdate: 0,
    sparkline: [],
  };
}

function updateWatchlistItem(symbol: string, tick: TickData) {
  const idx = watchlist.findIndex((w) => w.symbol === symbol);
  if (idx === -1) return;

  const item = watchlist[idx];
  const previous = item.last;
  const changeAbs = previous !== undefined ? tick.last - previous : 0;
  const changePct =
    tick.change24h ??
    (previous && previous > 0 ? ((tick.last - previous) / previous) * 100 : 0);

  const newSparkline = [...(item.sparkline || []), tick.last].slice(-SPARKLINE_POINTS);

  watchlist[idx] = {
    ...item,
    bid: tick.bid,
    ask: tick.ask,
    last: tick.last,
    changeAbs,
    changePct,
    volume24h: tick.volume24h,
    sparkline: newSparkline,
    connected: true,
    lastUpdate: tick.time,
  };

  notifyWatchlistCallbacks();
}

function notifyWatchlistCallbacks() {
  watchlistCallbacks.forEach((cb) => cb([...watchlist]));
}

function subscribeWatchlistStream(item: WatchlistItem) {
  if (watchlistStreams.has(item.symbol)) return;

  const unsubscribe = subscribeToTicks(item.symbol, item.market, (tick) => {
    updateWatchlistItem(item.symbol, tick);
  });
  watchlistStreams.set(item.symbol, unsubscribe);
}

function unsubscribeWatchlistStream(symbol: string) {
  const unsubscribe = watchlistStreams.get(symbol);
  if (!unsubscribe) return;
  unsubscribe();
  watchlistStreams.delete(symbol);
}

function syncWatchlistStreams() {
  const symbols = new Set(watchlist.map((item) => item.symbol));
  watchlist.forEach(subscribeWatchlistStream);
  watchlistStreams.forEach((_, symbol) => {
    if (!symbols.has(symbol)) unsubscribeWatchlistStream(symbol);
  });
}

export function getWatchlist(): WatchlistItem[] {
  loadWatchlist();
  return [...watchlist];
}

export function setWatchlist(items: Array<{ symbol: string; market: Market; timeframe: Timeframe }>) {
  watchlist = items.map((item) =>
    createWatchlistItem(item.symbol.toUpperCase(), item.market, item.timeframe),
  );
  persistWatchlist();
  notifyWatchlistCallbacks();
  syncWatchlistStreams();
}

export function addToWatchlist(symbol: string, market: Market, timeframe: Timeframe) {
  loadWatchlist();
  const normalized = symbol.toUpperCase();
  if (watchlist.some((item) => item.symbol === normalized)) return;

  watchlist.push(createWatchlistItem(normalized, market, timeframe));
  persistWatchlist();
  notifyWatchlistCallbacks();
  syncWatchlistStreams();
}

export function removeFromWatchlist(symbol: string) {
  const normalized = symbol.toUpperCase();
  watchlist = watchlist.filter((item) => item.symbol !== normalized);
  unsubscribeWatchlistStream(normalized);
  persistWatchlist();
  notifyWatchlistCallbacks();
}

export function subscribeToWatchlist(callback: WatchlistCallback): () => void {
  loadWatchlist();
  watchlistCallbacks.push(callback);
  callback([...watchlist]);
  syncWatchlistStreams();

  return () => {
    const idx = watchlistCallbacks.indexOf(callback);
    if (idx >= 0) watchlistCallbacks.splice(idx, 1);
  };
}

// Se mantiene por compatibilidad: las suscripciones se crean solas al cargar.
export function initializeWatchlistStreaming() {
  loadWatchlist();
  syncWatchlistStreams();
}

export function cleanup() {
  binanceWS.disconnect();
  stopPolling();
  watchlistStreams.forEach((unsubscribe) => unsubscribe());
  watchlistStreams.clear();
  watchlist = [];
  watchlistLoaded = false;
  watchlistCallbacks = [];
}