import { bridgeAccount } from "@/lib/live/bridge";

export interface AccountSnapshot {
  login: number;
  balance: number;
  equity: number;
  currency: string;
  tradeMode: number;
  /** Margen libre y apalancamiento: sirven para no pedir más volumen del que cabe. */
  marginFree: number;
  leverage: number;
}

/**
 * Saldo y equity de la cuenta de MT5.
 *
 * Se cachea 15 s: el panel de Telegram se refresca a menudo y no hace falta
 * preguntar al puente en cada vuelta. Sin puente devuelve `null` y la interfaz
 * lo dice en vez de inventar cifras.
 */
let cache: { at: number; value: AccountSnapshot | null } = {
  at: 0,
  value: null,
};

export async function accountSnapshot(): Promise<AccountSnapshot | null> {
  if (Date.now() - cache.at < 15_000) return cache.value;
  try {
    const info = await Promise.race([
      bridgeAccount(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 2_000),
      ),
    ]);
    cache = {
      at: Date.now(),
      value: {
        login: info.account.login,
        balance: info.account.balance,
        equity: info.account.equity,
        currency: info.account.currency,
        tradeMode: info.account.trade_mode,
        marginFree: info.account.margin_free,
        leverage: info.account.leverage,
      },
    };
  } catch {
    cache = { at: Date.now(), value: null };
  }
  return cache.value;
}

/** Saldo disponible para arriesgar; `null` si el puente no responde. */
export async function availableEquity(): Promise<number | null> {
  const snapshot = await accountSnapshot();
  if (!snapshot) return null;
  const equity = snapshot.equity > 0 ? snapshot.equity : snapshot.balance;
  return equity > 0 ? equity : null;
}
