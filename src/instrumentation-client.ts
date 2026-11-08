import * as Sentry from "@sentry/nextjs";
import { installStructuredConsole } from "@/lib/observability/logger";

installStructuredConsole();

const dsn = (process.env.NEXT_PUBLIC_SENTRY_DSN ?? "").trim();
const tracesSampleRate = Number(
  process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? "0",
);

Sentry.init({
  dsn,
  enabled: dsn.length > 0,
  environment:
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ??
    process.env.NODE_ENV ??
    "development",
  tracesSampleRate: Number.isFinite(tracesSampleRate) ? tracesSampleRate : 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    stackFrameVariables: false,
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
