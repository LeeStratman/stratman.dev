# stratman.dev

The source for [stratman.dev](https://stratman.dev), my personal site: who I am, what I've built, and a night sky to poke at.

## What's here

- **Projects** I'm building, with the problems each one had to solve.
- **The night sky** behind every page: a canvas-drawn star field with constellations to find and rare events to catch.
- **Play**, a members' area for small games and apps, with its own accounts and profiles.
- **Writing**, which appears once the first article is out. Articles are markdown with real citations, and the build fails if a quotation or figure isn't credited.

## Built with

- [TanStack Start](https://tanstack.com/start), Router and Query on Vite
- React, TypeScript and Tailwind CSS with shadcn/ui
- Neon Postgres with Drizzle
- Hexclave for accounts and Sentry for errors
- Vitest and Testing Library
- Nitro, deployed to Vercel

## Run it locally

You need Node.js and [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env.local   # then fill in the values
pnpm dev                     # http://localhost:3000
```

Play and sign-in need a Hexclave project and a Postgres database.

## Checks

```bash
pnpm exec tsc --noEmit   # types
pnpm test                # unit tests
pnpm lint                # ESLint
pnpm build               # credit checks, then the production build
```

[AGENTS.md](AGENTS.md) covers the conventions, the article format and the known gotchas.
