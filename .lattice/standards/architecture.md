---
mode: override
---

> These are the architecture principles for stratman.dev, following a custom layered architecture shaped by TanStack Start (routes -> components -> server functions -> server-only -> data). This document is the sole reference for the `architecture` atom -- there are no embedded defaults.

**Table of contents:**

1. [Layer Definitions](#1-layer-definitions)
2. [Dependency Rules](#2-dependency-rules)
3. [Boundary Rules](#3-boundary-rules)
4. [Per-Layer Rules](#4-per-layer-rules)
5. [Key Flows](#5-key-flows)
6. [Validation Checklist](#6-validation-checklist)
7. [Anti-Patterns](#7-anti-patterns)
8. [Ambiguity Signals](#8-ambiguity-signals)

---

## 1. Layer Definitions

| Layer | Responsibility | Typical Directory |
|-------|---------------|-------------------|
| Routes | URL -> page: loaders, `beforeLoad` guards, `head()` meta, calling server functions, composing components. Stay thin. | `src/routes/` |
| Components | Presentation and client interactivity, visualizations, hooks. Receive data and callbacks via props. | `src/components/` (`ui/` = shadcn), `src/hooks/` |
| Server functions | The RPC boundary: validate input, re-check auth, call server-only code, return plain serializable objects. | `src/lib/*.functions.ts` |
| Server-only | Business rules, data access (Drizzle queries) and server SDKs (`hexclaveServerApp`). | `src/lib/*.server.ts`, `src/lib/entitlements.ts` |
| Data | Drizzle client and schema only. | `src/db/` |
| Shared | Isomorphic data and helpers (site content, topic colors, catalogs, `cn`). | `src/lib/data.ts`, `utils.ts`, `topic-colors.ts`, `strattyverse.ts`, `star-catalog.ts` |

### Directory Mapping

```
src/
├── routes/            # Routes
├── components/        # Components
│   └── ui/            # Components (generated shadcn primitives)
├── hooks/             # Components (shared React hooks)
├── lib/
│   ├── *.functions.ts # Server functions
│   ├── *.server.ts    # Server-only
│   ├── entitlements.ts# Server-only (imports '@tanstack/react-start/server-only')
│   └── *.ts           # Shared
├── db/                # Data
├── content/blog/      # Shared (markdown content, loaded by lib/data.ts)
└── integrations/      # Framework wiring (Query provider, devtools)
```

---

## 2. Dependency Rules

```
Routes ----------> Components --> Shared
   |                   |
   |                   +--> hooks, ui
   v
Server functions --> Server-only --> Data (db)
                          |
                          +--> Shared
```

- Routes may import Components, Server functions and Shared.
- Components may import other Components, hooks, `ui/` and Shared. They never import Server functions, Server-only or Data.
- Only Server functions may import Server-only modules (`*.server.ts` or modules importing `@tanstack/react-start/server-only`).
- Routes and Components never import `@/db`, `drizzle-orm` or `hexclave.server`.
- Data (`src/db`) imports nothing from the app.
- Shared imports nothing app-specific: no Data, no Server-only, no React UI.
- `routeTree.gen.ts` is never edited by hand.

**Data crossing boundaries**: plain serializable objects (e.g. `SessionUser`, `string[]` of slugs), never SDK or ORM objects.

---

## 3. Boundary Rules

- **Client <-> server** crosses only through `createServerFn`. Each server function takes one serializable `data` value, validated in `.validator()`, and returns plain data.
- **Routes own the server boundary.** Only route files call server functions -- in `loader`/`beforeLoad`, or in event handlers via `useServerFn`. Results and callbacks flow down to Components as props.
- **After a mutation**, the route calls `router.invalidate()` so loaders re-run; there is no client-side cache of server state to patch.
- **Auth is enforced at the data boundary.** Every server function re-checks the user (`hexclaveServerApp.getUser()`) itself. Route guards (`beforeLoad` redirects) are UX only.
- **SSR <-> client-only**: browser-only code (window, canvas, WebGL) is loaded through `clientSection()` / `<ClientOnly>` so it never runs during SSR.
- No DI container: Server-only modules expose functions and module-level singletons (`getDb()`, `hexclaveServerApp`).

---

## 4. Per-Layer Rules

### Routes

**What belongs here:**
- `createFileRoute` definitions, `loader`, `beforeLoad`, `head()`, `notFound`/`redirect` control flow
- Calls to server functions and `router.invalidate()` after mutations
- Composing Components and passing them data and callbacks

**What does not belong here:**
- Business rules or non-trivial data shaping (move to Shared or Server-only)
- Database, Drizzle or `hexclave.server` imports
- Large presentational markup that could be a Component

**Common violations:**
- Fat route files that compute derived data inline
- Treating `beforeLoad` as the security check for data

### Components

**What belongs here:**
- Presentation, local UI state, animations and visualizations
- Hooks, context consumers, shadcn `ui/` primitives

**What does not belong here:**
- Server function calls (`useServerFn`, direct calls) -- receive callbacks from the route instead
- Server-only or Data imports
- Browser APIs touched during render without `clientSection()` / `<ClientOnly>`

**Common violations:**
- A visualization that reads `window` or a canvas context during SSR
- A component fetching its own data instead of receiving it

### Server functions

**What belongs here:**
- `createServerFn` with `.validator()` and `.handler()`
- Re-checking the current user and returning an empty/no-op result when unauthenticated
- Orchestrating calls into Server-only modules; mapping results to plain objects

**What does not belong here:**
- Raw SQL or Drizzle queries (put them in Server-only)
- UI concerns or React imports
- Returning SDK/ORM objects

**Common violations:**
- Missing `.validator()` on a function that takes input
- Relying on the route guard instead of calling `getUser()`

### Server-only

**What belongs here:**
- Drizzle queries, schema bootstrapping, server SDK clients, secrets access
- Domain rules that need the database (e.g. entitlements)
- The `@tanstack/react-start/server-only` import or a `*.server.ts` filename

**What does not belong here:**
- Request input validation (the server function does that)
- React or browser code

**Common violations:**
- A server-only module without the `server-only` marker or `.server.ts` name, which lets it leak into the client bundle

### Data

**What belongs here:**
- `getDb()` / `getSql()` clients and the Drizzle schema in `schema.ts`

**What does not belong here:**
- Queries for specific features (put them in Server-only)
- Imports from any other app layer

**Common violations:**
- Feature logic creeping into `src/db/index.ts`

### Shared

**What belongs here:**
- Static site content (projects, posts via `import.meta.glob`), catalogs, color maps, pure helpers

**What does not belong here:**
- Database, secrets, server SDKs, React components

**Common violations:**
- Importing a Server-only module from Shared, which drags server code toward the client bundle

---

## 5. Key Flows

### Flow 1: Read (e.g. `/play` entitlements)

```
Route loader            -> getMyEntitlements()            (Server function)
  Server function       -> hexclaveServerApp.getUser(); if none return []
                        -> getEntitlements(user.id)       (Server-only)
  Server-only           -> Drizzle select on app_entitlements (Data)
  <- string[] of slugs (plain data)
Route component         -> Route.useLoaderData() -> props to Components
```

### Flow 2: Write (e.g. unlock an app)

```
Component               -> onUnlock(slug) callback prop
Route                   -> useServerFn(unlockService)({ data: slug })
  Server function       -> .validator(slug) -> getUser(); if none return
                        -> reject unknown slugs (Shared: strattyverse services)
                        -> addEntitlement(user.id, slug) (Server-only -> Data)
Route                   -> router.invalidate() -> loaders re-run with fresh data
```

---

## 6. Validation Checklist

STOP after generating each component. Verify ALL of the following before proceeding:

1. **LAYER PLACEMENT**: Is each new module in the directory and filename pattern for its layer (§1)?
2. **DEPENDENCY DIRECTION**: Do all imports follow §2? No Routes/Components/Shared importing `@/db`, `drizzle-orm`, `hexclave.server` or Server-only modules.
3. **SERVER BOUNDARY**: Are server functions called only from route files, with results passed down as props?
4. **AUTH AT THE DATA BOUNDARY**: Does every server function that reads or writes user data call `getUser()` itself?
5. **INPUT VALIDATION**: Does every server function that takes input validate it in `.validator()`?
6. **BOUNDARY DATA**: Do server functions return plain serializable objects only?
7. **SSR SAFETY**: Is all browser-only code loaded via `clientSection()` / `<ClientOnly>`?
8. **SERVER-ONLY MARKING**: Is every module that touches the DB, secrets or server SDKs named `*.server.ts` or importing `@tanstack/react-start/server-only`?

---

## 7. Anti-Patterns

After verifying the checklist above, scan output for these anti-patterns. If found, fix before presenting.

- [ ] **DB/SDK in UI**: a route or component imports `@/db`, `drizzle-orm` or `hexclave.server` -> move the logic into a `*.server.ts` module behind a server function.
- [ ] **Trusting the guard**: a server function skips its own `getUser()` check -> re-check the user inside the handler.
- [ ] **Unvalidated input**: a server function uses `data` without `.validator()` -> add a validator (Zod preferred).
- [ ] **Leaky return**: a server function returns an SDK or ORM object -> map it to a plain serializable shape.
- [ ] **SSR browser code**: window/canvas/WebGL code renders on the server -> load it via `clientSection()` / `<ClientOnly>`.
- [ ] **Fat route**: business logic or data shaping in a route file -> move it to Shared or Server-only.
- [ ] **Component calls the server**: a component uses `useServerFn` or calls a server function -> lift the call into the route and pass a callback prop.
- [ ] **`*.client.*` filename** -> rename it (Start's import protection blocks it from the server bundle).
- [ ] **Hand-edited `routeTree.gen.ts`** -> regenerate routes (`pnpm generate-routes`) / port the code into `src/`.

---

## 8. Ambiguity Signals

These checks often have multiple valid outcomes. When you encounter one, present options rather than silently choosing.

- **Shared vs Server-only**: a new helper or dataset could be isomorphic or server-only. Secrets, DB access or a large payload that should not ship to the browser point to Server-only.
- **Static content vs database**: new content could live in TS/markdown (Shared) or in Neon. Per-user or user-written data points to the database.
- **Route-local vs reusable component**: page-specific markup could stay in the route file or become a Component; reuse or size usually decides.
- **Component interactivity that needs the server**: when a deeply nested component needs a mutation, prop-drilling the callback from the route may become awkward; surface the trade-off rather than calling the server function from the component.

---
*Generated for stratman.dev on 2026-11-13. Style: Custom (TanStack Start layered).*
*Produced by the architecture-refiner skill.*
