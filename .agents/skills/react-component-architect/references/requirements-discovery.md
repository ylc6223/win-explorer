# Requirements Discovery

## Purpose

Convert an incomplete component request into a small set of observable behaviors and design constraints without turning the conversation into a long questionnaire.

## Interview method

1. Restate the outcome the user wants in plain language.
2. Separate known facts, assumptions, and decisions still open.
3. Identify the next question with the highest impact on responsibility, state ownership, public API, user experience, or migration.
4. Ask at most 1–3 questions; normally ask one if it determines the next step.
5. Recommend a default and explain the practical consequence of alternatives.
6. Stop when remaining uncertainty is reversible or can be safely represented as an assumption.

## Question priority

Ask in this order when relevant:

1. What user action or outcome must the component support?
2. Who owns the data and business rules?
3. Is editing immediate or a draft that is committed/cancelled?
4. Which state must survive filtering, pagination, closing, refresh, or navigation?
5. Which behaviors vary between consumers and therefore need composition or extension points?
6. What accessibility, performance, compatibility, or scale constraints are material?

## Avoid low-value questions

Do not ask users to choose internal hook names, file names, formatting, ordinary React defaults, or implementation details that can be inferred from project conventions. Do not ask for information already visible in supplied code or repository files.

## Evidence labels

- **Confirmed:** explicitly stated by the user or demonstrated by source.
- **Observed:** found in existing code or tests.
- **Assumed:** selected provisionally to move forward.
- **Open:** unresolved and materially affects the design.
- **Rejected:** considered but intentionally not selected.

## Example

User: "I need a reusable table with filters and pagination."

Good first response:

- Known: a reusable table is required; filters and pagination are in scope.
- Open: whether filtering/pagination are local or server-driven changes the API and data ownership.
- Recommendation: keep the table's rendering and interaction mechanics generic; let the page/query layer own remote requests.
- Question: "Will the table receive the complete dataset, or should it work with server-paginated results?"

Do not immediately ask about sorting, column resizing, virtualization, URL sync, selection, export, and every possible feature. Discover them when the use case makes them relevant.
