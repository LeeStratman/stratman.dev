import '@tanstack/react-start/server-only'

import { HexclaveServerApp } from '@hexclave/tanstack-start'
import { hexclaveClientApp } from '@/lib/hexclave-client'

// Server-side Hexclave app. It inherits the project, token store and auth
// URLs from the client app, adding only the secret key (never sent to the
// browser). It must be the secret key of stratman.dev's own project.
export const hexclaveServerApp = new HexclaveServerApp({
  inheritsFrom: hexclaveClientApp,
  secretServerKey: process.env.HEXCLAVE_SECRET_SERVER_KEY,
})
