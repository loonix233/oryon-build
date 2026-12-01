"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import {
  AUTO_PROVIDER_OPTIONS,
  normalizeApiKey,
} from "@/lib/ai/auto";
import type { AiSettingsView } from "@/lib/ai/config";
import type { AiProtocol } from "@/lib/ai/providers";

interface ProviderPreset {
  id: string;
  label: string;
  protocol: AiProtocol;
  baseUrl: string;
  model: string;
  keyUrl: string | null;
}

const PROVIDERS: readonly ProviderPreset[] = [
  {
    id: "openai",
    label: "OpenAI",
    protocol: "openai",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-5",
    keyUrl: "https://console.anthropic.com/settings/keys",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    protocol: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-3.5-flash",
    keyUrl: "https://aistudio.google.com/app/apikey",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    protocol: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
    keyUrl: "https://openrouter.ai/keys",
  },
  {
    id: "groq",
    label: "Groq",
    protocol: "openai",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
    keyUrl: "https://console.groq.com/keys",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
    keyUrl: "https://platform.deepseek.com/api_keys",
  },
  {
    id: "mistral",
    label: "Mistral",
    protocol: "openai",
    baseUrl: "https://api.mistral.ai/v1",
    model: "mistral-small-latest",
    keyUrl: "https://console.mistral.ai/api-keys",
  },
  {
    id: "xai",
    label: "xAI (Grok)",
    protocol: "openai",
    baseUrl: "https://api.x.ai/v1",
    model: "grok-4",
    keyUrl: "https://console.x.ai",
  },
  {
    id: "together",
    label: "Together AI",
    protocol: "openai",
    baseUrl: "https://api.together.xyz/v1",
    model: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    keyUrl: "https://api.together.ai/settings/api-keys",
  },
  {
    id: "perplexity",
    label: "Perplexity",
    protocol: "openai",
    baseUrl: "https://api.perplexity.ai",
    model: "sonar",
    keyUrl: "https://www.perplexity.ai/settings/api",
  },
  {
    id: "fireworks",
    label: "Fireworks AI",
    protocol: "openai",
    baseUrl: "https://api.fireworks.ai/inference/v1",
    model: "accounts/fireworks/models/llama-v3p3-70b-instruct",
    keyUrl: "https://fireworks.ai/account/api-keys",
  },
  {
    id: "cerebras",
    label: "Cerebras",
    protocol: "openai",
    baseUrl: "https://api.cerebras.ai/v1",
    model: "llama-3.3-70b",
    keyUrl: "https://cloud.cerebras.ai/",
  },
  {
    id: "github",
    label: "GitHub Models",
    protocol: "openai",
    baseUrl: "https://models.inference.ai.azure.com",
    model: "gpt-4o-mini",
    keyUrl: "https://github.com/settings/tokens",
  },
  {
    id: "huggingface",
    label: "Hugging Face",
    protocol: "openai",
    baseUrl: "https://router.huggingface.co/v1",
    model: "meta-llama/Llama-3.3-70B-Instruct",
    keyUrl: "https://huggingface.co/settings/tokens",
  },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    protocol: "openai",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    model: "meta/llama-3.3-70b-instruct",
    keyUrl: "https://build.nvidia.com/",
  },
  {
    id: "moonshot",
    label: "Moonshot (Kimi)",
    protocol: "openai",
    baseUrl: "https://api.moonshot.cn/v1",
    model: "moonshot-v1-8k",
    keyUrl: "https://platform.moonshot.cn/console/api-keys",
  },
  {
    id: "ollama",
    label: "Ollama (local)",
    protocol: "openai",
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "llama3.2",
    keyUrl: null,
  },
  {
    id: "lmstudio",
    label: "LM Studio (local)",
    protocol: "openai",
    baseUrl: "http://127.0.0.1:1234/v1",
    model: "local-model",
    keyUrl: null,
  },
  {
    id: "copilot",
    label: "Copilot proxy (local)",
    protocol: "openai",
    baseUrl: "http://127.0.0.1:4141/v1",
    model: "gpt-4.1",
    keyUrl: null,
  },
  {
    id: "custom",
    label: "Otro proveedor o servidor propio",
    protocol: "openai",
    baseUrl: "",
    model: "",
    keyUrl: null,
  },
] as const;

