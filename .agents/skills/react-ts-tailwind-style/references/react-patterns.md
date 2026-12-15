# React Patterns Reference

## Conditional rendering

Use the simplest structure that makes the branches obvious. Early returns work well for mutually exclusive full-screen or full-component states. Keep a simple inline ternary for a short label or two small alternatives. For several variants, prefer a `switch` or a lookup map.

```tsx
if (isLoading) return <Spinner />;
if (error) return <ErrorState error={error} />;
if (!user) return <EmptyState />;

return <Profile user={user} />;
```

Never use a potentially numeric or string value as the left operand of JSX `&&`:

```tsx
{items.length > 0 && <ItemList items={items} />}
{Boolean(unreadCount) && <UnreadBadge count={unreadCount} />}
```

Prefer the explicit comparison when it communicates the intent. `Boolean(...)` is acceptable when truthiness is itself the intended rule.

## Component boundaries

Extract a component when it has a meaningful name, responsibility, state boundary, reuse case, or enough rendering complexity to distract from its parent. Avoid extracting a component that only renames a single obvious element and adds prop plumbing.

Prefer composition for optional sections and slots. Use variant props for a small, coherent set of visual variants. Avoid a large matrix of booleans that permits contradictory combinations.

```tsx
type AlertProps = {
  tone: "info" | "success" | "warning" | "error";
  title: string;
  children: React.ReactNode;
};
```

## Hooks and Effects

- Hooks must be called in the same order on every render.
- Custom Hooks should expose a small, intention-revealing API.
- Derive values inline when inexpensive and deterministic.
- Effects are for external synchronization, not for deriving React data.
- Include every reactive value used by an Effect in its dependency list. Restructure the code rather than suppressing dependency warnings without a clear reason.
- Make cleanup symmetrical with setup for subscriptions, timers, observers, and listeners.

Avoid using an Effect to mirror props into state unless the component intentionally owns an editable or resettable local copy. In that case, define the reset semantics explicitly.

## State design

- Keep a single source of truth for each piece of state.
- Derive filtered, sorted, formatted, and combined values from existing data when feasible.
- Use functional updates for updates based on prior state.
- Use a reducer for state machines or transitions involving multiple coordinated fields.
- Keep server state, URL state, form state, and transient UI state in the appropriate existing project systems rather than putting everything into one global store.

## Event handlers

Use named handlers when logic has more than a trivial expression or needs to be reused. Keep event handlers close to the component that owns the interaction. Use `onChange` and `onSubmit` as callback prop names; use `handleChange` and `handleSubmit` for local implementations.

## Server/client framework conventions

Respect the framework and version in the repository. In Next.js, follow the project's Server/Client Component boundaries, data-fetching conventions, and routing model. Do not add a client directive or move logic to the client unless the component actually needs client-side interactivity or browser APIs.
