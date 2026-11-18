import * as Sentry from "@sentry/nextjs";

/**
 * Logs estructurados + captura de errores.
 *
 * En vez de reescribir las 41 llamadas a `console.*`, se parchean una sola vez
 * al arrancar: todo lo que ya escribe la app pasa a ser una línea JSON y los
 * errores se envían también a Sentry/GlitchTip si hay DSN configurado.
 *
 * Formato:
 * {"timestamp":"...","level":"error","service":"oryon","message":"...","args":[...]}
 */

type Level = "info" | "warn" | "error";

const PATCH_FLAG = "__oryonStructuredConsole";

/** Consola original, para que `log()` no se envuelva dos veces. */
let rawConsole: {
  log: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
} | null = null;

const SENSITIVE_KEY =
  /token|password|secret|authorization|cookie|api[_-]?key|api[_-]?hash|session|chatid|senderid|textpreview|email/i;

function redact(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(redact);
  if (value === null || typeof value !== "object") return value;

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(item);
  }
  return result;
}

function safe(value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }

  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function") return `[Function ${value.name || "anonymous"}]`;
  if (value === undefined || value === null) return value;
  if (typeof value !== "object") return value;

  try {
    return JSON.parse(JSON.stringify(redact(value)));
  } catch {
    return String(value);
  }
}

function buildEntry(level: Level, args: unknown[]) {
  const [first, ...rest] = args;
  const message =
    typeof first === "string" ? first : first instanceof Error ? first.message : "";

  return {
    timestamp: new Date().toISOString(),
    level,
    service: "oryon",
    message,
    args: rest.length > 0 ? rest.map(safe) : first === message ? [] : [safe(first)],
  };
}

export function log(
  level: Level,
  message: string,
  context: Record<string, unknown> = {},
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: "oryon",
    message,
    ...(redact(context) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  const output = rawConsole ?? console;

  if (level === "error") output.error(line);
  else if (level === "warn") output.warn(line);
  else output.info(line);
}

export function logInfo(message: string, context?: Record<string, unknown>) {
  log("info", message, context);
}

export function logWarn(message: string, context?: Record<string, unknown>) {
  log("warn", message, context);
}

/** Acepta tanto `logError("tag", error)` como `logError(error, { ... })`. */
export function logError(
  messageOrError: string | Error,
  errorOrContext?: unknown,
  context?: Record<string, unknown>,
): void {
  const message =
    typeof messageOrError === "string"
      ? messageOrError
      : messageOrError.message;
  const error =
    messageOrError instanceof Error
      ? messageOrError
      : errorOrContext instanceof Error
        ? errorOrContext
        : undefined;

  log("error", message, {
    ...(context ?? {}),
    ...(error ? { error: safe(error) } : {}),
  });

  if (error) {
    Sentry.captureException(error, {
      extra: {
        message,
        ...(context ?? {}),
      },
    });
  }
}

/**
 * Sustituye `console.log/warn/error/info` por la versión estructurada.
 * Idempotente: HMR y varias importaciones no lo parchean dos veces.
 */
export function installStructuredConsole(): void {
  const globalObject = globalThis as typeof globalThis & {
    [PATCH_FLAG]?: boolean;
  };
  if (globalObject[PATCH_FLAG]) return;

  const original = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
  };
  rawConsole = {
    log: (...args: unknown[]) => original.log(...args),
    info: (...args: unknown[]) => original.info(...args),
    warn: (...args: unknown[]) => original.warn(...args),
    error: (...args: unknown[]) => original.error(...args),
  };

  const write = (level: Level, args: unknown[], fallback: (line: string) => void) => {
    const entry = buildEntry(level, args);
    fallback(JSON.stringify(entry));

    if (level === "error") {
      const error = args.find((arg): arg is Error => arg instanceof Error);
      if (error) {
        Sentry.captureException(error, {
          extra: { args: args.map(safe) },
        });
      }
    }
  };

  console.log = (...args: unknown[]) => write("info", args, original.log);
  console.info = (...args: unknown[]) => write("info", args, original.info);
  console.warn = (...args: unknown[]) => write("warn", args, original.warn);
  console.error = (...args: unknown[]) => write("error", args, original.error);

  globalObject[PATCH_FLAG] = true;
}
