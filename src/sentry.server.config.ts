import * as Sentry from "@sentry/nextjs";

const dsn = (process.env.SENTRY_DSN ?? process.env.GLITCHTIP_DSN ?? "").trim();
const tracesSampleRate = Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0");

Sentry.init({
  dsn,
  enabled: dsn.length > 0,
  environment:
    process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? "development",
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
