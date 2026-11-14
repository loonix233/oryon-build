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
  const [protocol, setProtocol] = useState<AiProtocol>(initialProtocol);
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState("");
  const [quickKey, setQuickKey] = useState("");
  const [quickProvider, setQuickProvider] = useState("");
  const [needsProvider, setNeedsProvider] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickMessage, setQuickMessage] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  const selected = PROVIDERS.find((item) => item.id === provider);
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

  const disconnect = async () => {
    if (!window.confirm(t("¿Quitar la API conectada?"))) {
      return;
    }

    setDisconnecting(true);
    setQuickError(null);
    setQuickMessage(null);

    try {
      const response = await fetch("/api/ai/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clear: true }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setQuickError(data.error ?? t("No se pudo quitar la API."));
        return;
      }

      setQuickKey("");
      setQuickProvider("");
      setNeedsProvider(false);
      setApiKey("");
      setBaseUrl("");
      setModel("");
      setProtocol("openai");
      setProvider("custom");
      setManualOpen(false);
      setQuickMessage(t("API quitada. Ya puedes conectar otra."));
      router.refresh();
    } catch {
      setQuickError(t("No se pudo quitar la API."));
    } finally {
      setDisconnecting(false);
    }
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

  const save = async () => {
    setBusy(true);
    resetFeedback();

    try {
      const response = await fetch("/api/ai/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, model, apiKey, protocol }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        settings?: AiSettingsView;
      };

      if (!response.ok || !data.ok) {
        setError(data.error ?? t("No se pudo guardar la configuración."));
        return;
      }

      setApiKey("");

      if (data.settings && !data.settings.configured) {
        setError(
          t(
            "Falta la clave de API. Los proveedores externos necesitan una clave; los locales no.",
          ),
        );
        router.refresh();
        return;
      }

      setMessage(t("Configuración guardada."));
      router.refresh();
    } catch {
      setError(t("No se pudo guardar la configuración."));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!window.confirm(t("¿Borrar la configuración de IA de este usuario?"))) {
      return;
    }

    setBusy(true);
    resetFeedback();

    try {
      const response = await fetch("/api/ai/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clear: true }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setError(data.error ?? t("No se pudo borrar la configuración."));
        return;
      }

      setBaseUrl("");
      setModel("");
      setApiKey("");
      setProtocol("openai");
      setProvider("custom");
      setMessage(t("Configuración borrada."));
      router.refresh();
    } catch {
      setError(t("No se pudo borrar la configuración."));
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
              "Conecta tu IA con solo pegar la clave. Si usas un proveedor conocido, Oryon rellena la URL y el modelo; para servidores propios hay configuración manual.",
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

      {hasUserConfig ? (
        <p className="mt-3 rounded-lg border border-line/70 bg-surface-2/50 px-3 py-2 text-[11px] leading-relaxed text-muted">
          {t("Tienes una configuración personal guardada.")}
        </p>
      ) : null}

      <div className="mt-4 rounded-xl border border-accent/25 bg-accent/[0.04] p-4">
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
              disabled={connecting || disconnecting}
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {connecting ? t("Conectando…") : t("Conectar")}
            </button>
            {hasUserConfig ? (
              <button
                type="button"
                onClick={disconnect}
                disabled={connecting || disconnecting}
                className="shrink-0 rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
              >
                {disconnecting ? t("Quitando…") : t("Quitar API")}
              </button>
            ) : null}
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
            {t("URL base")}
          </span>
          <input
            className="field"
            value={baseUrl}
            onChange={(event) => {
              setBaseUrl(event.target.value);
              resetFeedback();
            }}
            placeholder="https://api.openai.com/v1"
            autoComplete="off"
            spellCheck={false}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Modelo")}
          </span>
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
        </label>

        <label className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("Clave de API")}
            {initial.userHasKey ? (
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
        {hasUserConfig ? (
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            className="rounded-full px-3 py-1.5 text-[11px] text-muted transition hover:text-down disabled:opacity-50"
          >
            {t("Borrar configuración")}
          </button>
        ) : null}
        </div>
      </details>
    </section>
  );
}
