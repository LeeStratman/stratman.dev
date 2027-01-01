# stratman.dev

The personal site at stratman.dev: TanStack Start (Vite + TanStack Router/Query),
Neon + Drizzle, Sentry, and Hexclave (formerly Stack Auth).

## Stack / integrations

- **Framework:** TanStack Start (Vite 8, TanStack Router + Query).
- **DB:** Neon Postgres via `@neondatabase/serverless` + Drizzle ORM (`neon-http`).
- **Auth:** Hexclave (formerly Stack Auth) via `@hexclave/tanstack-start`,
  in stratman.dev's **own** Hexclave project. FlickStack and FootyStack are
  separate projects with their own users and sign-in; they appear here only
  as portfolio projects. Apps live in `src/lib/hexclave-client.ts` (isomorphic) and
  `src/lib/hexclave.server.ts` (server-only, `inheritsFrom` the client app).
  Auth pages render on this site at `/handler/*` (`urls.default:
  { type: 'handler-component' }`, `<HexclaveHandler>` in
  `src/routes/handler/$.tsx`); navigate with `redirectToSignIn()`,
  `redirectToSignUp()`, `redirectToAccountSettings()`. Hexclave's hosted
  pages can't be used while the project requires publishable client keys.
- **Errors:** Sentry (`@sentry/tanstackstart-react`, `instrument.server.mjs`).
- **UI:** Tailwind v4, shadcn/ui (`components/ui/*`), `shiki`. The site is
  dark-only (the night sky): `<html class="dark">` is fixed in `__root.tsx` and
  the colors live in `:root` in `src/styles.css`. Light mode was removed on
  2026-11-27.
- **Deploy:** Nitro (Vercel target) + `@vercel/analytics`.

## Commands

```bash
pnpm dev              # vite dev on :3000 (loads .env.local, Sentry instrument)
pnpm build            # credit checks, then vite build -> .output (Nitro)
pnpm start            # run the built server
pnpm generate-routes  # tsr generate (route tree)
npx tsc --noEmit      # typecheck (currently clean)
pnpm db:push          # drizzle-kit push schema to Neon
pnpm db:generate      # generate SQL migrations into ./drizzle
pnpm check:credit     # run the article credit checks alone
pnpm review:originality <slug>  # compare a post's wording with saved source texts
```

## Adding the first game

Visitors see no Play links and no Sign up button until there is a game:
`hasGames` in `src/lib/strattyverse.ts` turns them on when `services` gets its first
entry. `/play` and Sign in work either way. New accounts are also switched off in the
Hexclave project (`allowSignUp` in `hexclave.config.ts`), so turn that on at the same
time or the Sign up button leads to a dead end.

## Publishing an article

The Writing section stays hidden until there is an article: `hasArticles` in
`src/lib/data.ts` turns on its nav links, home page section, search groups, pages
and AI text files. To publish one:

1. Add `src/content/articles/<slug>.md` with its `date`.
2. Add the slug to a track in `src/lib/topics.ts`. The first article in a topic
   also needs the track itself.
3. Add the sources it cites to `src/content/references.yaml`.
4. Add any visualization it uses: the component, its id in `src/lib/vizzes.ts`,
   and its entry in `src/components/article/figure-registry.tsx`.
5. Run `pnpm build`; the credit checks fail on anything missing.

`writing.stratman.dev` must point at the deployment before the first article goes
out, because Writing links on stratman.dev lead there.

Everything here is public as soon as it is pushed, so don't commit an article, even
on a branch, before it's ready to be read.

## Articles: citations and credit

Articles in `src/content/articles/*.md` follow an academic format, and **crediting
sources is a hard requirement**: every quotation, borrowed idea, adapted figure,
and visualization from someone else must be cited.

- **Sources** live once in `src/content/references.yaml` (format in its header).
  Cite with `[@key]`, `[@key, p. 5]`, or `[@a; @b]`; references are numbered in
  order of first citation. Never write reference details from memory; verify them.
