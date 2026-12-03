# Abstraction Guidelines

## Three required questions

For each nontrivial abstraction:

1. What concrete problem occurs if we do not introduce it?
2. Does it make the caller easier to understand and modify?
3. Will likely changes reduce edits, or will this abstraction create extra constraints?

If there is no concrete answer, keep the implementation local for now.

## Good reasons to abstract

- Multiple consumers must preserve the same behavior.
- The abstraction represents stable domain or design-system semantics.
- It isolates complex, error-prone behavior behind a testable contract.
- It materially reduces caller cognitive load.
- It creates a real extension seam needed by current consumers.

## Weak reasons

- Reduce a few lines of JSX.
- Anticipate many hypothetical future use cases.
- Make every component look architecturally symmetrical.
- Move code into a hook without creating an independent contract.
- Avoid a small amount of prop passing by introducing a global store.

## Cost model

Consider both the cost of the implementation and the cost of understanding it: extra files, indirection, configuration, types, hidden state, tests, migration, and debugging. A reusable abstraction can still be a poor abstraction if every consumer must learn its internal vocabulary.

## Evolution test

Simulate one or two plausible changes based on actual product context. If each change requires edits to the generic core and unrelated consumers, boundaries may be wrong. If a speculative extension requires a large framework before a second use case exists, abstraction may be premature.
