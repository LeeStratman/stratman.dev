import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'
import { sentryTanstackStart } from '@sentry/tanstackstart-react/vite'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // Hexclave (formerly Stack Auth) ships its client UI as un-prebundled source, and it pulls in a
  // pile of CJS/UMD deps (yup -> tiny-case, react-easy-crop -> normalize-wheel,
  // @stripe/react-stripe-js, ...). Served raw, each one throws "does not provide
  // an export named ..." in the browser. Rather than whitelist every transitive
  // leaf, prebundle the Hexclave package itself so esbuild walks its whole graph
  // and applies CJS->ESM interop everywhere in one pass.
  optimizeDeps: {
    include: ['@hexclave/tanstack-start'],
  },
  plugins: [
    devtools(),
    tailwindcss(),
    // Server-build plugins are left out under Vitest: Start's compiler rewrites
    // createServerFn calls into RPC stubs that need the server runtime (unit
    // tests fake createServerFn instead), and Nitro's plugin stops vi.mock from
    // applying to modules.
    ...(process.env.VITEST
      ? []
      : [
          nitro(),
          tanstackStart(),
          // Bundles instrument.server.mjs into the server build and loads it when
          // the server starts, so every Nitro preset (Vercel's included) runs it.
          // Everything else the plugin does by default is off: it would add to what
          // Sentry collects, or send data to Sentry from the build. In particular,
          // buildTimeInstrumentation would bring back the library hooks (and Neon's
          // SQL text) that instrument.server.mjs turns off.
          sentryTanstackStart({
            buildTimeInstrumentation: false,
            autoInstrumentMiddleware: false,
            release: { name: '', inject: false },
            sourcemaps: { disable: true },
            telemetry: false,
          }),
        ]),
    viteReact(),
  ],
})

export default config
