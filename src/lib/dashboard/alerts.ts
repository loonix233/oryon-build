/**
 * Price alert engine for the trading dashboard.
 *
 * Supports price level alerts, percentage change alerts, and indicator cross alerts.
 * Uses the market stream for real-time price data.
 */

import { subscribeToTicks, type TickData } from "./market-stream";

export type AlertCondition =
  | { type: "price_above"; level: number }
  | { type: "price_below"; level: number }
  | { type: "change_pct_above"; level: number }
  | { type: "change_pct_below"; level: number };

export interface PriceAlert {
  id: string;
  symbol: string;
  market: "crypto" | "forex";
  condition: AlertCondition;
  message?: string;
  createdAt: number;
  triggeredAt?: number;
  isActive: boolean;
  // For one-time vs recurring
  once: boolean;
}

export type AlertCallback = (alert: PriceAlert, tick: TickData) => void;

const STORAGE_KEY = "oryon:price-alerts";
const callbacks = new Set<AlertCallback>();
const subscriptions = new Map<string, () => void>(); // symbol -> unsubscribe

// Load alerts from localStorage (per browser, not per user - could move to DB later)
function loadAlerts(): PriceAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAlerts(alerts: PriceAlert[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
}

function checkCondition(alert: PriceAlert, tick: TickData): boolean {
  const { condition } = alert;
  const price = tick.last ?? tick.bid ?? tick.ask;

  switch (condition.type) {
    case "price_above":
      return price >= condition.level;
    case "price_below":
      return price <= condition.level;
    case "change_pct_above":
      return (tick.change24h ?? 0) >= condition.level;
    case "change_pct_below":
      return (tick.change24h ?? 0) <= condition.level;
  }
}

function evaluateAlerts(tick: TickData) {
  const alerts = loadAlerts();
  const activeAlerts = alerts.filter((a) => a.isActive && a.symbol === tick.symbol);

  for (const alert of activeAlerts) {
    if (!checkCondition(alert, tick)) continue;

    // Evita notificaciones repetidas cada tick para alertas recurrentes.
    if (!alert.once && alert.triggeredAt && Date.now() - alert.triggeredAt < 60_000) {
      continue;
    }

    const triggeredAlert: PriceAlert = {
      ...alert,
      triggeredAt: Date.now(),
      isActive: alert.once ? false : true,
    };

    const updated = alerts.map((a) => (a.id === alert.id ? triggeredAlert : a));
    saveAlerts(updated);

    callbacks.forEach((cb) => cb(triggeredAlert, tick));
  }
}

export function getAlerts(): PriceAlert[] {
  return loadAlerts();
}

export function createAlert(
  symbol: string,
  market: "crypto" | "forex",
  condition: AlertCondition,
  options: { message?: string; once?: boolean } = {}
): PriceAlert {
  const alert: PriceAlert = {
    id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    symbol,
    market,
    condition,
    message: options.message,
    createdAt: Date.now(),
    isActive: true,
    once: options.once ?? true,
  };

  const alerts = loadAlerts();
  alerts.push(alert);
  saveAlerts(alerts);

  // Ensure we're subscribed to this symbol's ticks
  ensureSubscription(symbol, market);

  return alert;
}

export function updateAlert(id: string, updates: Partial<PriceAlert>): PriceAlert | null {
  const alerts = loadAlerts();
  const idx = alerts.findIndex((a) => a.id === id);
  if (idx === -1) return null;

  alerts[idx] = { ...alerts[idx], ...updates };
  saveAlerts(alerts);
  return alerts[idx];
}

export function deleteAlert(id: string): boolean {
  const alerts = loadAlerts();
  const idx = alerts.findIndex((a) => a.id === id);
  if (idx === -1) return false;

  const alert = alerts[idx];
  alerts.splice(idx, 1);
  saveAlerts(alerts);

  // Check if we can unsubscribe from symbol
  checkAndCleanupSubscription(alert.symbol);

  return true;
}

export function clearTriggeredAlerts(): number {
  const alerts = loadAlerts();
  const initialLength = alerts.length;
  const filtered = alerts.filter((a) => a.isActive || !a.triggeredAt);
  saveAlerts(filtered);
  return initialLength - filtered.length;
}

export function subscribeToAlerts(callback: AlertCallback): () => void {
  callbacks.add(callback);
  // Initialize subscriptions for all active alerts
  initializeSubscriptions();
  return () => {
    callbacks.delete(callback);
    // Don't cleanup subscriptions here - other callbacks might need them
  };
}

function ensureSubscription(symbol: string, market: "crypto" | "forex") {
  if (subscriptions.has(symbol)) return;

  const unsubscribe = subscribeToTicks(symbol, market, (tick) => {
    evaluateAlerts(tick);
  });

  subscriptions.set(symbol, unsubscribe);
}

function checkAndCleanupSubscription(symbol: string) {
  const alerts = loadAlerts();
  const stillNeeded = alerts.some((a) => a.isActive && a.symbol === symbol);
  if (!stillNeeded) {
    const unsubscribe = subscriptions.get(symbol);
    if (unsubscribe) {
      unsubscribe();
      subscriptions.delete(symbol);
    }
  }
}

function initializeSubscriptions() {
  const alerts = loadAlerts();
  const activeSymbols = new Set(
    alerts.filter((a) => a.isActive).map((a) => a.symbol)
  );

  activeSymbols.forEach((symbol) => {
    // We need to know the market - for now, infer from symbol format
    const market = symbol.includes("USDT") || symbol.includes("BTC") || symbol.includes("ETH")
      ? "crypto"
      : "forex";
    ensureSubscription(symbol, market);
  });
}

export function cleanup() {
  subscriptions.forEach((unsubscribe) => unsubscribe());
  subscriptions.clear();
  callbacks.clear();
}