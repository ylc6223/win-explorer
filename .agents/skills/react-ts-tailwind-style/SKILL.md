---
name: react-ts-tailwind-style
description: Write, review, and refactor production-quality React, TypeScript, and Tailwind CSS code. Apply readable control flow, focused component design, accurate types, idiomatic Hooks and state, maintainable Tailwind classes, accessibility, pragmatic performance, and safe refactoring. Use whenever creating or modifying React/TS/TSX components, hooks, frontend types, JSX, or Tailwind styles.
---

# React + TypeScript + Tailwind Style

Produce frontend code that is clear, type-safe, consistent, accessible, and easy to maintain. Prefer readability and predictable behavior over cleverness, unnecessary abstraction, and premature optimization.

## When to use

Use this skill when creating, reviewing, debugging, or refactoring:
- React components, JSX/TSX, and custom Hooks.
- TypeScript props, domain models, generics, and event handlers.
- React state, Effects, rendering, and component composition.
- Tailwind CSS classes, responsive layouts, and component variants.
- Frontend tests, accessibility, and performance-sensitive UI code.

## Priority order

When guidance conflicts, follow this order:
1. Correctness, security, accessibility, and preservation of required behavior.
2. Explicit user requirements and established project conventions.
3. Readability, maintainability, and consistency.
4. Generic recommendations in this skill.

Inspect the nearby code and existing project setup before introducing patterns. Reuse existing components, utilities, design tokens, dependencies, and conventions. Do not impose a new architecture just to match personal preferences.

## Core rules

### Control flow and JSX
- Prefer clear, linear control flow. Use early returns for guard clauses and distinct loading, error, or empty branches when that makes the main render easier to scan.
- Use flat ternaries for small, two-way choices. Avoid nested ternaries; use named variables, `if`/`switch`, lookup maps, or focused subcomponents instead.
- Use `&&` only when the left operand is explicitly boolean. For numbers or strings, use an explicit comparison so values such as `0` are not rendered accidentally.
- Move multi-step event logic and complex calculations out of JSX into named functions or variables.
- Keep JSX declarative. Avoid deep nesting, duplicated large markup blocks, opaque prop spreading, and unnecessary wrapper elements.
- Prefer semantic HTML and native elements. Use a button for actions and a link for navigation.
- Do not extract every small expression or JSX fragment. Abstraction should reduce complexity, not relocate it.

### Components and composition
- Give each component one coherent responsibility and a clear public API.
- Split components when they have distinct responsibilities, independent state, meaningful reuse, or a section that is difficult to understand in place.
- Prefer composition over components controlled by many unrelated boolean props.
- Use compound components only when they create a coherent API and fit the project.
- Keep one-off helpers close to their usage; promote utilities only when reuse or domain meaning justifies it.
- Avoid premature generalization, excessive prop counts, and deeply nested folder structures.

### TypeScript
- Model real domain constraints with precise types. Prefer finite unions and discriminated unions over unconstrained strings when the valid values are known.
- Define explicit types for public component props and important domain models; allow TypeScript to infer obvious local values.
- Prefer `unknown` to `any` for untrusted or genuinely unknown input, then narrow it safely.
- Avoid unnecessary `as` assertions, non-null assertions, and broad index signatures. Fix the type model or narrow the value instead.
- Use generics and utility types (`Pick`, `Omit`, `Partial`, `Record`, etc.) when they make an API clearer, not merely to demonstrate type sophistication.
- Derive types from existing schemas, API clients, or domain definitions where appropriate instead of maintaining duplicate definitions.
- Use exhaustive handling for finite variants when it improves correctness.

### React Hooks and state
- Follow the Rules of Hooks: call Hooks unconditionally at the top level of components or custom Hooks.
- Keep state as local as possible. Lift it only when multiple components need to coordinate around the same source of truth.
- Store the minimum necessary state; derive values from props and existing state during render.
- Do not use `useEffect` to calculate derived values or synchronize redundant React state.
- Use Effects to synchronize with external systems such as subscriptions, browser APIs, timers, or imperative third-party APIs. Declare dependencies correctly and clean up external resources.
- Use `useRef` for mutable values that do not need to trigger rendering.
- Use functional state updates when the next value depends on the previous value.
- Use a reducer when transitions are complex or interdependent; do not introduce one for a few simple values.
- Extract custom Hooks for reusable stateful behavior or to clarify a meaningful stateful responsibility, not just to shorten a component.
- Use `useMemo`, `useCallback`, and `React.memo` selectively when profiling, expensive work, or referential-stability requirements justify them. They are not default requirements.

