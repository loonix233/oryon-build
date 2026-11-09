/** Tipos compartidos del sistema de avisos salientes. */

export type NotificationEventType =
  | "bot_stopped"
  | "bot_failed"
  | "daily_loss"
  | "runner_down"
  | "signal_executed"
  | "order_rejected"
  | "monitor_alert";

export type NotificationChannel = "email" | "telegram" | "webhook" | "push";

export type NotificationSeverity = "info" | "warning" | "critical";

export interface NotificationEvent {
  type: NotificationEventType;
  title: string;
  body: string;
  severity: NotificationSeverity;
  /** Ruta de Oryon que tiene sentido abrir desde el aviso. */
  url?: string;
  data?: Record<string, unknown>;
}

export interface NotificationChannelResult {
  channel: NotificationChannel;
  ok: boolean;
  /** El canal está bien, pero no había destino (p. ej. sin suscripciones push). */
  skipped?: boolean;
  error?: string;
}

export interface NotificationDispatchResult {
  event: NotificationEventType;
  enabled: boolean;
  results: NotificationChannelResult[];
}

export interface NotificationSettingsInput {
  emailEnabled?: boolean;
  emailTo?: string;
  telegramEnabled?: boolean;
  telegramChatId?: string;
  webhookEnabled?: boolean;
  webhookUrl?: string;
  webhookSecret?: string;
  pushEnabled?: boolean;
  botStopped?: boolean;
  botFailed?: boolean;
  dailyLoss?: boolean;
  runnerDown?: boolean;
  signalExecuted?: boolean;
  orderRejected?: boolean;
  monitorAlert?: boolean;
}

export interface PublicNotificationSettings {
  emailEnabled: boolean;
  emailTo: string;
  telegramEnabled: boolean;
  telegramChatId: string;
  webhookEnabled: boolean;
  webhookUrl: string;
  hasWebhookSecret: boolean;
  pushEnabled: boolean;
  botStopped: boolean;
  botFailed: boolean;
  dailyLoss: boolean;
  runnerDown: boolean;
  signalExecuted: boolean;
  orderRejected: boolean;
  monitorAlert: boolean;
}

export interface NotificationChannelMeta {
  configured: boolean;
  detail: string;
}

export interface NotificationSettingsView {
  settings: PublicNotificationSettings;
  channels: Record<NotificationChannel, NotificationChannelMeta>;
  pushPublicKey: string | null;
  pushSubscriptions: number;
}
