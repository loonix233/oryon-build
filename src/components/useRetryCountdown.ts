"use client";

import { useEffect, useState } from "react";

/**
 * Cuenta atrás para el 429 del límite de cálculos.
 *
 * Guarda el instante en que se libera el cupo, no un contador: si la pestaña
 * pasa a segundo plano o se recarga, el cálculo sigue siendo correcto.
 */
export function useRetryCountdown() {
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(0);

  const start = (seconds: number) => {
    const safe = Math.max(
      1,
      Math.ceil(Number.isFinite(seconds) ? seconds : 60),
    );

    setDeadline(Date.now() + safe * 1000);
    setRemaining(safe);
  };

  useEffect(() => {
    if (!deadline) return;

    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setDeadline(0);
    }, 500);

    return () => window.clearInterval(id);
  }, [deadline]);

  return { remaining, active: remaining > 0, start };
}

/**
 * Segundos de espera si la respuesta es un 429; null en cualquier otro caso.
 * Si el servidor no manda `Retry-After` válido, asume un minuto.
 */
export function retryAfterSeconds(response: Response): number | null {
  if (response.status !== 429) return null;

  const seconds = Number(response.headers.get("Retry-After"));

  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 60;
}
