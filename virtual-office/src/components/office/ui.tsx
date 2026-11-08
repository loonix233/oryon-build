import { useId, useState, type ReactNode } from "react";
import type { Candle } from "@/lib/office/types";

/* ------------------------------------------------------------------ */
/* Formato                                                             */
/* ------------------------------------------------------------------ */

export function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const absolute = Math.abs(value);
  const decimals = absolute >= 1000 ? 2 : absolute >= 10 ? 2 : absolute >= 1 ? 3 : absolute >= 0.01 ? 5 : 8;
  return value.toLocaleString("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("es-ES", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function changeClass(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) < 0.0001) return "oo-flat";
  return value > 0 ? "oo-up" : "oo-down";
}

export function timeAgo(timestamp: number): string {
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return `hace ${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `hace ${minutes}m`;
  const hours = Math.round(minutes / 60);
  return `hace ${hours}h`;
}

export function copyText(text: string): void {
  void navigator.clipboard?.writeText(text).catch(() => {
    /* el navegador puede bloquear el portapapeles */
  });
}

export function downloadFile(name: string, content: string, mime = "text/markdown;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/* ------------------------------------------------------------------ */
/* Markdown ligero                                                     */
/* ------------------------------------------------------------------ */

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`\n]+`|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    index += 1;

    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        const safe = /^(https?:|mailto:)/i.test(href);
        nodes.push(
          safe ? (
            <a key={key} href={href} target="_blank" rel="noreferrer noopener" style={{ color: "#38bdf8" }}>
              {label}
            </a>
          ) : (
            <span key={key}>{label}</span>
          ),
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="oo-code">
      <div className="oo-code__head">
        <span>{language || "code"}</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="oo-btn oo-btn--ghost oo-btn--sm"
          onClick={() => {
            copyText(code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }}
        >
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const BLOCK_START = /^(#{1,4}\s|[-*+]\s|\d+[.)]\s|>\s?|\||```)/;

export function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    const fence = /^```([\w+#.-]*)\s*$/.exec(line);
    if (fence) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !/^```/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push(<CodeBlock key={`b${key++}`} code={codeLines.join("\n")} language={fence[1]} />);
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const content = inline(heading[2], `h${key}`);
      blocks.push(
        level === 1 ? (
          <h2 key={`b${key++}`}>{content}</h2>
        ) : level === 2 ? (
          <h3 key={`b${key++}`}>{content}</h3>
        ) : (
          <h4 key={`b${key++}`}>{content}</h4>
        ),
      );
      index += 1;
      continue;
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push(<hr key={`b${key++}`} style={{ border: 0, borderTop: "1px solid rgba(148,163,184,.18)", margin: "14px 0" }} />);
      index += 1;
      continue;
    }

    // Tabla
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[index + 1] ?? "")) {
      const header = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && /^\s*\|.*\|\s*$/.test(lines[index])) {
        rows.push(lines[index].trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()));
        index += 1;
      }
      blocks.push(
        <table key={`b${key++}`}>
          <thead>
            <tr>
              {header.map((cell, cellIndex) => (
                <th key={cellIndex}>{inline(cell, `th${key}-${cellIndex}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{inline(cell, `td${key}-${rowIndex}-${cellIndex}`)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      );
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*+]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`b${key++}`}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{inline(item, `li${key}-${itemIndex}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`b${key++}`}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{inline(item, `oli${key}-${itemIndex}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(<blockquote key={`b${key++}`}>{inline(quote.join(" "), `q${key}`)}</blockquote>);
      continue;
    }

    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() !== "" && !BLOCK_START.test(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(<p key={`b${key++}`}>{inline(paragraph.join(" "), `p${key}`)}</p>);
  }

  return <div className="oo-rich">{blocks}</div>;
}

/* ------------------------------------------------------------------ */
/* Gráficas                                                            */
/* ------------------------------------------------------------------ */

export function Sparkline({
  values,
  width = 62,
  height = 22,
  className = "oo-asset__spark",
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  if (!values || values.length < 2) return <svg className={className} viewBox={`0 0 ${width} ${height}`} />;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = width / (values.length - 1);
  const path = values
    .map((value, index) => {
      const x = index * step;
      const y = height - 2 - ((value - min) / range) * (height - 4);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const positive = values[values.length - 1] >= values[0];

  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <path d={path} fill="none" stroke={positive ? "#34d399" : "#f87171"} strokeWidth={1.5} />
    </svg>
  );
}

export function PriceChart({
  candles,
  support,
  resistance,
  height = 190,
}: {
  candles: Candle[];
  support?: number;
  resistance?: number;
  height?: number;
}) {
  const gradientId = useId().replace(/[:]/g, "");
  const width = 640;

  if (!candles || candles.length < 2) {
    return <div className="oo-empty">Sin velas para dibujar.</div>;
  }

  const closes = candles.map((candle) => candle.c);
  const extra = [support, resistance].filter((value): value is number => typeof value === "number");
  const min = Math.min(...closes, ...extra);
  const max = Math.max(...closes, ...extra);
  const range = max - min || 1;

  const toY = (value: number) => height - 12 - ((value - min) / range) * (height - 24);
  const step = width / (closes.length - 1);
  const line = closes
    .map((value, index) => `${index === 0 ? "M" : "L"}${(index * step).toFixed(2)},${toY(value).toFixed(2)}`)
    .join(" ");
  const lastX = (closes.length - 1) * step;
  const area = `${line} L${lastX.toFixed(2)},${height - 6} L0,${height - 6} Z`;
  const positive = closes[closes.length - 1] >= closes[0];
  const stroke = positive ? "#34d399" : "#f87171";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height, display: "block" }} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`grad-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0.25, 0.5, 0.75].map((fraction) => (
        <line
          key={fraction}
          x1={0}
          x2={width}
          y1={height * fraction}
          y2={height * fraction}
          stroke="rgba(148,163,184,0.1)"
          strokeWidth={1}
        />
      ))}

      {typeof resistance === "number" && (
        <line
          x1={0}
          x2={width}
          y1={toY(resistance)}
          y2={toY(resistance)}
          stroke="rgba(248,113,113,0.45)"
          strokeWidth={1}
          strokeDasharray="5 5"
        />
      )}
      {typeof support === "number" && (
        <line
          x1={0}
          x2={width}
          y1={toY(support)}
          y2={toY(support)}
          stroke="rgba(16,185,129,0.45)"
          strokeWidth={1}
          strokeDasharray="5 5"
        />
      )}

      <path d={area} fill={`url(#grad-${gradientId})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
      <circle cx={lastX} cy={toY(closes[closes.length - 1])} r={3} fill={stroke} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Piezas pequeñas                                                     */
/* ------------------------------------------------------------------ */

export function Spinner() {
  return <span className="oo-spinner" aria-label="Cargando" />;
}

export function Avatar({ emoji, color, size = 38 }: { emoji: string; color: string; size?: number }) {
  return (
    <div
      className="oo-avatar"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(160deg, ${color}26, rgba(15,23,42,.9))`,
        borderColor: `${color}66`,
        fontSize: size * 0.46,
        boxShadow: `inset 0 0 18px ${color}22`,
      }}
    >
      <span>{emoji}</span>
    </div>
  );
}

export function StatusDot({ status }: { status: "idle" | "running" | "done" | "error" }) {
  return <span className={`oo-status-dot oo-status-dot--${status}`} />;
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="oo-empty">
      <div className="oo-empty__icon">{icon}</div>
      <strong style={{ color: "#94a3b8", fontSize: 13 }}>{title}</strong>
      {children}
    </div>
  );
}
