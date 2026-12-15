---
name: ark-ui-components
description: "Trigger: UI, form, input, label, select, checkbox, date, number field, Ark UI. Build every UI control from Ark UI based shared components, never raw HTML form tags."
license: MIT
metadata:
  author: "FrancoJFerreyra"
  version: "1.0"
---

## Activation Contract

Load before writing or editing any JSX in `frontend/` that renders a control, a field or a label.

## Hard Rules

- UI is built from Ark UI (`@ark-ui/react`) through the wrappers in `frontend/src/shared/components`. Never import a raw HTML control into a feature.
- Never write `<input>`, `<select>`, `<textarea>`, `<label>` or `<option>` in a feature component. The only files that may render them are the shared `fields/` primitives, wrapped in Ark UI (`Field.Input`, `Field.Label`, `NumberInput`, `Checkbox`, `Select`).
- A form field is a `shared/components/form` wrapper bound to `react-hook-form` (`control` + `name`), which already renders the styled label, the error and the Ark `Field.Root`. Do not hand-build `<label><span>…</span><input/></label>`.
- Number fields: `FormInput` with `type="number"`. Money: `FormInputCurrency`. Percent: `FormInputRate`. Dates, selects, checkboxes: `DatePicker`, `FormSelect`, `FormCheckbox`.
- Do not pass `htmlFor`/`id` by hand: Ark's `Field.Root` links label and input, so tests query by role and accessible name.
- Every control needs an accessible name: a `label`, or `ariaLabel` when none is visible (icon-only buttons, checkbox in a table, `Select` inside `FormField`). Pass `error` and `required` to the wrapper: they set `aria-invalid`, `aria-required` and `aria-errormessage`.
- A control no wrapper covers → add a shared Ark UI component (see `create-react-component`), then use it. Do not inline a raw tag "just once".
- Native `<button>` is allowed only inside a shared component; features use `Button`.

## Decision Gates

| Need | Use |
| --- | --- |
| text, password, integer | `FormInput` (`type` prop) |
| amount in euros | `FormInputCurrency` |
| many dynamic fields | one wrapper per item, `name={`list.${id}`}` |
| value computed from other fields | `setValue` in an effect; keep the wrapper |
| control without a wrapper | new shared Ark component first |

## Execution Steps

1. Search `shared/components` and `shared/components/form` for the control.
2. Model the screen's values with `useForm` and read them with `useWatch`.
3. Replace any raw tag with the wrapper; keep labels in i18n keys.
4. Check: `grep -rnE "<(input|select|textarea|label|option)\b" frontend/src --include=*.tsx` finds only shared primitives.
5. Assert names with `getByRole(..., { name })`; extend `shared/components/form/accessibility.test.tsx` for a new wrapper.
6. Run `yarn lint`, `yarn test` and `tsc -b` in `frontend/`.

## Output Contract

Report the wrappers used, any new shared component, and the grep result from step 4.

## References

- `frontend/src/shared/components/form/FormInput.tsx` — field wrapper pattern.
- `frontend/src/modules/cash-register/components/CashMovementForm.tsx` — form built only from wrappers.
- `.agents/skills/create-react-component/SKILL.md`
