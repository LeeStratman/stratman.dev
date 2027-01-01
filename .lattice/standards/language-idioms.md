---
language: typescript
version: "6.x"
---

# Language Idioms: TypeScript

## Error Handling

TypeScript uses exceptions: throw `Error` (or a subclass) and handle with `try`/`catch`; there are no checked exceptions, so a signature never shows what it throws.
- Caught values are `unknown`; narrow with `instanceof` before reading properties.
- Expected absence is a return value, not a throw (`null`, `[]`, early return) -- e.g. `getCurrentUser()` returns `null` when signed out.
- Async errors propagate as rejected promises; always `await` or return a promise, never leave one floating.
- Router control flow is thrown: `redirect()` / `notFound()` from `beforeLoad` and loaders.

## Type System & Object Model

Structural typing in strict mode (`strict`, `noUnusedLocals`, `noUnusedParameters`).
- `interface` for object shapes, `type` for unions, intersections and derived types.
- Plain objects + functions over classes; model variant state with discriminated unions; use generics only where reuse is real.
- `unknown` over `any`; `as const` and `satisfies` for literal data.
- Null handling via `strictNullChecks`: `T | null` and optional `?:`, read with `??` and `?.`.
- Derive types from their source instead of restating them: Drizzle `$inferSelect`, `z.infer<typeof schema>`.
- `import type` for type-only imports (required by `verbatimModuleSyntax`).

## Naming Conventions

- `camelCase` variables and functions; `PascalCase` types, interfaces and React components; no `I` prefix on interfaces.
- `SCREAMING_SNAKE` only for true constants.
- Acronyms are written as words: `userId`, `getDb`, `SessionUser` (not `userID`).
- Hooks start with `use`; booleans read as `is`/`has`/`can`.
- Filenames are kebab-case.

## Testing Patterns

- Vitest (not Jest): `describe` / `it` / `expect`.
- Test files are co-located: `foo.ts` -> `foo.test.ts`, `bar.tsx` -> `bar.test.tsx`.
- Doubles via `vi.fn()`, `vi.spyOn()`, and `vi.mock()` for module dependencies.
- Table-driven cases with `it.each`.
- Components: React Testing Library on jsdom, querying by role/label rather than test ids.

## Parameter & Function Design

- One or two positional arguments; beyond that, a single options object with destructuring.
- Default parameter values over overloads; prefer union-typed parameters to overload signatures.
- Multiple results are returned as an object (tuples only for hook-style pairs).
- Server functions take one serializable `data` value, validated in `.validator()`.

## Dependency Management

ES modules with no DI container.
- Shared infrastructure is a module-level singleton or factory (`getDb()`, `hexclaveServerApp`).
- Pure logic takes its inputs as parameters so it is testable without mocks.
- Tests replace module dependencies with `vi.mock` rather than constructor injection.
- React context carries UI-wide dependencies (theme, topic color, query client).
- Server-only modules import `@tanstack/react-start/server-only`; internal imports use the `@/` alias.
