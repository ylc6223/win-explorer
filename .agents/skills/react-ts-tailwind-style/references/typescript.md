# TypeScript Reference

## Model valid states

Use finite unions and discriminated unions to encode the states the application can actually represent.

```ts
type AsyncState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: Error };
```

Prefer this over unrelated optional fields that allow impossible combinations, such as `loading: true` together with stale `error` and missing `data`, unless the product explicitly supports those combinations.

## Props and callbacks

- Give exported components explicit prop types.
- Use `React.ReactNode` for renderable children and the correct element or event types for DOM integrations.
- Make props optional only when omission has a defined behavior.
- Prefer callback names that describe the event (`onValueChange`, `onOpenChange`) and parameter names that describe the value.
- Use `ComponentProps`, `ComponentPropsWithoutRef`, or related helpers when extending native element props is genuinely useful and consistent with the project.

## Narrow unknown input

Treat API responses, JSON, local storage, URL parameters, and external values as untrusted until validated. Prefer runtime schemas or explicit type guards. A type assertion does not validate data.

```ts
function isString(value: unknown): value is string {
  return typeof value === "string";
}
```

Use `unknown` at trust boundaries, then narrow. Avoid `any`, `as SomeType`, and `!` as shortcuts around missing validation.

## Inference and utility types

- Let TypeScript infer obvious local values and return types.
- Annotate public APIs, complex boundaries, and places where inference obscures intent.
- Use `Pick`, `Omit`, `Partial`, `Required`, `Record`, and indexed access types when they simplify relationships.
- Prefer deriving types from schemas or API definitions where possible.
- Avoid deeply nested conditional types and elaborate generic abstractions unless they solve a real reusable problem.

## Exhaustiveness

For finite unions, use exhaustive switches when missing a case would be a correctness issue. A `never` check can make additions to a union visible at compile time.

```ts
function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${value}`);
}
```

## Nullability

Handle `null` and `undefined` at the boundary where they enter the component. Avoid scattering non-null assertions throughout the UI. Prefer explicit fallback behavior or narrowing that makes the invariant clear.
