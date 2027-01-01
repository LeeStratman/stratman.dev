import {
  ClientOnly,
  HeadContent,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { HexclaveProvider, HexclaveTheme } from '@hexclave/tanstack-start'
import { Analytics } from '@vercel/analytics/react'

import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'

import { BlackHoleProvider } from '@/components/black-hole-context'
import { FocusModeProvider } from '@/components/focus-mode-context'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { TopicColorProvider } from '@/components/topic-color-context'
import { SkyBackdrop } from '@/components/sky-backdrop'
import { DiscoveryProvider } from '@/components/discovery-context'
import { Toaster } from '@/components/ui/sonner'
import { ServiceWorkerRegister } from '@/components/service-worker-register'
import { hexclaveClientApp } from '@/lib/hexclave-client'
import type { SiteHostKind } from '@/lib/site-hosts'

import appCss from '../styles.css?url'

import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
  hostKind: SiteHostKind
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Lee Stratman | Software Developer' },
      {
        name: 'description',
        content:
          'Software developer specializing in building web applications and APIs. View my projects, tutorials, and blog posts.',
      },
      { name: 'application-name', content: 'stratman.dev' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'black-translucent',
      },
      { name: 'apple-mobile-web-app-title', content: 'stratman.dev' },
      { name: 'theme-color', content: '#010208' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      // The site is always the night sky, so it always shows the night icon.
      { rel: 'icon', href: '/icon-night.svg', type: 'image/svg+xml' },
      { rel: 'icon', href: '/icon-dark-32x32.png', sizes: '32x32', type: 'image/png' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // Always dark: the class keeps shadcn's dark: variants on, and the colors live in :root.
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="font-sans antialiased">
        <HexclaveProvider app={hexclaveClientApp}>
          <HexclaveTheme>
            <TopicColorProvider>
              <FocusModeProvider>
                <BlackHoleProvider>
                  <DiscoveryProvider>
                    <ClientOnly fallback={null}>
                      <SkyBackdrop />
                    </ClientOnly>
                    <a
                      href="#main-content"
                      className="sr-only z-[100] rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
                    >
                      Skip to content
                    </a>
                    <div className="relative z-10">
                      <Header />
                      {/* The only part that slides during page transitions; the header and sky stay still. */}
                      <div id="main-content" tabIndex={-1} className="page-transition-region outline-none">
                        {children}
                        <Footer />
                      </div>
                    </div>
                    {/* Discovery toasts have no actions, so they never block taps on content beneath. */}
                    <Toaster position="bottom-left" toastOptions={{ style: { pointerEvents: 'none' } }} />
                  </DiscoveryProvider>
                </BlackHoleProvider>
              </FocusModeProvider>
              <ServiceWorkerRegister />
            </TopicColorProvider>
          </HexclaveTheme>
        </HexclaveProvider>
        <Analytics />
        <TanStackDevtools
          config={{ position: 'bottom-right' }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
