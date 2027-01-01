import * as Sentry from '@sentry/tanstackstart-react'

// Read when the server starts, not built in: `import.meta.env` would put the DSN
// from .env.local into local builds, and `pnpm start` would then report to Sentry.
const sentryDsn = process.env.VITE_SENTRY_DSN

if (!sentryDsn) {
  console.warn('VITE_SENTRY_DSN is not defined. Sentry is not running.')
} else {
  Sentry.init({
    dsn: sentryDsn,
    // Sentry 11 collects every category unless told otherwise, so each one is
    // set here: incoming request details for debugging, but no responses,
    // database data, or local variables. Outgoing requests record their URL only.
    dataCollection: {
      userInfo: true,
      cookies: true,
      urlQueryParams: true,
      httpHeaders: { request: true, response: false },
      httpBodies: ['incomingRequest'],
      databaseQueryData: false,
      stackFrameVariables: false,
      frameContextLines: 7,
      queues: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
    },
    // Keep what Sentry 10 sent: whole transactions, messages without a stack
    // trace, and Hexclave's OpenTelemetry spans.
    traceLifecycle: 'static',
    attachStacktrace: false,
    enableOpenTelemetrySetup: true,
    // Don't hook into libraries as they load. Sentry 11 would otherwise send
    // Neon's SQL text, user, and database name, which dataCollection can't stop.
    enableRuntimeChannelInjection: false,
    tracesSampleRate: 1.0,
    replaysSessionSampleRate: 1.0,
    replaysOnErrorSampleRate: 1.0,
  })
}
