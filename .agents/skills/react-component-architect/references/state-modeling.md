# State Modeling

## Classify before choosing a tool

| State category     | Meaning                                     | Common owner                                        |
| ------------------ | ------------------------------------------- | --------------------------------------------------- |
| Server state       | Remote source of truth with cache/lifecycle | Query/cache layer                                   |
| Domain state       | Business facts and workflow state           | Page, feature, or domain store                      |
| Transient UI state | Temporary interaction state                 | Smallest responsible component                      |
| Draft state        | Uncommitted user edits                      | Editor/form boundary                                |
| Derived state      | Computed from other state                   | Calculate during render or memoize only when needed |

## State ownership worksheet

For each meaningful value, answer:

- What does it mean?
- What is its single authoritative source?
- Who reads it?
- Who can change it, and through which action?
- Is it remote, shared, local, or derived?
- What happens on initialization, external update, submit, cancel, reset, close, and reopen?
- Must it survive pagination, filtering, route changes, refresh, or remount?

## Rules of thumb

1. Do not store values that can be calculated from current props/state.
2. Do not copy a controlled prop or query result into local state merely to make it convenient.
3. A local draft is valid when it represents a distinct uncommitted editing session. Define when it initializes and how external changes are handled.
4. Keep unrelated state independent even if it appears in the same visual component.
5. Lift state only to the nearest common owner that must coordinate consumers.
6. Use Context or a store for genuine cross-tree sharing, not to hide every prop.
7. Use URL state when it is part of navigation/share/restore semantics, not simply because a value is a filter.
8. Use Effects for synchronization with external systems, not to keep two React state variables mirrored.

## Reducer decision

Use `useReducer` when several related actions update one cohesive state model, transitions must be centralized, or transitions benefit from pure unit tests. Keep network calls and other side effects outside the reducer. Do not convert a few independent booleans into a reducer for ceremony.

## Event flow

Name actions by user intent or domain transition (`MOVE_TO_SELECTED`, `RESET_DRAFT`, `APPLY_FILTERS`) rather than exposing arbitrary setter plumbing. Keep the event source and side effect owner clear. A useful model is: user intent -> state transition -> derived UI -> optional effect at the owning boundary.

## Synchronization warning signs

- The same value appears in Props, local state, and a global store.
- Several Effects update each other.
- Reset behavior depends on Effect timing.
- A child changes a value that a parent also treats as authoritative.
- A selected item disappears after pagination because selection was derived only from the current page.

When these appear, stop adding Effects and redraw the ownership model.
