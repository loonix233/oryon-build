"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { subscribeDashboard } from "@/lib/dashboard/client";
import { useT } from "@/components/I18nProvider";

const LINKS = [
  { href: "/operar", label: "Operar en MT5", hint: "Despliegues y órdenes" },
  { href: "/bot", label: "Piloto automático", hint: "Estrategias en tu PC" },
  { href: "/strategies", label: "Estrategias", hint: "Versiones y backtests" },
  { href: "/lab", label: "Laboratorio", hint: "Crear y probar" },
];

export function DashboardSidePanel() {
  const t = useT();
  const [online, setOnline] = useState<boolean | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    return subscribeDashboard((snapshot, error) => {
      setOnline(Boolean(snapshot) && !error);
      setUpdatedAt(snapshot?.updatedAt ?? null);
    });
  }, []);

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              online === null
                ? "bg-muted"
                : online
                  ? "bg-up"
                  : "bg-down"
            }`}
          />
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
            {online === null
              ? t("Comprobando MetaTrader 5…")
              : online
                ? t("MetaTrader 5 conectado")
                : t("MetaTrader 5 sin conexión")}
          </p>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {t(
            "Posiciones, balance y P&L se leen del puente local de MetaTrader 5. Los precios llegan de Binance y Yahoo Finance.",
          )}
        </p>
        {updatedAt ? (
          <p className="mt-2 font-mono text-[9px] text-muted/60">
            {t("Actualizado")}{" "}
            {new Date(updatedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </p>
        ) : null}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h3 className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          {t("Accesos rápidos")}
        </h3>
        <div className="mt-3 flex flex-col gap-1.5">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg border border-transparent px-2.5 py-2 transition hover:border-line hover:bg-surface-2/60"
            >
              <span className="block text-[12px] font-medium text-ink">
                {t(link.label)}
              </span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                {t(link.hint)}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
