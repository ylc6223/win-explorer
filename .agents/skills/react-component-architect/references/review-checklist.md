# Component Design Review Checklist

## Purpose and boundary

- [ ] Can the component's purpose be stated in one sentence?
- [ ] Are responsibilities and non-responsibilities explicit?
- [ ] Is business logic kept out of generic UI where appropriate?
- [ ] Are dependencies flowing in the intended direction?

## State and data flow

- [ ] Does every mutable value have one authoritative owner?
- [ ] Are derived values computed rather than duplicated?
- [ ] Are draft semantics explicit?
- [ ] Are initialization, external updates, submit, cancel, reset, and persistence defined?
- [ ] Are Effects reserved for external synchronization?
- [ ] Are transitions understandable without tracing a chain of Effects?

## Public API and composition

- [ ] Is the call site easy to understand?
- [ ] Does each prop directly belong to this component?
- [ ] Are controlled/uncontrolled semantics explicit?
- [ ] Are slots/callbacks used where they clarify variation?
- [ ] Are there excessive booleans, pass-through props, or business-specific branches?

## Abstraction and evolution

- [ ] Does each abstraction solve a concrete problem?
- [ ] Does it lower caller cognitive load?
- [ ] Have relevant change scenarios been pressure-tested?
- [ ] Are speculative extension points avoided?

## Interaction and quality

- [ ] Are loading, empty, error, disabled, selected, hover/focus and open/closed states covered where relevant?
- [ ] Are keyboard and accessibility expectations addressed?
- [ ] Are important transitions tested?
- [ ] Are all affected callers considered?

## Documentation

- [ ] Are confirmed, assumed, proposed, and unresolved points distinguishable?
- [ ] Are decisions recorded with rationale and consequences?
- [ ] Are superseded decisions retained with a replacement link?
- [ ] Are verification results and gaps honest?
