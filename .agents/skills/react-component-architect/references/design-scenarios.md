# Architecture Pressure-Test Scenarios

Use only scenarios relevant to the component. These are reasoning prompts, not mandatory feature requirements.

## Data and ownership

- Data source changes from local array to server query. Which layer changes?
- A refresh returns updated records while a user has an uncommitted draft. What wins and why?
- The same entity appears in multiple pages or filters. Is identity stable?
- A consumer needs a different business rule. Can it inject the rule without forking generic UI?

## Selection and collections

- Selection must persist while paging or filtering. Is selection stored by stable keys or derived from visible rows?
- A selected item becomes disabled or disappears from the source. What is the contract?
- Bulk actions operate on visible rows, selected rows, or all matching server records? Is this explicit?
- The data source is replaced while selected keys remain. Are stale keys pruned, retained, or surfaced?

## Draft and lifecycle

- The user edits, closes without saving, then reopens. Is the draft discarded or restored?
- The parent changes the initial value while the editor is open. Is this a conflict, reset, or merge?
- Submit fails. Does the draft remain available?
- Reset means reset to mount-time defaults, latest external value, or last saved value?

## Navigation and persistence

- A filter is shareable/bookmarkable. Should it live in URL state?
- The component unmounts and remounts. Which state must survive?
- A route changes while an async request is in flight. How is stale data handled?

## Extension and dependency

- A consumer needs custom cell/content rendering. Is a slot/render callback enough?
- The visual library changes. Does the business layer depend on its types?
- A new action is added. Does the generic component need to know the business meaning?
- A second consumer appears with a similar but not identical requirement. Which behavior is truly shared?

## Performance and accessibility

- Dataset grows substantially. Is virtualization justified by measured or expected scale?
- Keyboard-only users can perform the same actions as pointer users?
- Focus remains predictable when a dialog, popover, or menu opens/closes?
- Expensive derived values are recalculated unnecessarily? Is memoization solving a measured problem?

## Output

For each selected scenario, record: scenario, expected behavior, affected owner/API, design response, and whether it is confirmed, assumed, or deferred. Do not expand scope to implement every hypothetical case.
