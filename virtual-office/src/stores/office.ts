import { create } from "zustand";
import * as officeApi from "@/lib/office/api";
import type {
  ChatMessage,
  CompanyPayload,
  Employee,
  MarketAnalysis,
  MarketAsset,
  MarketKind,
  MarketSnapshot,
  Panel,
  ProjectKind,
  SprintArtifact,
  SprintPlan,
} from "@/lib/office/types";

const MODEL_KEY = "oryon-office-models";
const WATCH_KEY = "oryon-office-watchlist";

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento lleno o bloqueado: no es crítico */
  }
}

let messageCounter = 0;
function messageId() {
  messageCounter += 1;
  return `m${Date.now().toString(36)}-${messageCounter}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Error inesperado.";
}

export interface SprintState {
  brief: string;
  kind: ProjectKind;
  plan: SprintPlan | null;
  planBusy: boolean;
  running: boolean;
  selected: string[];
  artifacts: Record<string, SprintArtifact>;
  status: Record<string, "idle" | "running" | "done" | "error">;
  errors: Record<string, string>;
  notice: string | null;
}

export interface MarketsState {
  market: MarketKind;
  assets: MarketAsset[];
  busy: boolean;
  error: string | null;
  selected: string | null;
  snapshot: MarketSnapshot | null;
  analysis: MarketAnalysis | null;
  analysisMode: "ai" | "rules" | null;
  analysisBusy: boolean;
  analysisError: string | null;
  notice: string | null;
  updatedAt: number | null;
  failures: Array<{ symbol: string; error: string }>;
  sources: string[];
  watchlist: string[];
}

interface OfficeState {
  company: CompanyPayload | null;
  companyError: string | null;
  loadingCompany: boolean;
  panel: Panel;
  activeEmployeeId: string | null;
  messages: Record<string, ChatMessage[]>;
  busy: Record<string, boolean>;
  modelOverrides: Record<string, string>;
  notice: string | null;

  loadCompany: () => Promise<void>;
  openPanel: (panel: Exclude<Panel, null>) => void;
  closePanel: () => void;
  openDesk: (employeeId: string) => void;
  setModel: (employeeId: string, model: string) => void;
  setNotice: (notice: string | null) => void;
  sendMessage: (
    employeeId: string,
    text: string,
    options?: { deliverable?: boolean },
  ) => Promise<void>;
  clearConversation: (employeeId: string) => void;

  sprint: SprintState;
  setSprintBrief: (brief: string) => void;
  setSprintKind: (kind: ProjectKind) => void;
  planSprint: () => Promise<void>;
  toggleTask: (taskId: string) => void;
  selectAllTasks: () => void;
  runSprint: () => Promise<void>;
  resetSprint: () => void;
  setSprintNotice: (notice: string | null) => void;

  markets: MarketsState;
  setMarketTab: (market: MarketKind) => void;
  loadMarket: (market?: MarketKind) => Promise<void>;
  selectAsset: (symbol: string) => void;
  analyzeSelected: () => Promise<void>;
  toggleWatch: (market: MarketKind, symbol: string) => void;
  setMarketsNotice: (notice: string | null) => void;
}

const initialSprint: SprintState = {
  brief: "",
  kind: "web",
  plan: null,
  planBusy: false,
  running: false,
  selected: [],
  artifacts: {},
  status: {},
  errors: {},
  notice: null,
};

const initialMarkets: MarketsState = {
  market: "crypto",
  assets: [],
  busy: false,
  error: null,
  selected: null,
  snapshot: null,
  analysis: null,
  analysisMode: null,
  analysisBusy: false,
  analysisError: null,
  notice: null,
  updatedAt: null,
  failures: [],
  sources: [],
  watchlist: [],
};

export const useOfficeStore = create<OfficeState>()((set, get) => ({
  company: null,
  companyError: null,
  loadingCompany: false,
  panel: null,
  activeEmployeeId: null,
  messages: {},
  busy: {},
  modelOverrides: {},
  notice: null,

  async loadCompany() {
    if (get().loadingCompany) return;
    set({ loadingCompany: true, companyError: null });
    try {
      const company = await officeApi.fetchCompany();
      set({
        company,
        loadingCompany: false,
        modelOverrides: readLocal<Record<string, string>>(MODEL_KEY, {}),
        markets: {
          ...get().markets,
          watchlist: readLocal<string[]>(WATCH_KEY, []),
        },
      });
    } catch (error) {
      set({ loadingCompany: false, companyError: errorMessage(error) });
    }
  },

  openPanel(panel) {
    document.exitPointerLock?.();
    set({ panel });
  },

  closePanel() {
    set({ panel: null });
  },

  openDesk(employeeId) {
    document.exitPointerLock?.();
    set({ panel: "desk", activeEmployeeId: employeeId });
  },

  setModel(employeeId, model) {
    const next = { ...get().modelOverrides, [employeeId]: model.trim() };
    writeLocal(MODEL_KEY, next);
    set({ modelOverrides: next });
  },

  setNotice(notice) {
    set({ notice });
  },

  async sendMessage(employeeId, text, options) {
    const clean = text.trim();
    if (!clean || get().busy[employeeId]) return;

    const previous = get().messages[employeeId] ?? [];
    const userMessage: ChatMessage = {
      id: messageId(),
      role: "user",
      text: clean,
      at: Date.now(),
    };
    const withUser = [...previous, userMessage];

    set((state) => ({
      messages: { ...state.messages, [employeeId]: withUser },
      busy: { ...state.busy, [employeeId]: true },
    }));

    try {
      const reply = await officeApi.sendEmployeeMessage({
        employeeId,
        messages: withUser.map((message) => ({ role: message.role, content: message.text })),
        model: get().modelOverrides[employeeId],
        deliverable: options?.deliverable,
      });

      const assistantMessage: ChatMessage = {
        id: messageId(),
        role: "assistant",
        text: reply.text,
        at: Date.now(),
        model: reply.model,
        mode: reply.mode,
      };

      set((state) => ({
        messages: {
          ...state.messages,
          [employeeId]: [...(state.messages[employeeId] ?? []), assistantMessage],
        },
        notice: reply.notice ?? state.notice,
      }));
    } catch (error) {
      const assistantMessage: ChatMessage = {
        id: messageId(),
        role: "assistant",
        text: errorMessage(error),
        at: Date.now(),
        mode: "error",
        error: true,
      };
      set((state) => ({
        messages: {
          ...state.messages,
          [employeeId]: [...(state.messages[employeeId] ?? []), assistantMessage],
        },
      }));
    } finally {
      set((state) => ({ busy: { ...state.busy, [employeeId]: false } }));
    }
  },

  clearConversation(employeeId) {
    set((state) => ({ messages: { ...state.messages, [employeeId]: [] } }));
  },

  sprint: initialSprint,

  setSprintBrief(brief) {
    set((state) => ({ sprint: { ...state.sprint, brief } }));
  },

  setSprintKind(kind) {
    set((state) => ({ sprint: { ...state.sprint, kind } }));
  },

  async planSprint() {
    const sprint = get().sprint;
    if (!sprint.brief.trim() || sprint.planBusy) return;
    set({
      sprint: {
        ...sprint,
        planBusy: true,
        notice: null,
        plan: null,
        artifacts: {},
        status: {},
        errors: {},
        selected: [],
      },
    });
    try {
      const reply = await officeApi.planSprint({
        brief: sprint.brief.trim(),
        kind: sprint.kind,
      });
      set((state) => ({
        sprint: {
          ...state.sprint,
          planBusy: false,
          plan: reply.plan,
          selected: reply.plan.tasks.map((task) => task.id),
          status: Object.fromEntries(reply.plan.tasks.map((task) => [task.id, "idle" as const])),
          notice: reply.notice ?? null,
        },
      }));
    } catch (error) {
      set((state) => ({
        sprint: { ...state.sprint, planBusy: false, notice: errorMessage(error) },
      }));
    }
  },

  toggleTask(taskId) {
    set((state) => {
      const selected = state.sprint.selected.includes(taskId)
        ? state.sprint.selected.filter((id) => id !== taskId)
        : [...state.sprint.selected, taskId];
      return { sprint: { ...state.sprint, selected } };
    });
  },

  selectAllTasks() {
    set((state) => {
      if (!state.sprint.plan) return state;
      const all = state.sprint.plan.tasks.map((task) => task.id);
      const selected = state.sprint.selected.length === all.length ? [] : all;
      return { sprint: { ...state.sprint, selected } };
    });
  },

  async runSprint() {
    const sprint = get().sprint;
    const plan = sprint.plan;
    if (!plan || sprint.running) return;

    const tasks = plan.tasks.filter((task) => sprint.selected.includes(task.id));
    if (tasks.length === 0) {
      set({ sprint: { ...sprint, notice: "Selecciona al menos una tarea para ejecutar." } });
      return;
    }

    const planContext = [
      `${plan.name} — ${plan.pitch}`,
      plan.summary,
      `Objetivos: ${plan.goals.join("; ")}`,
      `Stack: ${plan.stack.join(", ")}`,
      `Riesgos: ${plan.risks.join("; ")}`,
      `Tareas del sprint: ${plan.tasks.map((task) => `${task.id} ${task.title}`).join(" | ")}`,
    ].join("\n");

    set({
      sprint: {
        ...sprint,
        running: true,
        artifacts: {},
        errors: {},
        notice: null,
        status: Object.fromEntries(plan.tasks.map((task) => [task.id, "idle" as const])),
      },
    });

    const queue = [...tasks];

    const worker = async () => {
      while (queue.length > 0) {
        const task = queue.shift();
        if (!task) break;

        set((state) => ({
          sprint: {
            ...state.sprint,
            status: { ...state.sprint.status, [task.id]: "running" },
          },
        }));

        try {
          const reply = await officeApi.sendEmployeeMessage({
            employeeId: task.employeeId,
            model: get().modelOverrides[task.employeeId],
            deliverable: true,
            messages: [
              {
                role: "user",
                content: `Ejecuta la tarea ${task.id} "${task.title}" del sprint "${plan.name}".\nEntregable: ${task.deliverable}.\nProduce el artefacto final y declara supuestos.`,
              },
            ],
            task: {
              title: task.title,
              deliverable: task.deliverable,
              instructions: task.instructions,
              plan: planContext,
            },
          });

          const artifact: SprintArtifact = {
            taskId: task.id,
            employeeId: task.employeeId,
            employeeName: task.employeeName,
            model: reply.model,
            mode: reply.mode,
            text: reply.text,
            at: Date.now(),
          };

          set((state) => ({
            sprint: {
              ...state.sprint,
              artifacts: { ...state.sprint.artifacts, [task.id]: artifact },
              status: { ...state.sprint.status, [task.id]: "done" },
            },
          }));
        } catch (error) {
          set((state) => ({
            sprint: {
              ...state.sprint,
              status: { ...state.sprint.status, [task.id]: "error" },
              errors: { ...state.sprint.errors, [task.id]: errorMessage(error) },
            },
          }));
        }
      }
    };

    await Promise.all([worker(), worker()]);

    const finalState = get().sprint;
    const done = Object.values(finalState.status).filter((status) => status === "done").length;
    const failed = Object.values(finalState.status).filter((status) => status === "error").length;
    set({
      sprint: {
        ...finalState,
        running: false,
        notice: `Sprint terminado: ${done} entregable(s) generados${failed ? `, ${failed} con error` : ""}.`,
      },
    });
  },

  resetSprint() {
    set({ sprint: { ...initialSprint } });
  },

  setSprintNotice(notice) {
    set((state) => ({ sprint: { ...state.sprint, notice } }));
  },

  markets: initialMarkets,

  setMarketTab(market) {
    set((state) => ({
      markets: {
        ...state.markets,
        market,
        selected: null,
        snapshot: null,
        analysis: null,
        analysisMode: null,
        analysisError: null,
      },
    }));
  },

  async loadMarket(requested) {
    const state = get().markets;
    const market = requested ?? state.market;
    if (state.busy) return;
    set({ markets: { ...state, market, busy: true, error: null } });
    try {
      const reply = await officeApi.fetchMarkets(market);
      set((current) => {
        const stillOnTab = current.markets.market === market;
        if (!stillOnTab) return { markets: { ...current.markets, busy: false } };
        const selected =
          current.markets.selected && reply.assets.some((asset) => asset.symbol === current.markets.selected)
            ? current.markets.selected
            : (reply.assets[0]?.symbol ?? null);
        return {
          markets: {
            ...current.markets,
            busy: false,
            assets: reply.assets,
            selected,
            failures: reply.failures,
            sources: reply.sources,
            updatedAt: reply.updatedAt,
            error: reply.assets.length ? null : "No se pudo cargar ningún activo.",
          },
        };
      });
    } catch (error) {
      set((current) => ({
        markets: { ...current.markets, busy: false, error: errorMessage(error) },
      }));
    }
  },

  selectAsset(symbol) {
    set((state) => ({
      markets: {
        ...state.markets,
        selected: symbol,
        snapshot: null,
        analysis: null,
        analysisMode: null,
        analysisError: null,
        notice: null,
      },
    }));
  },

  async analyzeSelected() {
    const state = get().markets;
    const symbol = state.selected;
    if (!symbol || state.analysisBusy) return;
    set({ markets: { ...state, analysisBusy: true, analysisError: null, notice: null } });
    try {
      const reply = await officeApi.analyzeMarket({
        symbol,
        market: state.market,
      });
      set((current) => ({
        markets: {
          ...current.markets,
          analysisBusy: false,
          snapshot: reply.snapshot,
          analysis: reply.analysis,
          analysisMode: reply.mode,
          notice: reply.notice ?? null,
        },
      }));
    } catch (error) {
      set((current) => ({
        markets: { ...current.markets, analysisBusy: false, analysisError: errorMessage(error) },
      }));
    }
  },

  toggleWatch(market, symbol) {
    const key = `${market}:${symbol}`;
    const watchlist = get().markets.watchlist.includes(key)
      ? get().markets.watchlist.filter((entry) => entry !== key)
      : [...get().markets.watchlist, key];
    writeLocal(WATCH_KEY, watchlist);
    set((state) => ({ markets: { ...state.markets, watchlist } }));
  },

  setMarketsNotice(notice) {
    set((state) => ({ markets: { ...state.markets, notice } }));
  },
}));

/** Modelo efectivo de un empleado (override local > defecto del servidor). */
export function modelFor(employee: Employee, overrides: Record<string, string>): string {
  return overrides[employee.id] || employee.defaultModel;
}