function providerFor(baseUrl: string, protocol: AiProtocol): string {
  const match = PROVIDERS.find(
    (provider) =>
      provider.baseUrl &&
      provider.baseUrl === baseUrl.replace(/\/+$/, "") &&
      provider.protocol === protocol,
  );
  return match?.id ?? "custom";
}

const PROVIDER_TONES: Record<string, string> = {
  openai: "border-[#10a37f]/35 bg-[#10a37f]/10 text-[#0b7a5f]",
  gemini: "border-[#4285f4]/35 bg-[#4285f4]/10 text-[#2563eb]",
  anthropic: "border-[#d97757]/35 bg-[#d97757]/10 text-[#b45309]",
  groq: "border-[#f55036]/35 bg-[#f55036]/10 text-[#c2410c]",
  deepseek: "border-[#4d6bfe]/35 bg-[#4d6bfe]/10 text-[#3b5bdb]",
  openrouter: "border-[#6366f1]/35 bg-[#6366f1]/10 text-[#4f46e5]",
  mistral: "border-[#ff7000]/35 bg-[#ff7000]/10 text-[#c2410c]",
  xai: "border-ink/25 bg-ink/5 text-ink",
  local: "border-accent/35 bg-accent/10 text-accent",
};

function providerTone(id: string): string {
  return PROVIDER_TONES[id] ?? "border-line bg-surface-2 text-muted";
}

