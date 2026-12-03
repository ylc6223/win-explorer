# Official and Maintained Learning Resources

Consult selectively. Do not load or browse every resource for every task. Prefer documentation matching the versions installed in the user's project.

## React

- [Thinking in React](https://react.dev/learn/thinking-in-react) — derive component boundaries and minimal state from UI requirements.
- [Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure) — avoid redundant, duplicated, and contradictory state.
- [Sharing State Between Components](https://react.dev/learn/sharing-state-between-components) — lift state to the correct common owner.
- [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) — distinguish derived calculations, event logic, and external synchronization.
- [Extracting State Logic into a Reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer) — centralize related state transitions when complexity warrants it.
- [Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context) — use Context for genuine tree-wide dependencies.

## TypeScript

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html) — foundational type modeling.
- [Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html) — reusable typed component APIs.
- [Narrowing and Discriminated Unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) — model mutually exclusive states and actions.

## Testing and design patterns

- [Storybook Interaction Testing](https://storybook.js.org/docs/writing-tests/interaction-testing) — exercise component behavior and user interactions.
- [Testing Library Guiding Principles](https://testing-library.com/docs/guiding-principles/) — test behavior through user-facing semantics.
- [Patterns.dev](https://www.patterns.dev/) — explore composition and application patterns; treat patterns as options, not mandatory architecture.

## Research protocol

When external documentation materially informs a decision:

1. Prefer official docs for React, TypeScript, and the installed UI/state libraries.
2. Verify the API against the version in the repository.
3. Distinguish official guarantees from community conventions.
4. Record the source and relevant version/date in the component design record when it affects an architectural decision.
5. Do not copy large documentation passages into the Skill; summarize the principle and link to the source.
