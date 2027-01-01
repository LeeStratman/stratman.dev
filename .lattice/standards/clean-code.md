---
mode: overlay
---

> This document overlays project-specific customizations on top of the clean-code atom's embedded defaults. Only sections included here differ from the defaults -- all other sections remain as-is.
>
> Sections below replace matching sections in the defaults (matched by heading). New sections are appended after defaults.

**Table of contents:**

1. [Single Responsibility](#1-single-responsibility)
2. [Small, Focused Functions](#2-small-focused-functions)
9. [Test-Friendly Code](#9-test-friendly-code)
10. [Validation Checklist](#10-validation-checklist)
11. [React Components and Hooks](#11-react-components-and-hooks)

---

## 1. Single Responsibility

A function, hook or component should do one thing. A module should have one axis of cohesion -- one reason to change.

**The "and" test**: describe the unit's purpose in one sentence. If you need the word "and," it does more than one thing. This applies equally to functions, custom hooks and components.

```
// POOR: one component simulates, renders AND manages the animation loop
function OrbitViz():
  state positions
  effect:
    loop every frame:
      positions = positions.map(p => applyGravity(p, ...inline physics...))
  return <canvas> + controls + legend

// GOOD: each unit does one thing
function stepOrbit(bodies, dt): ...          // pure physics
function useAnimationFrame(onFrame): ...     // effect + cleanup
function OrbitViz():
  bodiesRef = ref(initialBodies)
  useAnimationFrame(dt => bodiesRef = stepOrbit(bodiesRef, dt))
  return <OrbitCanvas bodies={bodiesRef} /> + <OrbitControls />
```

**Cohesion in modules**: there are no classes. Behavior is grouped as functions in a module, and a module is cohesive when its exports share one reason to change. When a subset of exports serves a different concern (e.g. server-only data access next to isomorphic helpers), split the module.

---

## 2. Small, Focused Functions

### Thresholds

| Unit | Guideline | Rationale |
|------|-----------|-----------|
| **Logic and helper functions** | Under ~20 lines, one level of abstraction, max 2 indentation levels | A function visible in one screen is easier to reason about |
| **Event handlers and effect bodies** | A few lines; delegate to named functions | Keeps render-adjacent code scannable |
| **React components** | Judged by concern, not line count; past ~150 lines, look for seams | JSX markup length alone is not complexity |

These are signals, not hard rules. A 25-line function with one clear purpose is better than five 5-line functions that obscure the flow.

### Component Seams

When a component grows past ~150 lines, extract along these seams:

- **Simulation, math, geometry, data shaping** -> pure functions in the same file or `src/lib/`
- **Effect + state bundles** (animation loops, canvas setup, resize observers) -> a custom hook
- **Repeated or self-contained JSX blocks** (controls, legends, panels) -> a subcomponent

Existing large visualization files are not refactored just for size; apply this when touching them.

### Extraction Pattern

```
// BEFORE: one handler mixing levels of abstraction
function handleStep():
  next = []
  for each node in graph:
    if node.visited: continue
    ...20 lines of pathfinding...
  setFrontier(next)
  if next is empty: setStatus("done")

// AFTER: the handler orchestrates; the algorithm is a named pure function
function handleStep():
  result = advanceSearch(graph, frontier)
  setFrontier(result.frontier)
  if result.isComplete: setStatus("done")
```

The extracted function names replace the comments you would have written.

---

## 9. Test-Friendly Code

Code that is hard to test is usually hard to maintain. The same properties that enable testing -- explicit inputs, no hidden state, pure functions at the core -- make code easier to understand and modify.

**Prefer pure functions at the core.** Simulation steps, layout math and data shaping take inputs and return values. Pass time and randomness in rather than reading them inside.

```
// POOR: reads the clock and randomness internally
function spawnParticle():
  return { x: Math.random() * WIDTH, bornAt: Date.now() }

// GOOD: deterministic and testable
function spawnParticle(random, now):
  return { x: random() * WIDTH, bornAt: now }
```

**Dependencies arrive as parameters or module imports.** There is no DI container and no constructor injection. Pure logic takes what it needs as parameters; infrastructure (`getDb()`, `hexclaveServerApp`) is imported, and tests replace those modules with `vi.mock`.

**Avoid hidden mutable state.** No module-level mutable variables, except lazy singletons such as the DB client or a one-time schema bootstrap. Component state lives in React state or refs.

**Push side effects to the edges.** I/O and effects belong in server functions, `useEffect`, and event handlers; they call pure functions for the decisions.

```
// POOR: decision logic tangled with I/O
handler(slug):
  user = getUser()
  rows = db.select(...)
  if rows contains slug or slug not in services: return
  db.insert(...)

// GOOD: pure decision, I/O at the edge
function shouldUnlock(slug, knownSlugs, unlockedSlugs):
  return knownSlugs includes slug and not unlockedSlugs includes slug
handler(slug):
  user = getUser()
  if not user: return
  if shouldUnlock(slug, serviceSlugs, getEntitlements(user.id)):
    addEntitlement(user.id, slug)
```

---

## 10. Validation Checklist

Use this after generating or reviewing code. Each item maps to a principle above or in the defaults.

### Function Design
- [ ] Each function, hook and component does one thing (passes the "and" test)
- [ ] Logic and helper functions are under ~20 lines; exceptions have a single clear purpose
- [ ] Components past ~150 lines have been checked for seams (pure logic, custom hook, subcomponent)
- [ ] Event handlers and effect bodies delegate to named functions
- [ ] Cyclomatic complexity is under ~10 per function
- [ ] Indentation depth does not exceed two levels (excluding JSX nesting)
- [ ] Guard clauses are used instead of deep nesting

### Naming
- [ ] Function names are verb-first and reveal intent
- [ ] Components and types are noun-based
- [ ] Boolean names use `is`/`has`/`can`/`should` prefix
- [ ] No abbreviations that require project-specific context to decode
- [ ] Name length is proportional to scope

### Parameter Design
- [ ] Functions have four or fewer parameters; components take one props object
- [ ] Related parameters are grouped into objects
- [ ] Boolean parameters are avoided or wrapped in named options

### Abstraction
- [ ] Duplication is only extracted after three instances with the same reason to change
- [ ] Extracted abstractions are named for what they do, not for the fact that they reduce duplication
- [ ] No premature abstractions coupling unrelated concerns

### Comments
- [ ] No comments explaining "what" the code does (refactor to be self-documenting instead)
- [ ] Comments explain "why" for non-obvious business rules, workarounds, and constraints
- [ ] Regex patterns have a plain-English description comment
- [ ] Public APIs have doc comments with parameter descriptions

### Error Handling
- [ ] Inputs are validated at boundaries with guard clauses
- [ ] Error messages are actionable (what went wrong, what to do)
- [ ] No swallowed errors (empty catch blocks)
- [ ] Exceptions are not used for control flow
- [ ] Errors are handled at the level with sufficient context to decide

### Testability
- [ ] Business and simulation logic is in pure functions where possible; time and randomness are passed in
- [ ] Dependencies arrive as parameters or mockable module imports
- [ ] No hidden module-level mutable state (lazy singletons excepted)
- [ ] Side effects are at the edges (server functions, effects, handlers), not interleaved with logic

### React
- [ ] All checks in §11 pass

---

## 11. React Components and Hooks

- **Derive, don't duplicate**: compute values during render; don't mirror props or derived data in state.
- **Clean up every effect** that starts something: `requestAnimationFrame`, intervals, timeouts, listeners, observers.
- **Refs for animation state** that doesn't affect markup; state only for what renders.
- **Effects synchronize with external systems only**; logic triggered by a user action goes in the event handler.
- **Stable, meaningful keys** (ids, slugs); never the array index for lists that reorder or filter.
- **Respect `prefers-reduced-motion`** for continuous animations.
- **Memoize deliberately**: `useMemo` / `useCallback` only for measured cost or referential stability a child depends on.

---
*Generated for stratman.dev on 2026-11-13. Mode: overlay.*
*Produced by the clean-code-refiner skill.*
