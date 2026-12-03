# Component Responsibility and Boundaries

## Start with a purpose statement

Use: "`<Component>` enables `<consumer/user>` to `<outcome>` by providing `<stable capability>`."

If the sentence contains unrelated jobs (fetching data, authorization, rendering, persistence, navigation, and editing), investigate whether the component mixes application and UI responsibilities.

## Responsibility layers

| Layer               | Typical ownership     | Examples                                            |
| ------------------- | --------------------- | --------------------------------------------------- |
| Presentation        | Visual structure      | layout, typography, empty state                     |
| Generic interaction | Reusable UI mechanics | open/close, focus, keyboard, selection mechanics    |
| Domain behavior     | Product meaning       | eligibility, workflow transitions, validation rules |
| Remote data         | Server interaction    | request, cache, retry, invalidation                 |
| Application         | Cross-screen concerns | route, permissions, persistence, analytics          |

A component may intentionally combine layers when it is explicitly a domain component or a page-level feature. The goal is not to force every layer into a separate file; it is to keep dependencies understandable and directionally correct.

## Boundary tests

- Can the component be described without naming a specific endpoint, route, user role, or business entity? If yes, it may be generic UI.
- Does a prop represent a stable capability or a one-off business instruction?
- Can a consumer replace the content without the container understanding its meaning?
- Does splitting this component create a real independent responsibility, or merely move JSX elsewhere?
- Would two parts change for different reasons? If not, a split may be unnecessary.

## Dependency direction

Prefer: application/page -> domain feature -> generic UI primitives.

Avoid generic UI importing page stores, route constants, business service modules, or permission registries. Inject business outcomes through callbacks or feature-level composition. Do not create layers solely to enforce a diagram when the code is already simple and cohesive.
