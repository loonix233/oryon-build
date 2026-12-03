import type { Locale } from "@/lib/i18n/config";
import { AI_SETTINGS_MESSAGES } from "@/lib/i18n/messages/ai-settings";
import { ALERT_MESSAGES } from "@/lib/i18n/messages/alerts";
import { AUTH_PASSWORD_MESSAGES } from "@/lib/i18n/messages/auth-password";
import { CONTACT_MESSAGES } from "@/lib/i18n/messages/contact";
import { COOKIE_MESSAGES } from "@/lib/i18n/messages/cookies";
import { DASHBOARD_MESSAGES } from "@/lib/i18n/messages/dashboard";
import { DEPLOYMENT_SIZING_MESSAGES } from "@/lib/i18n/messages/deployment-sizing";
import { DESKTOP_UPDATE_MESSAGES } from "@/lib/i18n/messages/desktop-updates";
import { PLAN_GATE_MESSAGES } from "@/lib/i18n/messages/plans";
import { STRATEGY_MT5_MESSAGES } from "@/lib/i18n/messages/strategy-mt5";
import { TELEGRAM_EXEC_MESSAGES } from "@/lib/i18n/messages/telegram-exec";
import de from "@/lib/i18n/messages/de";
import en from "@/lib/i18n/messages/en";
import { EDITORIAL_MESSAGES } from "@/lib/i18n/messages/editorial";
import { ERROR_MESSAGES } from "@/lib/i18n/messages/errors";
import { BLOG_MESSAGES } from "@/lib/i18n/messages/blog";
import { EXECUTION_LIBRARY_MESSAGES } from "@/lib/i18n/messages/execution-library";
import { EXTRA_MESSAGES } from "@/lib/i18n/messages/extras";
import { MAIL_OUTGOING_MESSAGES } from "@/lib/i18n/messages/mail-outgoing";
import { STRATEGY_MODEL_MESSAGES } from "@/lib/i18n/messages/strategy-models";
import fr from "@/lib/i18n/messages/fr";
import { GLOSSARY } from "@/lib/i18n/messages/glossary";
import { INDICATOR_MESSAGES } from "@/lib/i18n/messages/indicators";
import { INTERFACE_MESSAGES } from "@/lib/i18n/messages/interface";
import it from "@/lib/i18n/messages/it";
import { PAGE_MESSAGES } from "@/lib/i18n/messages/pages";
import { PRIORITY_MESSAGES } from "@/lib/i18n/messages/priority";
import { PRODUCT_MESSAGES } from "@/lib/i18n/messages/product";
import { PUBLIC_PAGES_MESSAGES } from "@/lib/i18n/messages/public-pages";
import pt from "@/lib/i18n/messages/pt";
import { RISK_PROFILE_MESSAGES } from "@/lib/i18n/messages/risk-profile";
import { TWO_FACTOR_MESSAGES } from "@/lib/i18n/messages/two-factor";

export type Dictionary = Record<string, string>;

