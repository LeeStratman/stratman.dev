// Test double for `createServerFn` from `@tanstack/react-start`. Real server
// functions need the Start server runtime (AsyncLocalStorage context), which
// Vitest doesn't provide. This fake keeps the parts tests care about: input is
// validated by the function's validator, then passed to its handler as `data`.
//
// Usage: vi.mock('@tanstack/react-start', () => ({ createServerFn: fakeCreateServerFn }))

type Handler = (context: { data: unknown }) => unknown
type Validator = ((input: unknown) => unknown) | { parse: (input: unknown) => unknown }

function runValidator(validator: Validator | undefined, input: unknown) {
  if (!validator) return input
  return typeof validator === 'function' ? validator(input) : validator.parse(input)
}

function serverFnBuilder(validator?: Validator) {
  return {
    validator: (next: Validator) => serverFnBuilder(next),
    handler:
      (handle: Handler) =>
      async (options?: { data?: unknown }) =>
        handle({ data: runValidator(validator, options?.data) }),
  }
}

export function fakeCreateServerFn() {
  return serverFnBuilder()
}
