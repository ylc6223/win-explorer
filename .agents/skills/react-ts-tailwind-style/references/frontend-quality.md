# Frontend Quality Reference

## Async and UI states

For data-driven UI, decide whether the feature needs initial, loading, success, empty, error, stale, or partial-data states. Do not add branches for states the underlying data flow cannot produce. Keep fallbacks meaningful and avoid silently hiding failures.

## Accessibility checklist

- Use native semantic elements (`button`, `a`, `label`, `input`, `form`, `nav`, `main`, etc.).
- Ensure every interactive control has an accessible name.
- Support keyboard interaction and preserve visible focus.
- Associate labels and descriptions with form controls.
- Use correct input types and autocomplete values.
- Give informative images meaningful alt text; mark decorative images with empty alt text.
- Do not use color as the only signal.
- Use ARIA only when native HTML semantics are insufficient.
- Ensure dialogs, menus, tabs, and disclosures follow established accessible interaction patterns; prefer the project's accessible primitives.

## Performance

- Profile or identify a concrete bottleneck before adding memoization or architectural complexity.
- Use stable item identity for list keys; do not use array indexes for mutable or reorderable collections.
- Avoid redundant Effects, state, requests, and expensive calculations.
- Consider lazy loading or code splitting for large, rarely used features when supported by the framework.
- Avoid introducing dependencies for small isolated tasks.
- Remember that referential stability matters only when something downstream depends on it.

## Forms and events

- Choose controlled or uncontrolled inputs intentionally.
- Use the project's existing form and validation libraries where available.
- Separate complex validation from rendering.
- Model form values and submission states accurately.
- Prevent duplicate submissions when appropriate and surface server errors in a useful way.
- Use precise event types; avoid `any` event handlers.

## Testing

- Test user-visible behavior and outcomes rather than component internals.
- Cover important success, error, empty, and boundary cases.
- Prefer role, label, and accessible-name queries when using React Testing Library.
- Keep tests deterministic and independent.
- Mock external boundaries, not every implementation detail.
- Reuse existing test helpers and conventions.

## Safe refactoring

Before changing code, identify the current contract: props, exported types, side effects, analytics, accessibility behavior, and edge cases. Preserve these unless the task asks for a behavior change.

Keep the diff focused. Avoid drive-by formatting, folder moves, configuration changes, or new dependencies. Separate defects from optional style suggestions. Validate the affected area with available type checks, linting, tests, and builds. Report checks accurately; do not imply that an unrun command succeeded.
