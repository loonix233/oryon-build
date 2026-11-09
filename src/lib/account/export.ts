import type { Prisma } from "@prisma/client";

/**
 * Exportación completa de la cuenta.
 *
 * Incluye todo lo que el usuario ha creado: estrategias y versiones, backtests,
 * despliegues, órdenes, eventos, snapshots, propuestas IA, copy, espejo,
 * runner, Telegram y señales. Nunca incluye credenciales ni secretos:
 * contraseña, hash de sesión, token del runner, código de emparejamiento,
 * clave de IA, API hash/token de Telegram ni tokens de enlaces compartidos.
 */
export const ACCOUNT_EXPORT_FORMAT = "oryon.account";
export const ACCOUNT_EXPORT_VERSION = 1;

export const accountExportSelect = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
  emailVerifiedAt: true,
  aiBaseUrl: true,
  aiModel: true,
  aiApiKey: true,
  strategies: {
    orderBy: { createdAt: "asc" },
    include: {
      versions: {
        orderBy: { version: "asc" },
        include: {
          runs: { orderBy: { startedAt: "asc" } },
          testerJobs: {
            orderBy: { requestedAt: "asc" },
            include: { run: true },
          },
          share: {
            select: { id: true, versionId: true, createdAt: true },
          },
        },
      },
    },
  },
  deployments: {
    orderBy: { createdAt: "asc" },
    include: {
      orders: { orderBy: { openedAt: "asc" } },
      events: { orderBy: { createdAt: "asc" } },
      snapshots: { orderBy: { createdAt: "asc" } },
    },
  },
  aiProposals: { orderBy: { createdAt: "asc" } },
  copyFollows: {
    orderBy: { createdAt: "asc" },
    include: { signal: true },
  },
  mirrorLink: {
    include: { orders: { orderBy: { openedAt: "asc" } } },
  },
  remoteBot: true,
  runnerInfo: true,
  runnerStrategies: { orderBy: { updatedAt: "asc" } },
  telegram: true,
  telegramSenders: { orderBy: { createdAt: "asc" } },
  telegramChannels: { orderBy: { createdAt: "asc" } },
  telegramChats: { orderBy: { createdAt: "asc" } },
  signals: { orderBy: { createdAt: "asc" } },
  strategyMonitors: {
    orderBy: { createdAt: "asc" },
    include: { runs: { orderBy: { startedAt: "asc" } } },
  },
  journalEntries: { orderBy: { createdAt: "asc" } },
  copyRiskSetting: true,
  subscription: {
    select: {
      plan: true,
      status: true,
      currentPeriodEnd: true,
      termsAcceptedAt: true,
      termsVersion: true,
      withdrawalWaiverAt: true,
      cancelAtPeriodEnd: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  integrations: {
    select: {
      id: true,
      kind: true,
      label: true,
      enabled: true,
      status: true,
      lastError: true,
      lastCheckedAt: true,
      lastEventAt: true,
      eventCount: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.UserSelect;

export type AccountExportSource = Prisma.UserGetPayload<{
  select: typeof accountExportSelect;
}>;

export function buildAccountExport(
  data: AccountExportSource,
  now: Date = new Date(),
) {
  const {
    aiApiKey,
    telegram,
    strategies,
    deployments,
    aiProposals,
    copyFollows,
    mirrorLink,
    remoteBot,
    runnerInfo,
    runnerStrategies,
    telegramSenders,
    telegramChannels,
    telegramChats,
    signals,
    strategyMonitors,
    journalEntries,
    copyRiskSetting,
    integrations,
    ...user
  } = data;

  const telegramSafe = telegram
    ? (({ apiHash, ...rest }) => ({
        ...rest,
        apiHashConfigured: Boolean(apiHash),
      }))(telegram)
    : null;

  return {
    format: ACCOUNT_EXPORT_FORMAT,
    formatVersion: ACCOUNT_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    user: {
      ...user,
      aiApiKeyConfigured: Boolean(aiApiKey),
    },
    strategies,
    deployments,
    aiProposals,
    copyFollows,
    mirrorLink,
    remoteBot,
    runnerInfo,
    runnerStrategies,
    telegram: telegramSafe,
    telegramSenders,
    telegramChannels,
    telegramChats,
    signals,
    strategyMonitors,
    tradeJournalEntries: journalEntries,
    copyRiskSetting,
    integrations,
    redactedFields: [
      "passwordHash",
      "aiApiKey",
      "telegram.apiHash",
      "sessions",
      "emailTokens",
      "runnerTokenHash",
      "pairingCodeHash",
      "strategyShare.tokenHash",
      "integration.secretEncrypted",
      "integration.tokenHash",
      "integration.config",
    ],
  };
}