function providerInitials(label: string): string {
  const parts = label.trim().split(/[\s/·.,-]+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const second = parts.length > 1 ? (parts[1][0] ?? "") : "";
  return `${first}${second}`.toUpperCase();
}

interface TestResponse {
  ok?: boolean;
  code?: string;
  status?: number;
  detail?: string;
  message?: string;
  latencyMs?: number;
  model?: string;
}

export function AiSettingsPanel({ initial }: { initial: AiSettingsView }) {
  const t = useT();
  const router = useRouter();
  const initialProtocol = initial.userProtocol || initial.protocol;
  const [provider, setProvider] = useState(
    providerFor(initial.baseUrl, initialProtocol),
  );
  const [label, setLabel] = useState("");
  const [protocol, setProtocol] = useState<AiProtocol>(initialProtocol);
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState("");
  const [quickKey, setQuickKey] = useState("");
  const [quickProvider, setQuickProvider] = useState("");
  const [needsProvider, setNeedsProvider] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickMessage, setQuickMessage] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [providerBusy, setProviderBusy] = useState<string | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState<{
    id: string;
    ok: boolean;
    text: string;
  } | null>(null);

  const selected = PROVIDERS.find((item) => item.id === provider);
  const savedProviders = initial.providers ?? [];
  const editingProvider = editingId
    ? savedProviders.find((item) => item.id === editingId) ?? null
    : null;
  const keyAlreadyStored = editingProvider
    ? editingProvider.hasKey
    : initial.userHasKey;
  const hasUserConfig = Boolean(
    initial.userBaseUrl || initial.userHasKey || initial.userProtocol,
  );
  const normalizedInitialBase = initial.baseUrl.replace(/\/+$/, "");
  const activeProvider = initial.configured
    ? PROVIDERS.find(
        (item) =>
          item.id !== "custom" &&
          item.baseUrl === normalizedInitialBase &&
          item.protocol === initialProtocol,
      )
    : undefined;

  const resetFeedback = () => {
    setError(null);
    setMessage(null);
    setDetail(null);
  };

  const chooseProvider = (id: string) => {
    setProvider(id);
    const next = PROVIDERS.find((item) => item.id === id);
    if (next && next.id !== "custom") {
      setProtocol(next.protocol);
      setBaseUrl(next.baseUrl);
      setModel(next.model);
      setModels([]);
      setModelsError(null);
    }
    resetFeedback();
  };

  const chooseProtocol = (value: string) => {
    const next = value as AiProtocol;
    setProtocol(next);
    const match = PROVIDERS.find(
      (item) =>
        item.id !== "custom" &&
        item.protocol === next &&
        item.baseUrl === baseUrl.replace(/\/+$/, ""),
    );
    setProvider(match?.id ?? "custom");
    setModels([]);
    setModelsError(null);
    resetFeedback();
  };

  const connect = async () => {
    const key = normalizeApiKey(quickKey);
    if (key.length < 8) {
      setQuickError(t("Pega una clave válida."));
      return;
    }

    if (quickProvider === "manual") {
      setManualOpen(true);
      setQuickError(null);
      return;
    }

    setConnecting(true);
    setQuickError(null);
    setQuickMessage(null);

    try {
      const response = await fetch("/api/ai/settings/auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: key,
          provider: quickProvider || undefined,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        code?: string;
        needsProvider?: boolean;
        provider?: string;
        protocol?: string;
        baseUrl?: string;
        model?: string;
        suggested?: {
          protocol?: string;
          baseUrl?: string;
          model?: string;
        };
      };

      if (!response.ok || !data.ok) {
        if (data.suggested?.baseUrl) {
          const suggestedProtocol =
            (data.suggested.protocol as AiProtocol | undefined) ?? protocol;
          setBaseUrl(data.suggested.baseUrl);
          setProtocol(suggestedProtocol);
          setProvider(providerFor(data.suggested.baseUrl, suggestedProtocol));
          if (data.suggested.model) setModel(data.suggested.model);
        }

        if (data.code === "unrecognized") {
          setNeedsProvider(true);
          setQuickError(
            t(
              "No reconozco esta clave. Elige tu proveedor abajo y vuelve a pulsar Conectar.",
            ),
          );
          return;
        }

        setQuickError(
          t(
            "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.",
          ),
        );
        setManualOpen(true);
        return;
      }

      const nextProtocol = (data.protocol as AiProtocol | undefined) ?? protocol;
      setQuickKey("");
      setApiKey("");
      setNeedsProvider(false);
      setQuickProvider("");
      setBaseUrl(data.baseUrl ?? baseUrl);
      setModel(data.model ?? model);
      setProtocol(nextProtocol);
      setProvider(providerFor(data.baseUrl ?? baseUrl, nextProtocol));
      setQuickMessage(
        t("Conectado a {provider} con el modelo {model}.")
          .replace("{provider}", data.provider ?? "")
          .replace("{model}", data.model ?? ""),
      );
      router.refresh();
    } catch {
      setQuickError(
        t(
          "No he podido verificar la clave. Revisa que sea correcta o configúrala a mano.",
        ),
      );
      setManualOpen(true);
    } finally {
      setConnecting(false);
    }
  };

  const activateSaved = async (id: string, label: string) => {
    setProviderBusy(id);
    resetFeedback();
    try {
      const response = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate", id }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setQuickError(data.error ?? t("No se pudo activar la API."));
        return;
      }
      setQuickMessage(`${t("Ahora se está usando")} ${label}.`);
      router.refresh();
    } catch {
      setQuickError(t("No se pudo activar la API."));
    } finally {
      setProviderBusy(null);
    }
  };

  const moveSaved = async (id: string, direction: "up" | "down") => {
    setProviderBusy(id);
    resetFeedback();
    try {
      const response = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "move", id, direction }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setQuickError(data.error ?? t("No se pudo cambiar el orden de las APIs."));
        return;
      }
      router.refresh();
    } catch {
      setQuickError(t("No se pudo cambiar el orden de las APIs."));
    } finally {
      setProviderBusy(null);
    }
  };

  const testSaved = async (id: string) => {
    setProviderBusy(id);
    setProviderNotice(null);
    try {
      const response = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", id }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        latencyMs?: number;
        model?: string;
      };
      setProviderNotice({
        id,
        ok: Boolean(data.ok),
        text: data.ok
          ? t("Conexión correcta: el modelo {model} respondió en {ms} ms.")
              .replace("{model}", data.model ?? "")
              .replace("{ms}", String(data.latencyMs ?? 0))
          : data.message ?? data.error ?? t("No se pudo probar la API."),
      });
    } catch {
      setProviderNotice({
        id,
        ok: false,
        text: t("No se pudo probar la API."),
      });
    } finally {
      setProviderBusy(null);
    }
  };

  const removeSaved = async (id: string) => {
    if (!window.confirm(t("¿Eliminar esta API?"))) return;
    setProviderBusy(id);
    resetFeedback();
    try {
      const response = await fetch(
        `/api/ai/providers?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setQuickError(data.error ?? t("No se pudo eliminar la API."));
        return;
      }
      if (editingId === id) {
        setEditingId(null);
        setApiKey("");
      }
      setProviderNotice(null);
      setQuickMessage(t("API eliminada."));
      router.refresh();
    } catch {
      setQuickError(t("No se pudo eliminar la API."));
    } finally {
      setProviderBusy(null);
    }
  };

  const editSaved = (id: string) => {
    const provider = savedProviders.find((item) => item.id === id);
    if (!provider) return;
    setEditingId(id);
    setProvider(providerFor(provider.baseUrl, provider.protocol));
    setLabel(provider.label);
    setProtocol(provider.protocol);
    setBaseUrl(provider.baseUrl);
    setModel(provider.model);
    setApiKey("");
    setManualOpen(true);
    setModels([]);
    setModelsError(null);
    resetFeedback();
    setQuickError(null);
    setQuickMessage(null);
    document
      .getElementById("ai-manual")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const test = async () => {
    if (!baseUrl.trim() || !model.trim()) {
      setError(t("Rellena la URL base y el modelo antes de probar."));
      return;
    }

    setTesting(true);
    resetFeedback();

    try {
      const response = await fetch("/api/ai/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, model, apiKey, protocol }),
      });
      const data = (await response.json()) as TestResponse;

      if (response.ok && data.ok) {
        if (data.model && data.model !== model) {
          setModel(data.model);
        }
        setMessage(
          t("Conexión correcta: el modelo {model} respondió en {ms} ms.")
            .replace("{model}", data.model ?? model)
            .replace("{ms}", String(data.latencyMs ?? 0)),
        );
        return;
      }

      if (data.code === "insufficient_quota") {
        setError(
          t(
            "El proveedor ha agotado la cuota o el saldo de tu cuenta. Añade créditos o conecta otra clave.",
          ),
        );
      } else if (data.code === "rate_limited") {
        setError(
          t(
            "El proveedor ha limitado las peticiones. Espera unos segundos y vuelve a intentarlo.",
          ),
        );
      } else if (data.code === "unauthorized") {
        setError(
          t(
            "La clave de API no es válida o no tiene permisos para ese modelo.",
          ),
        );
      } else if (data.code === "model_not_found") {
        setError(
          t("El modelo no existe en el proveedor. Revisa el nombre del modelo."),
        );
      } else if (data.code === "missing_key") {
        setError(
          t(
            "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.",
          ),
        );
      } else if (data.code === "empty_response") {
        setError(
          t(
            "El modelo respondió sin texto. Revisa que el nombre del modelo exista en tu proveedor.",
          ),
        );
      } else if (data.code === "invalid_url") {
        setError(t("La URL debe empezar por http:// o https://."));
      } else if (data.code === "missing_fields") {
        setError(t("Rellena la URL base y el modelo antes de probar."));
      } else if (data.status) {
        setError(
          t(
            "El proveedor respondió con error {status}. Revisa la URL, la clave y el modelo.",
          ).replace("{status}", String(data.status)),
        );
      } else {
        setError(
          t(
            "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.",
          ),
        );
      }

      if (data.detail) setDetail(data.detail.slice(0, 400));
    } catch {
      setError(
        t(
          "No se pudo contactar con el proveedor. Revisa la URL y tu conexión.",
        ),
      );
    } finally {
      setTesting(false);
    }
  };

  const loadModels = async () => {
    setModelsLoading(true);
    setModelsError(null);
    setModels([]);
    try {
      const response = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingId && !apiKey.trim()
            ? { action: "models", id: editingId }
            : {
                action: "models",
                baseUrl,
                protocol,
                apiKey: apiKey.trim(),
                providerId: provider,
              },
        ),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        models?: string[];
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setModelsError(data.error ?? t("No se pudieron cargar los modelos."));
        return;
      }
      setModels(data.models ?? []);
      if ((data.models ?? []).length === 0) {
        setModelsError(t("No se pudieron cargar los modelos."));
      }
    } catch {
      setModelsError(t("No se pudieron cargar los modelos."));
    } finally {
      setModelsLoading(false);
    }
  };

  const save = async () => {
    setBusy(true);
    resetFeedback();

    try {
      const response = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          id: editingId ?? undefined,
          label,
          providerId: provider,
          protocol,
          baseUrl,
          model,
          apiKey,
          activate: editingProvider ? editingProvider.active : true,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        provider?: { id: string; label: string };
      };

      if (!response.ok || !data.ok) {
        setError(data.error ?? t("No se pudo guardar la configuración."));
        return;
      }

      setApiKey("");
      setEditingId(null);
      setLabel("");
      setModels([]);
      setModelsError(null);
      setMessage(t("API guardada y activada."));
      router.refresh();
    } catch {
      setError(t("No se pudo guardar la configuración."));
    } finally {
      setBusy(false);
    }
  };

  const disabled = busy || testing;

  return (
    <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Configuración de IA")}
          </h3>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-[1.7] text-muted">
            {t(
              "Guarda varias APIs y alterna entre ellas. Pega una clave para detectar el proveedor o abre la configuración manual.",
            )}
          </p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${
            initial.configured
              ? "border-up/30 bg-up/5 text-up"
              : "border-down/30 bg-down/5 text-down"
          }`}
        >
          {initial.configured ? t("Configurada") : t("Sin configurar")}
        </span>
      </div>

      {initial.source === "env" ? (
        <p className="mt-3 rounded-lg border border-line/70 bg-surface-2/50 px-3 py-2 text-[11px] leading-relaxed text-muted">
          {t(
            "Ahora mismo se está usando la configuración del servidor. Si guardas aquí, tu configuración personal tendrá prioridad.",
          )}
        </p>
      ) : null}

      {initial.source === "auto" ? (
        <p className="mt-3 rounded-lg border border-up/30 bg-up/5 px-3 py-2 text-[11px] leading-relaxed text-up">
          {t(
            "Se ha detectado un proveedor local y se está usando automáticamente. Pulsa Guardar para conservarlo.",
          )}
        </p>
      ) : null}

      {hasUserConfig && savedProviders.length === 0 ? (
        <p className="mt-3 rounded-lg border border-line/70 bg-surface-2/50 px-3 py-2 text-[11px] leading-relaxed text-muted">
          {t("Tienes una configuración personal guardada.")}
        </p>
      ) : null}

      {savedProviders.length > 0 ? (
        <div className="mt-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                {t("Tus APIs de IA")}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                {t(
                  "Guarda varias y cambia entre ellas. La activa es la que usa Oryon.",
                )}
              </p>
            </div>
            <span className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              {savedProviders.length} {t("guardadas")}
            </span>
          </div>

          <ul className="mt-3 grid gap-2.5">
            {savedProviders.map((item, index) => {
              const busy = providerBusy === item.id;
              return (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3.5 transition ${
                    item.active
                      ? "border-up/40 bg-up/[0.035]"
                      : "border-line bg-surface hover:border-accent/30"
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-display text-[15px] leading-none ${providerTone(
                        item.providerId,
                      )}`}
                    >
                      {providerInitials(item.providerLabel)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[13px] font-medium text-ink">
                          {item.label}
                        </p>
                        {item.active ? (
                          <span className="rounded-full border border-up/30 bg-up/10 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-up">
                            {t("En uso")}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate font-mono text-[10px] text-muted">
                        {item.providerLabel} · {item.model}
                      </p>
                      <p className="mt-0.5 font-mono text-[9px] text-muted/60">
                        {item.hasKey
                          ? `${t("Clave terminada en")} ${
                              item.keyHint || "••••"
                            }`
                          : t("Sin clave (proveedor local)")}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => void moveSaved(item.id, "up")}
                        disabled={busy || index === 0}
                        aria-label={t("Subir")}
                        className="rounded-full border border-line px-2 py-1 font-mono text-[11px] text-muted transition hover:text-ink disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => void moveSaved(item.id, "down")}
                        disabled={busy || index === savedProviders.length - 1}
                        aria-label={t("Bajar")}
                        className="rounded-full border border-line px-2 py-1 font-mono text-[11px] text-muted transition hover:text-ink disabled:opacity-30"
                      >
                        ↓
                      </button>
                      {!item.active ? (
                        <button
                          type="button"
                          onClick={() =>
                            void activateSaved(item.id, item.label)
                          }
                          disabled={busy}
                          className="rounded-full border border-accent/40 bg-accent/5 px-3 py-1 text-[11px] font-medium text-accent transition hover:bg-accent/10 disabled:opacity-40"
                        >
                          {busy ? "…" : t("Usar")}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void testSaved(item.id)}
                        disabled={busy}
                        className="rounded-full border border-line px-3 py-1 text-[11px] text-muted transition hover:text-ink disabled:opacity-40"
                      >
                        {t("Probar")}
                      </button>
                      <button
                        type="button"
                        onClick={() => editSaved(item.id)}
                        disabled={busy}
                        className="rounded-full border border-line px-3 py-1 text-[11px] text-muted transition hover:text-ink disabled:opacity-40"
                      >
                        {t("Editar")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeSaved(item.id)}
                        disabled={busy}
                        aria-label={t("Eliminar")}
                        className="rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-40"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  {providerNotice?.id === item.id ? (
                    <p
                      className={`mt-2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                        providerNotice.ok
                          ? "border-up/30 bg-up/5 text-up"
                          : "border-down/30 bg-down/5 text-down"
                      }`}
                    >
                      {providerNotice.text}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
            {t(
              "Si la API activa falla por cuota, red o timeout, Oryon prueba las demás en este orden.",
            )}
          </p>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          {editingId ? t("Editando una API guardada") : t("Añadir una API")}
        </p>
      </div>

      <div className="mt-2 rounded-xl border border-accent/25 bg-accent/[0.04] p-4">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-accent/80">
            {t("Clave de API")}
          </span>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              className="field flex-1"
              value={quickKey}
              onChange={(event) => {
                setQuickKey(event.target.value);
                setNeedsProvider(false);
                setQuickProvider("");
                setQuickError(null);
                setQuickMessage(null);
              }}
              placeholder="sk-... / AIza... / gsk_..."
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={connect}
              disabled={connecting}
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {connecting ? t("Conectando…") : t("Conectar")}
            </button>
          </div>
        </label>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {t(
            "Pega tu clave y pulsa Conectar. Detectamos el proveedor, la URL y el modelo por ti. Si usas un servidor propio, abre la configuración manual.",
          )}
        </p>
        {needsProvider ? (
          <label className="mt-3 flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("¿De qué proveedor es la clave?")}
            </span>
            <select
              className="field"
              value={quickProvider}
              onChange={(event) => {
                setQuickProvider(event.target.value);
                setQuickError(null);
              }}
            >
              <option value="">{t("Selecciona tu proveedor")}</option>
              {AUTO_PROVIDER_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
              <option value="manual">{t("Otro o servidor propio")}</option>
            </select>
            <span className="text-[10.5px] leading-relaxed text-muted">
              {t("Debe ser una clave API, no la contraseña de tu cuenta.")}{" "}
              {t("Si es de OpenAI, se crea en")}{" "}
              <a
                href="https://platform.openai.com/api-keys"
                target="_blank"
                rel="noreferrer"
                className="text-accent underline decoration-accent/30 underline-offset-2"
              >
                platform.openai.com/api-keys
              </a>
              .
            </span>
          </label>
        ) : null}
        {quickError ? (
          <p className="mt-2 rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
            {quickError}
          </p>
        ) : null}
        {quickMessage ? (
          <p className="mt-2 rounded-lg border border-up/30 bg-up/5 px-3 py-2 text-[11.5px] leading-relaxed text-up">
            {quickMessage}
          </p>
        ) : null}
      </div>

      <div className="mt-4 rounded-xl border border-line/70 bg-surface-2/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Proveedores disponibles")}
          </p>
          {initial.configured ? (
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-up">
              {t("Activo")}:{" "}
              {activeProvider?.label ?? t("Configuración personalizada")} ·{" "}
              {initial.model}
            </p>
          ) : null}
        </div>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
          {PROVIDERS.filter((item) => item.id !== "custom").map((item) => {
            const active = activeProvider?.id === item.id;
            const local =
              item.baseUrl.startsWith("http://127.0.0.1") ||
              item.baseUrl.startsWith("http://localhost");
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    chooseProvider(item.id);
                    setManualOpen(true);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                    active
                      ? "border-up/40 bg-up/5 text-up"
                      : "border-line/60 bg-surface text-ink/80 hover:border-accent/40 hover:text-accent"
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span
                    className={`shrink-0 font-mono text-[8px] uppercase tracking-[0.1em] ${
                      active ? "text-up" : "text-muted/60"
                    }`}
                  >
                    {active ? t("Activo") : local ? t("Local") : t("Disponible")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
          {t(
            "Pega la clave de cualquiera y pulsa Conectar. El proveedor activo se marca en verde.",
          )}
        </p>
      </div>

      <details
        id="ai-manual"
        className="mt-4"
        open={manualOpen}
        onToggle={(event) => setManualOpen(event.currentTarget.open)}
      >
        <summary className="cursor-pointer list-none font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition hover:text-accent">
          {t("Configuración manual")}
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Proveedor conocido")}
          </span>
          <select
            className="field"
            value={provider}
            onChange={(event) => chooseProvider(event.target.value)}
          >
            {PROVIDERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Protocolo")}
          </span>
          <select
            className="field"
            value={protocol}
            onChange={(event) => chooseProtocol(event.target.value)}
          >
            <option value="openai">{t("Compatible con OpenAI")}</option>
            <option value="anthropic">{t("Anthropic (Claude)")}</option>
            <option value="gemini">{t("Google Gemini")}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Nombre (opcional)")}
          </span>
          <input
            className="field"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value);
              resetFeedback();
            }}
            autoComplete="off"
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("URL base")}
          </span>
          <input
            className="field"
            value={baseUrl}
            onChange={(event) => {
              setBaseUrl(event.target.value);
              setModels([]);
              setModelsError(null);
              resetFeedback();
            }}
            placeholder="https://api.openai.com/v1"
            autoComplete="off"
            spellCheck={false}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            <span>{t("Modelo")}</span>
            <button
              type="button"
              onClick={() => void loadModels()}
              disabled={modelsLoading}
              className="normal-case tracking-normal text-[10px] text-accent transition hover:underline disabled:opacity-50"
            >
              {modelsLoading ? t("Cargando modelos…") : t("Ver modelos")}
            </button>
          </span>
          {models.length > 0 ? (
            <select
              className="field"
              value={models.includes(model) ? model : ""}
              onChange={(event) => {
                if (event.target.value) {
                  setModel(event.target.value);
                  resetFeedback();
                }
              }}
            >
              <option value="">{t("Elegir de la lista")}</option>
              {models.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          ) : null}
          <input
            className="field"
            value={model}
            onChange={(event) => {
              setModel(event.target.value);
              resetFeedback();
            }}
            placeholder="gpt-4o-mini"
            autoComplete="off"
          />
          {modelsError ? (
            <span className="text-[10px] leading-relaxed text-down">
              {modelsError}
            </span>
          ) : null}
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Clave de API")}
            {keyAlreadyStored ? (
              <span className="normal-case tracking-normal text-up/80">
                {t("Ya hay una clave guardada")}
              </span>
            ) : null}
          </span>
          <input
            type="password"
            className="field"
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value);
              resetFeedback();
            }}
            placeholder={t(
              "Pega aquí tu clave; déjalo vacío para proveedores locales",
            )}
            autoComplete="new-password"
          />
        </label>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        {t(
          "La clave se guarda cifrada y solo se usa para las llamadas de tu cuenta.",
        )}
      </p>

      {selected?.keyUrl ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {t("Puedes crear una clave en")}{" "}
          <a
            href={selected.keyUrl}
            target="_blank"
            rel="noreferrer"
            className="text-accent underline decoration-accent/30 underline-offset-2"
          >
            {selected.label}
          </a>
          .
        </p>
      ) : null}

      {provider === "copilot" ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {t(
            "Este preset necesita el proxy local de Copilot arrancado en el puerto 4141.",
          )}
        </p>
      ) : null}

      {error ? (
        <div className="mt-3 rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
          <p>{error}</p>
          {detail ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-[10px] uppercase tracking-[0.12em] opacity-70">
                {t("Detalle del proveedor")}
              </summary>
              <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed opacity-80">
                {detail}
              </pre>
            </details>
          ) : null}
        </div>
      ) : null}
      {message ? (
        <p className="mt-3 rounded-lg border border-up/30 bg-up/5 px-3 py-2 text-[11.5px] leading-relaxed text-up">
          {message}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {editingId ? (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setLabel("");
              setApiKey("");
            }}
            disabled={disabled}
            className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink disabled:opacity-50"
          >
            {t("Cancelar edición")}
          </button>
        ) : null}
        <button
          type="button"
          onClick={save}
          disabled={disabled}
          className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
        >
          {busy ? t("Guardando…") : t("Guardar configuración")}
        </button>
        <button
          type="button"
          onClick={test}
          disabled={disabled}
          className="rounded-full border border-accent/40 bg-accent/5 px-4 py-1.5 text-[12px] font-medium text-accent transition hover:bg-accent/10 disabled:opacity-50"
        >
          {testing ? t("Probando conexión…") : t("Probar conexión")}
        </button>
        </div>
      </details>
    </section>
  );
}