- **Notes**: `[^a]` footnotes render as margin notes (lettered a, b, c).
- **Figures**: a ```` ```figure ```` block with `viz:` (ids in `src/lib/vizzes.ts`,
  components in `src/components/article/figure-registry.tsx`) or `image:` + `alt:`,
  a `caption:`, and `credit: original | adapted | reproduced` (`source:` for
  adapted/reproduced, plus `permission:` for reproduced).
- **Frontmatter** adds optional `abstract`, `revised`, and `furtherReading` (keys
  of works that shaped the post without being cited in the text).
- **Topics and tracks**: each topic in `src/lib/topics.ts` has `tracks`, named
  sequences of article slugs in reading order (Software has Complexity, a
  numbered series). An article's place shows as "Software · Complexity · Part 2 of 3",
  and previous/next stay within its track. Being in a topic's track is what gives
  an article its home topic, so **every article must be in exactly one track**.
- **Retired articles**: delete the markdown and add its slug with a replacement
  to `src/lib/retired-articles.ts`; its address then 301s to the replacement.
- **Visualizations** appear only inside articles, as figures. Topic pages list
  tracks only; a topic with no articles yet shows "Articles coming soon".
  A visualization is added along with the first article that uses it.
- **Credit checks** (`src/lib/credit-checks.ts`) run in `pnpm build` via
  `scripts/check-credit.ts` and fail it on: unknown or unused sources, sources
  missing fields, uncited quotations (block quotes; inline quotes of 8+ words
  that aren't questions), quotations over 100 words, figures without credit,
  unknown viz ids, broken `/articles/` links, links still written as `/blog/`,
  articles in no track, and bad tracks (unknown or repeated slugs). In `pnpm dev`
  they print as warnings.
- **Originality review** before publishing: save source texts as
  `sources/<key>.txt` (gitignored; never commit them), run
  `pnpm review:originality <slug>` (report in `tmp/originality/`), then
  `/credit-review <slug>` in Claude Code for borrowed ideas with no citation.
- The parsing lives in `src/lib/articles.ts`; the site's library is built lazily
  in `src/lib/library.ts` so it stays out of the main bundle.

## Environment variables

See `.env.example`.

Browser-exposed vars must use the `VITE_` prefix. The Hexclave values belong to
stratman.dev's own project (not FlickStack's). Don't also set the old
`VITE_STACK_*` / `STACK_*` names: the Hexclave SDK falls back to them when the
`HEXCLAVE_*` ones are missing and could silently connect to another project.

## Architecture

- Routes are file-based, in `src/routes/*`; page metadata comes from route `head()`.
- Server functions (`createServerFn`) live in `src/lib/*.functions.ts` and re-check
  the user themselves, so the data boundary holds regardless of UI guards.
- `/play/*` is gated by a client-side `beforeLoad` guard in `src/routes/play.tsx`
  (`ssr: false`; `redirectToSignIn()` returns the visitor to the page they asked for).
- Canvas components load through `clientSection()` in
  `src/components/dynamic-section.tsx` (`React.lazy` + `<ClientOnly>`).
- Entitlements use the Drizzle schema (`src/db/schema.ts`) through
  `src/lib/entitlements.ts`, which also runs a lazy `CREATE TABLE IF NOT EXISTS`.
- `public/sw.js` is registered by `src/components/service-worker-register.tsx`
  in production only.
- **The client app lives in `hexclave-client.ts`, not `*.client.ts`.** TanStack
  Start's import-protection blocks any `*.client.*` module from the server
  bundle, but the Hexclave provider is rendered on the server during SSR, so
  the client app must live in a non-`.client.` file.
- **Topic colors:** the `/writing/$topic` route, and each article page with its home
  topic's colors, mounts `<TopicColorSetter>` to tint the sky and accents.

## Known gotchas

- Some Shiki language chunks are large; that's expected for `code-block.tsx`
  syntax highlighting and only affects the highlighter's lazy chunks.
- **Hexclave transitive CJS deps + Vite interop:** Hexclave ships its client UI
  as un-prebundled source, and it pulls in many CJS/UMD deps (`yup` ->
  `tiny-case`, `react-easy-crop` -> `normalize-wheel`, `@stripe/react-stripe-js`,
  ...). Served raw, each one throws `does not provide an export named '...'` in
  the browser. Instead of whitelisting every transitive leaf (whack-a-mole),
  `vite.config.ts` prebundles the package itself —
  `optimizeDeps.include: ['@hexclave/tanstack-start']` — so esbuild walks the
  whole graph and applies CJS->ESM interop in one pass. If the optimization
  cache gets stale, restart dev (or clear `node_modules/.vite`).
- **`pg` looks unused but isn't:** nothing imports it, but `drizzle-kit` loads it
  by name as its driver for the `db:*` commands. Keep it.
- **`@hexclave/cli` is not a dependency** (it carries unfixed advisories): run it
  with `pnpm dlx @hexclave/cli` when pulling `hexclave.config.ts`.
- **`dotenv` vs `dotenv-cli`:** both install a `dotenv` command and dotenv 18's
  wins, so scripts call `dotenv-cli` by its full name.
- **Install rules live in `pnpm-workspace.yaml`:** packages may not run install
  scripts unless `allowBuilds` says `true`, and versions must be a day old
  (`minimumReleaseAge`). Use version ranges in `package.json`, never `"latest"`.
  pnpm ignores a `"pnpm"` field in `package.json`.
- **Sentry's collection is limited in `instrument.server.mjs`:** Sentry 11 turns
  every `dataCollection` category on by default, and its library hooks (off via
  `enableRuntimeChannelInjection`) send SQL text regardless. Review both on upgrades.
- **404s:** the router sets `defaultNotFoundComponent` (`src/components/not-found.tsx`)
  in `src/router.tsx`; without it TanStack Router warns and renders a bare
  `<p>Not Found</p>`.

## Routes

`/`, `/about`, `/projects` (+ `$slug`), `/play` (+ `$slug`, guarded), `/handler/$`,
`/offline`. Writing is served at `writing.stratman.dev/`, with topics at `/<topic>`
and articles at `/articles/<slug>`; `src/lib/site-hosts.ts` splits the two hosts.

Old addresses redirect: `/resume` to `/about`, `/blog` to the Writing page (the
home page until there is one), `/blog/<slug>` to `/articles/<slug>`, and
`/explore/<topic>` to the topic.

## Database

The database is shared with another app, so `drizzle.config.ts` has a
`tablesFilter` allowlist. **Add every new table to it**, or `db:push` will offer
to drop the other app's tables.

<!-- intent-skills:start -->
## Skill Loading

Before editing files for a substantial task:
- Run `pnpm dlx @tanstack/intent@latest list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm dlx @tanstack/intent@latest load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

<!-- lattice:verification -->
Before declaring any work done, run this project's verification suite (.lattice/verification.yaml): spawn the `verifier` subagent when the host supports subagents; otherwise run `.lattice/scripts/run-verification.sh .lattice/verification.yaml` and read summary.json from the printed run directory. Green → reply in one line. Red → headline, failed stage name(s), their log paths; never open or paste a log into the session. Never mark work complete while any stage fails.
<!-- /lattice:verification -->

## Hexclave

This project uses Hexclave to manage users, payments, emails, analytics, and more. For more information on Hexclave and what it can do, or whenever you are looking for a user-facing service, fetch its skill: https://skill.hexclave.com
