/** Tipos compartidos por la UI de la oficina (espejo de las rutas /api/office). */

export type DepartmentId =
  | "direction"
  | "product"
  | "design"
  | "frontend"
  | "backend"
  | "mobile"
  | "devops"
  | "qa"
  | "security"
  | "data"
  | "quant"
  | "growth"
  | "sales"
  | "support"
  | "finance"
  | "people"
  | "docs";

export type OfficeRoom =
  | "lobby"
  | "trading-floor"
  | "strategy-lab"
  | "builder-studio"
  | "meeting-room"
  | "ai-assistant"
  | "rooftop";

export type ModelPreset = "openai" | "mixed" | "copilot" | "local";

export interface ModelOption {
  id: string;
  label: string;
  provider: string;
  kind: "reasoning" | "general" | "code" | "vision" | "fast";
  note?: string;
}

export interface Department {
  id: DepartmentId;
  name: string;
  short: string;
  emoji: string;
  color: string;
  mission: string;
  services: string[];
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: DepartmentId;
  departmentName: string;
  departmentColor: string;
  seniority: "lead" | "senior" | "mid";
  room: OfficeRoom;
  emoji: string;
  bio: string;
  skills: string[];
  deliverables: string[];
  kpis: string[];
  slot: number;
  defaultModel: string;
}

export interface CompanyPayload {
  ok: true;
  preset: ModelPreset;
  configured: boolean;
  models: ModelOption[];
  presetModels: string[];
  departments: Department[];
  employees: Employee[];
  totals: { employees: number; departments: number; models: number };
  provider?: { configured: boolean; host: string | null };
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: number;
  model?: string;
  mode?: "ai" | "offline" | "error";
  error?: boolean;
}

export interface ChatTaskContext {
  title?: string;
  deliverable?: string;
  instructions?: string;
  plan?: string;
}

export interface ChatReply {
  ok: true;
  mode: "ai" | "offline";
  model: string;
  text: string;
  employee: {
    id: string;
    name: string;
    role: string;
    department: DepartmentId;
    departmentName: string;
    defaultModel: string;
    model: string;
  };
  notice?: string;
  usage?: { prompt?: number; completion?: number; total?: number };
}

export type ProjectKind = "web" | "app" | "saas" | "api" | "bot" | "custom";

export interface SprintTask {
  id: string;
  title: string;
  department: DepartmentId;
  employeeId: string;
  employeeName: string;
  deliverable: string;
  instructions: string;
  priority: "alta" | "media" | "baja";
  estimate: string;
  dependsOn: string[];
}

export interface SprintPlan {
  name: string;
  pitch: string;
  summary: string;
  kind: ProjectKind;
  goals: string[];
  stack: string[];
  risks: string[];
  tasks: SprintTask[];
  createdAt: number;
  source: "ai" | "template";
}

export interface SprintReply {
  ok: true;
  mode: "ai" | "offline";
  model: string;
  plan: SprintPlan;
  notice?: string;
}

export type MarketKind = "crypto" | "stocks";

export interface MarketAsset {
  symbol: string;
  display: string;
  market: MarketKind;
  price: number;
  changePct: number;
  high: number;
  low: number;
  volume: number;
  sparkline: number[];
  updatedAt: number;
  source: "binance" | "yahoo";
}

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface MarketIndicators {
  sma20: number | null;
  sma50: number | null;
  ema12: number | null;
  ema26: number | null;
  rsi14: number | null;
  macd: { line: number; signal: number; hist: number } | null;
  atr14: number | null;
  atrPct: number | null;
  bb: { upper: number; middle: number; lower: number; widthPct: number } | null;
  support: number;
  resistance: number;
  trendScore: number;
  trendLabel: string;
  volatilityPct: number;
}

export interface MarketSnapshot extends MarketAsset {
  candles: Candle[];
  indicators: MarketIndicators;
  period: { bars: number; high: number; low: number; interval: string };
}

export interface MarketAnalysis {
  bias: "alcista" | "bajista" | "neutral";
  confidence: number;
  thesis: string;
  levels: {
    entry: number | null;
    stop: number | null;
    target1: number | null;
    target2: number | null;
    riskReward: number | null;
  };
  scenarios: Array<{ name: string; condition: string; target: string }>;
  risks: string[];
  catalysts: string[];
  invalidation: string;
  checklist: string[];
}

export interface MarketOverviewReply {
  ok: true;
  market: MarketKind;
  assets: MarketAsset[];
  failures: Array<{ symbol: string; error: string }>;
  updatedAt: number;
  sources: string[];
}

export interface MarketAnalysisReply {
  ok: true;
  mode: "ai" | "rules";
  model: string | null;
  symbol: string;
  market: MarketKind;
  snapshot: MarketSnapshot;
  analysis: MarketAnalysis;
  notice?: string;
  analyst?: { id: string; name: string; role: string };
  disclaimer: string;
}

export interface SprintArtifact {
  taskId: string;
  employeeId: string;
  employeeName: string;
  model: string;
  mode: "ai" | "offline";
  text: string;
  at: number;
}

export type Panel = "team" | "desk" | "sprint" | "markets" | "models" | null;

export const PROJECT_KIND_OPTIONS: Array<{ id: ProjectKind; label: string; hint: string }> = [
  { id: "web", label: "Web / Landing", hint: "Web de marketing, portfolio o producto." },
  { id: "app", label: "App móvil", hint: "iOS/Android con login y datos." },
  { id: "saas", label: "SaaS", hint: "Cuentas, planes, panel y API." },
  { id: "api", label: "API / Backend", hint: "Servicio HTTP con datos y auth." },
  { id: "bot", label: "Bot de trading", hint: "Crypto/bolsa: señal, riesgo y ejecución." },
  { id: "custom", label: "Otro", hint: "Describe el proyecto y la IA lo reparte." },
];
