# Tailwind CSS Reference

## Class organization

Follow repository conventions first. If none exist, use a stable grouping order:
1. Positioning and layout.
2. Display, flex, and grid.
3. Width, height, and sizing constraints.
4. Margin, padding, and gap.
5. Typography.
6. Text, background, border, and ring colors.
7. Radius, shadow, opacity, and effects.
8. Transitions and interaction states.
9. Responsive variants.
10. Dark-mode and other contextual variants.

The ordering is for readability, not cascade precedence. Tailwind class order does not reliably resolve conflicting utilities at runtime.

## Conditional classes

Use the project's existing class composition helper. For simple cases, a template literal or array join may be enough. Use `clsx`/`classnames` for conditional composition and `tailwind-merge` only when the project already uses it or conflict resolution is needed.

```tsx
<button
  className={cn(
    "inline-flex items-center justify-center rounded-md px-4 py-2 font-medium",
    "transition-colors focus-visible:outline-none focus-visible:ring-2",
    disabled
      ? "cursor-not-allowed opacity-50"
      : "hover:bg-primary/90",
  )}
/>
```

Do not add a dependency just to combine a few class strings.

## Design tokens and responsive behavior

- Prefer existing theme tokens for color, spacing, radius, typography, and shadows.
- Avoid arbitrary values when an established token expresses the same design intent.
- Use responsive breakpoints based on content needs and the project's design system.
- Consider keyboard focus, disabled, active, hover, and dark-mode states where applicable.
- Avoid styling only with color when the state must also be understandable through text, iconography, or semantics.

## Abstraction

Repeated classes alone do not automatically justify an abstraction. Extract a shared component when the markup, behavior, and styling form a meaningful reusable unit. Use project-supported variants or recipes for a consistent design-system component. Use CSS modules or stylesheets for complex selectors, animations, or cases where utilities become less readable.

## Conflict checks

Look for duplicate utilities, contradictory width/height values, overlapping responsive declarations, and conflicting state variants. Do not assume the last class in the string wins. Use the project's configured merge utility when applicable.