// El orden importa: el glosario se aplica al final para que la terminología de
// trading sea la misma en todas las pantallas.
export const DICTIONARIES: Record<Exclude<Locale, "es">, Dictionary> = {
  en: {
    ...en,
    ...PAGE_MESSAGES.en,
    ...CONTACT_MESSAGES.en,
    ...EXTRA_MESSAGES.en,
    ...MAIL_OUTGOING_MESSAGES.en,
    ...STRATEGY_MODEL_MESSAGES.en,
    ...INDICATOR_MESSAGES.en,
    ...AI_SETTINGS_MESSAGES.en,
    ...ALERT_MESSAGES.en,
    ...DASHBOARD_MESSAGES.en,
    ...DEPLOYMENT_SIZING_MESSAGES.en,
    ...COOKIE_MESSAGES.en,
    ...PRIORITY_MESSAGES.en,
    ...PRODUCT_MESSAGES.en,
    ...EDITORIAL_MESSAGES.en,
    ...EXECUTION_LIBRARY_MESSAGES.en,
    ...PUBLIC_PAGES_MESSAGES.en,
    ...RISK_PROFILE_MESSAGES.en,
    ...AUTH_PASSWORD_MESSAGES.en,
    ...INTERFACE_MESSAGES.en,
    ...TWO_FACTOR_MESSAGES.en,
    ...DESKTOP_UPDATE_MESSAGES.en,
    ...PLAN_GATE_MESSAGES.en,
    ...TELEGRAM_EXEC_MESSAGES.en,
    ...STRATEGY_MT5_MESSAGES.en,
    ...ERROR_MESSAGES.en,
    ...BLOG_MESSAGES.en,
    ...GLOSSARY.en,
  },
  pt: {
    ...pt,
    ...PAGE_MESSAGES.pt,
    ...CONTACT_MESSAGES.pt,
    ...EXTRA_MESSAGES.pt,
    ...MAIL_OUTGOING_MESSAGES.pt,
    ...STRATEGY_MODEL_MESSAGES.pt,
    ...INDICATOR_MESSAGES.pt,
    ...AI_SETTINGS_MESSAGES.pt,
    ...ALERT_MESSAGES.pt,
    ...DASHBOARD_MESSAGES.pt,
    ...DEPLOYMENT_SIZING_MESSAGES.pt,
    ...COOKIE_MESSAGES.pt,
    ...PRIORITY_MESSAGES.pt,
    ...PRODUCT_MESSAGES.pt,
    ...EDITORIAL_MESSAGES.pt,
    ...EXECUTION_LIBRARY_MESSAGES.pt,
    ...PUBLIC_PAGES_MESSAGES.pt,
    ...RISK_PROFILE_MESSAGES.pt,
    ...AUTH_PASSWORD_MESSAGES.pt,
    ...INTERFACE_MESSAGES.pt,
    ...TWO_FACTOR_MESSAGES.pt,
    ...DESKTOP_UPDATE_MESSAGES.pt,
    ...PLAN_GATE_MESSAGES.pt,
    ...TELEGRAM_EXEC_MESSAGES.pt,
    ...STRATEGY_MT5_MESSAGES.pt,
    ...ERROR_MESSAGES.pt,
    ...BLOG_MESSAGES.pt,
    ...GLOSSARY.pt,
  },
  fr: {
    ...fr,
    ...PAGE_MESSAGES.fr,
    ...CONTACT_MESSAGES.fr,
    ...EXTRA_MESSAGES.fr,
    ...MAIL_OUTGOING_MESSAGES.fr,
    ...STRATEGY_MODEL_MESSAGES.fr,
    ...INDICATOR_MESSAGES.fr,
    ...AI_SETTINGS_MESSAGES.fr,
    ...ALERT_MESSAGES.fr,
    ...DASHBOARD_MESSAGES.fr,
    ...DEPLOYMENT_SIZING_MESSAGES.fr,
    ...COOKIE_MESSAGES.fr,
    ...PRIORITY_MESSAGES.fr,
    ...PRODUCT_MESSAGES.fr,
    ...EDITORIAL_MESSAGES.fr,
    ...EXECUTION_LIBRARY_MESSAGES.fr,
    ...PUBLIC_PAGES_MESSAGES.fr,
    ...RISK_PROFILE_MESSAGES.fr,
    ...AUTH_PASSWORD_MESSAGES.fr,
    ...INTERFACE_MESSAGES.fr,
    ...TWO_FACTOR_MESSAGES.fr,
    ...DESKTOP_UPDATE_MESSAGES.fr,
    ...PLAN_GATE_MESSAGES.fr,
    ...TELEGRAM_EXEC_MESSAGES.fr,
    ...STRATEGY_MT5_MESSAGES.fr,
    ...ERROR_MESSAGES.fr,
    ...BLOG_MESSAGES.fr,
    ...GLOSSARY.fr,
  },
  de: {
    ...de,
    ...PAGE_MESSAGES.de,
    ...CONTACT_MESSAGES.de,
    ...EXTRA_MESSAGES.de,
    ...MAIL_OUTGOING_MESSAGES.de,
    ...STRATEGY_MODEL_MESSAGES.de,
    ...INDICATOR_MESSAGES.de,
    ...AI_SETTINGS_MESSAGES.de,
    ...ALERT_MESSAGES.de,
    ...DASHBOARD_MESSAGES.de,
    ...DEPLOYMENT_SIZING_MESSAGES.de,
    ...COOKIE_MESSAGES.de,
    ...PRIORITY_MESSAGES.de,
    ...PRODUCT_MESSAGES.de,
    ...EDITORIAL_MESSAGES.de,
    ...EXECUTION_LIBRARY_MESSAGES.de,
    ...PUBLIC_PAGES_MESSAGES.de,
    ...RISK_PROFILE_MESSAGES.de,
    ...AUTH_PASSWORD_MESSAGES.de,
    ...INTERFACE_MESSAGES.de,
    ...TWO_FACTOR_MESSAGES.de,
    ...DESKTOP_UPDATE_MESSAGES.de,
    ...PLAN_GATE_MESSAGES.de,
    ...TELEGRAM_EXEC_MESSAGES.de,
    ...STRATEGY_MT5_MESSAGES.de,
    ...ERROR_MESSAGES.de,
    ...BLOG_MESSAGES.de,
    ...GLOSSARY.de,
  },
  it: {
    ...it,
    ...PAGE_MESSAGES.it,
    ...CONTACT_MESSAGES.it,
    ...EXTRA_MESSAGES.it,
    ...MAIL_OUTGOING_MESSAGES.it,
    ...STRATEGY_MODEL_MESSAGES.it,
    ...INDICATOR_MESSAGES.it,
    ...AI_SETTINGS_MESSAGES.it,
    ...ALERT_MESSAGES.it,
    ...DASHBOARD_MESSAGES.it,
    ...DEPLOYMENT_SIZING_MESSAGES.it,
    ...COOKIE_MESSAGES.it,
    ...PRIORITY_MESSAGES.it,
    ...PRODUCT_MESSAGES.it,
    ...EDITORIAL_MESSAGES.it,
    ...EXECUTION_LIBRARY_MESSAGES.it,
    ...PUBLIC_PAGES_MESSAGES.it,
    ...RISK_PROFILE_MESSAGES.it,
    ...AUTH_PASSWORD_MESSAGES.it,
    ...INTERFACE_MESSAGES.it,
    ...TWO_FACTOR_MESSAGES.it,
    ...DESKTOP_UPDATE_MESSAGES.it,
    ...PLAN_GATE_MESSAGES.it,
    ...TELEGRAM_EXEC_MESSAGES.it,
    ...STRATEGY_MT5_MESSAGES.it,
    ...ERROR_MESSAGES.it,
    ...BLOG_MESSAGES.it,
    ...GLOSSARY.it,
  },
};

export function dictionaryFor(locale: Locale): Dictionary {
  return locale === "es" ? {} : DICTIONARIES[locale];
}