### Tailwind CSS
- Follow the project's class ordering, design tokens, theme, and styling utilities. If none exist, group utilities consistently: layout/positioning, display, sizing, spacing, typography, backgrounds/borders, effects, interaction states, responsive variants, then theme variants.
- Remove redundant and conflicting utilities. Do not assume class order resolves conflicting Tailwind classes.
- Prefer theme tokens and shared design-system values over arbitrary values when an equivalent token exists.
- Use responsive and state variants intentionally; consider hover, focus-visible, active, disabled, and dark-mode behavior where relevant.
- Reuse the project's existing `cn`, `clsx`, `classnames`, or `tailwind-merge` utilities. Do not add a dependency just to conditionally join a few classes.
- Extract repeated styling into a component or project-supported abstraction only when it improves consistency and maintainability.
- Use custom CSS or CSS modules when they express complex styling more clearly than a large utility string. Do not force every style into Tailwind.

### Naming and organization
- Use `PascalCase` for components and types, `camelCase` for functions and variables, and the project's established constant convention.
- Name booleans as predicates (`isLoading`, `hasError`, `canSubmit`, `shouldRender`). Use `handleX` for local event handlers and `onX` for callback props.
- Prefer domain-specific names over vague names such as `data`, `item`, `value`, `result`, `flag`, or `fn` when the meaning is not obvious.
- Group related files according to existing project architecture. Avoid circular dependencies, unused exports, dead code, and barrel files that obscure dependency relationships.
- Do not move files or reorganize folders during a focused change unless necessary.

### UI states, forms, and events
- Consider initial, loading, success, empty, and error states for asynchronous or data-driven UI. Handle nullable data and boundary cases explicitly.
- Keep errors observable and actionable; do not silently swallow failures.
- Use controlled or uncontrolled form patterns intentionally; do not mix them accidentally.
- Give form fields labels, correct input types, and useful autocomplete attributes. Keep complex validation separate from rendering and reuse existing validation libraries.
- Use correct React event types. Keep handlers focused and prevent duplicate submissions when appropriate.
- Reflect pending, disabled, and invalid states accurately in the UI.

### Accessibility
- Prefer semantic HTML and native interaction behavior.
- Ensure interactive elements have accessible names and work with a keyboard.
- Preserve visible focus indicators and use `focus-visible` styling where appropriate.
- Associate labels with form controls. Provide meaningful alt text for informative images and empty alt text for decorative images.
- Do not communicate important information through color alone.
- Use ARIA only when native semantics are insufficient; do not add redundant or conflicting roles and attributes.

### Performance and testing
- Optimize based on evidence or a concrete requirement, not speculation.
- Use stable keys based on item identity. Avoid array indexes when a list can be reordered, inserted into, or filtered.
- Avoid unnecessary state, Effects, network requests, dependencies, and expensive render-time work.
- Test observable behavior and important success, error, and boundary cases. Prefer accessible queries and user interactions over implementation-detail assertions.
- Keep tests deterministic and independent; mock only where needed.

### Safe refactoring
- Understand current behavior before changing implementation.
- Preserve business logic, edge cases, public component APIs, and established conventions unless the task explicitly requires a change.
- Make focused, reviewable changes. Avoid unrelated formatting, file moves, configuration changes, or dependency additions.
- Distinguish actual bugs from maintainability concerns and subjective style preferences.
- Do not rewrite working code solely because another implementation looks different.

## Workflow

1. **Understand:** Inspect relevant components, types, hooks, dependencies, and project conventions. Identify expected behavior and edge cases.
2. **Plan:** Choose the smallest clear design. Decide what is state versus derived data, where logic belongs, and which UI states matter.
3. **Implement:** Use explicit control flow, precise types, focused components, idiomatic Hooks, and consistent styling.
4. **Review:** Check for nested conditionals, unsafe truthiness, redundant state, unnecessary Effects or memoization, weak types, duplicated classes, missing states, accessibility issues, and unrelated changes.
5. **Validate:** Run relevant type checks, linting, tests, and builds when available. Fix issues introduced by the change. Never claim a check passed unless it was actually run.

## Output expectations

- Provide complete, usable code when the task calls for an implementation.
- Keep code formatting consistent with the repository.
- Add comments only for non-obvious logic, constraints, or important trade-offs.
- For refactors, briefly explain meaningful structural or behavioral changes.
- For reviews, prioritize actionable findings and explain their impact.
- Do not invent project conventions, dependencies, test results, or runtime behavior.

## Detailed references

Load only the reference relevant to the current task:
- React component design, JSX, Hooks, and state: [React patterns](references/react-patterns.md)
- Type modeling and TypeScript safety: [TypeScript](references/typescript.md)
- Tailwind class composition and responsive styling: [Tailwind](references/tailwind.md)
- Accessibility, async UI, testing, performance, and refactoring: [Frontend quality](references/frontend-quality.md)
