# Component Public API Design

## Design the call site first

Write the smallest realistic JSX usage that demonstrates the main behavior. Review it from the perspective of a consumer who should not need to understand implementation details.

## Choose the right extension mechanism

| Need                              | Prefer                                                          |
| --------------------------------- | --------------------------------------------------------------- |
| Variable content                  | `children`, named slots, `ReactNode`                            |
| Consumer-defined business outcome | Callback such as `onSave`, `onSelect`                           |
| Stable repeated items             | A consistent data model and key contract                        |
| Visual variation                  | Small semantic `variant` union                                  |
| Advanced rendering variation      | Render prop or slot, only when justified                        |
| Controlled state                  | Explicit `value` + `onChange` contract                          |
| Internal convenience              | Uncontrolled `defaultValue` only when reset semantics are clear |

## Controlled/uncontrolled contracts

- Controlled: consumer is the authority; component reports intent and renders the supplied value.
- Uncontrolled: component owns the value and may expose callbacks for observation.
- Do not ambiguously support both without a documented precedence rule.
- If both `value` and `defaultValue` exist, `value` should clearly indicate controlled mode; do not silently copy it into state.
- Define whether clearing `value`, changing `defaultValue`, or remounting resets the component.

## API review questions

- Does each prop directly affect this component?
- Is the name about meaning rather than implementation?
- Is a boolean flag hiding multiple independent modes?
- Are callbacks named for the event/outcome, not internal mechanics?
- Are callback payloads stable and useful to consumers?
- Are generic types constrained only as much as necessary?
- Does the API leak a specific UI library's internal types unnecessarily?
- Can a caller compose content without the component parsing business data?
- Is the default behavior unsurprising?

## Avoid

- `isXEnabled`, `showX`, `hasX` flags multiplying into a combinatorial API.
- Props that exist only to pass a value through multiple wrappers.
- Generic components branching on business IDs, names, route paths, or role labels.
- Exposing internal setter functions when an intent callback is clearer.
- A giant configuration object that mirrors the component's JSX structure.

## Example

Prefer an API where a generic picker owns selection mechanics and the caller owns the business action:

```tsx
<UserPicker
  value={selectedUserIds}
  onChange={setSelectedUserIds}
  renderUser={(user) => <UserOption user={user} />}
/>
```

Do not add `onAssignToProject`, `onGrantRole`, and `onInviteToWorkspace` to a generic picker. Those belong to the caller or a domain-specific wrapper.
