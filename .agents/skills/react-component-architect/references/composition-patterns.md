# Composition Patterns

## Stable shell, variable content

Use composition when the outer structure is stable but content or behavior legitimately varies. A container should not inspect child business data to decide what it means.

```tsx
<Panel title="Members" actions={<MemberActions />}>
  <MemberTable />
</Panel>
```

## Compound components

Use compound components when several subcomponents form one coherent public concept and need coordinated state or shared semantics. Avoid compound APIs that only rename ordinary JSX or require hidden registration behavior without a clear benefit.

## Render props

Use render props when consumers need structured data from the component to customize rendering. Prefer a simple slot or `ReactNode` when no data needs to be exposed.

## Hooks

Extract a hook when it encapsulates a meaningful stateful behavior or synchronization contract that can be reasoned about independently. Do not create a hook solely to move 8 lines into another file. Keep hook return values small and semantic; avoid returning every internal setter.

## Headless components

A headless component is useful when interaction/accessibility behavior is reusable but visual presentation differs across consumers. It is not automatically superior to a styled component. Account for keyboard behavior, focus management, ARIA semantics, and test burden.

## Avoid composition theater

Do not split every div into a component. Do not add Provider + Context + hook + factory for a single local interaction. Do not hide key control flow behind a configuration language unless the configuration is a real product interface.
