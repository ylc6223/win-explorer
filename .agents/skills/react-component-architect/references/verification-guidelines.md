# Implementation and Verification Guidelines

## Match verification to risk

### Low-risk presentational change

- Typecheck or build if available.
- Inspect default, empty, long-content, and responsive states where relevant.

### Stateful interaction change

- Verify initial state, user transition, cancel/close, reset, disabled, loading, error, and external update behavior as applicable.
- Test controlled and uncontrolled contracts separately if both are supported.
- Verify keyboard/focus behavior for interactive controls.

### Shared API or state architecture change

- Search all callers and update migration points.
- Verify state ownership after rerender, refetch, remount, and route change where relevant.
- Add reducer/unit/integration tests for meaningful transitions.
- Run typecheck, lint, targeted tests, and build where project scripts exist.

## Avoid false confidence

- A successful build does not prove interaction correctness.
- A screenshot of one state does not prove transitions.
- A mocked callback does not prove server/cache behavior.
- Do not claim tests ran if they were not run.
- If dependencies or browser binaries are unavailable, report the limitation and provide a reproducible manual check.

## Report

State exactly: files inspected/changed, commands run and outcomes, scenarios checked, unverified risks, and follow-up needed. Keep the report proportional to the change.
