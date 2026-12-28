# IMS Datepicker Implementation Guide

This document describes the current `ims-datepicker` implementation for future
maintenance and AI-assisted changes. Treat the behavior documented here as part
of the component contract unless a requested change explicitly replaces it.

## File Map

- `ims-datepicker.ts`: component state, forms integration, validation,
  navigation, selection, and focus management.
- `ims-datepicker.html`: input field, CDK overlay, header controls, shortcuts,
  and the day/month/year grids.
- `ims-datepicker.types.ts`: public types, default formats, configuration token,
  and `provideImsDatepickerConfig`.
- `ims-datepicker.parser.ts`: adapter-neutral parser contract, default parser,
  injection token, and `provideImsDatepickerParser`.
- `ims-datepicker.utils.ts`: value conversion for Luxon, native Date, and
  milliseconds, plus normalization, parsing, formatting, and date comparison
  helpers.
- `ims-datepicker.spec.ts`: component, forms, navigation, and focus tests.
- `ims-datepicker.utils.spec.ts`: parsing and normalization tests.
- `index.ts`: public exports.
- `src/styles/ims-datepicker.scss`: global datepicker styles and view-transition
  animations.
- `src/app/pages/datepicker-demo`: working examples.

The component is standalone, uses `ChangeDetectionStrategy.OnPush`, and depends
on Angular CDK overlay, focus trapping, directionality, and Angular forms.

## Basic Usage

```ts
import {Component} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {DateTime} from 'luxon';
import {
    ImsDatepicker,
    ImsDatepickerValue
} from './components/ims-datepicker';

@Component({
    imports: [ReactiveFormsModule, ImsDatepicker],
    template: `
        <ims-datepicker
            ariaLabel="Choose a date"
            valueType="luxon"
            [formControl]="date"
        />
    `
})
export class Example {
    readonly date = new FormControl<ImsDatepickerValue>(
        DateTime.utc(2026, 6, 7)
    );
}
```

Month-only selection:

```html
<ims-datepicker
    format="MM/yyyy"
    monthDay="end"
    valueType="millis"
    [formControl]="month"
/>
```

Global configuration:

```ts
provideImsDatepickerConfig({
    rangeMin: Date.UTC(1900, 0, 1),
    rangeMax: Date.UTC(2200, 11, 31),
    locale: 'he',
    zone: 'Asia/Jerusalem',
    firstDayOfWeek: 7,
    valueType: 'date',
    labels: {
        today: 'Today'
    }
})
```

The global stylesheet must include:

```scss
@use './styles/ims-datepicker';
```

Invalid date text and the component's min, max, and filter errors are displayed
by its internal `ims-error-popover`. Applying `ims-error-popover` explicitly to
the component host replaces the internal instance and reads the complete bound
Angular control error object:

```html
<ims-datepicker
    ims-error-popover
    [formControl]="date"
/>
```

Only one error popover is active at a time. The external instance owns local
mapper, duration, position, and disabled inputs.

## Public Inputs

| Input | Type | Default | Purpose |
| --- | --- | --- | --- |
| `format` | `'dd/MM/yyyy' \| 'MM/yyyy'` | `'dd/MM/yyyy'` | Selection precision, not only display formatting. |
| `min` | `ImsDatepickerValue` | `null` | Instance minimum. It can tighten but not relax the global minimum. |
| `max` | `ImsDatepickerValue` | `null` | Instance maximum. It can tighten but not relax the global maximum. |
| `dateFilter` | `(date: DateTime) => boolean` | `null` | Instance filter combined with the global filter using logical AND. |
| `valueType` | `'luxon' \| 'date' \| 'millis' \| null` | `null` | Output type. When omitted, the global `valueType` applies, then `'millis'`. |
| `monthDay` | `'start' \| 'end'` | `'start'` | Canonical day used for month-only values. |
| `formats` | `PartialImsDatepickerFormats \| null` | `null` | Instance parsing and display format overrides. |
| `locale` | `string \| null` | `null` | Instance locale override. |
| `zone` | `string \| null` | `null` | Zone used to interpret millisecond inputs and calculate today. |
| `firstDayOfWeek` | `1 \| 7 \| null` | `null` | Monday or Sunday grid start. |
| `labels` | `PartialImsDatepickerLabels \| null` | `null` | Instance text and accessible-label translations. |
| `showWeekNumbers` | `boolean` | `false` | Shows informational ISO week numbers in the day view. |
| `placeholder` | `string \| null` | `null` | Input placeholder override. |
| `ariaLabel` | `string \| null` | `null` | Accessible input label. |
| `ariaLabelledby` | `string \| null` | `null` | ID reference for an external input label. |
| `id` | `string \| null` | `null` | Inherited from `BasicValueAccessor`; forwarded to the native input. |
| `disabled` | `boolean` | `false` | Inherited from `BasicValueAccessor`; combined with form disabled state. |

The component also consumes the nearest `ReadonlyDirective` provider. Applying
`[ims-readonly]` to the datepicker or an ancestor prevents text editing, disables
the calendar trigger, and blocks value changes while preserving a readable,
enabled-like value style. An open overlay closes when readonly becomes active.

The component supports reactive forms, template-driven forms, and direct value
binding through the inherited value model.

## Supported Value Types

`ImsDatepicker` accepts Luxon `DateTime`, native `Date`, and epoch milliseconds
out of the box, with no adapter directive or provider. It emits epoch
milliseconds unless `valueType` asks for a `DateTime` or a `Date`.

```ts
type ImsDatepickerValue<TDate extends DateTime | Date = DateTime | Date> =
    | TDate
    | number
    | null
    | undefined;
```

`ImsDatepickerLuxonValue` and `ImsDatepickerDateValue` narrow the object kind for
typed form controls.

Accepted Angular form values, direct values, and `min`/`max` constraints are:

| Value | Meaning |
| --- | --- |
| Luxon `DateTime` | A valid `DateTime`, read by its calendar date in its own zone. |
| `Date` | A valid native `Date`, read by its UTC calendar fields. |
| `number` | A finite epoch-millisecond instant interpreted in the configured `zone`. |
| `null` | An explicitly empty value. |
| `undefined` | An unset value; treated as empty. |

The component never writes a string to the Angular form. Text entered in the
native input is parsed and then emitted as a `DateTime`, `Date`, `number`, or
`null`. The `format` input controls full-date versus month-only precision; it
does not change the value's TypeScript type.

Output is controlled by `valueType`:

| `valueType` | Committed output |
| --- | --- |
| `'luxon'` | A Luxon `DateTime` at UTC midnight, in the UTC zone. |
| `'date'` | A native `Date` at UTC midnight. |
| `'millis'` | An epoch-millisecond `number` for UTC midnight. |
| `null` or omitted | The global `valueType`, or `'millis'` when that is unset too. |

Internally, all date calculations use date-only `Date` values at UTC midnight.

### Millisecond values

Numeric values are interpreted as instants in `zone`, then reduced to their
calendar year, month, and day.

Numeric outputs are always serialized at UTC midnight with
`toUtcEpochMillis`. The interpretation zone and output serialization zone are
intentionally different:

- Input number -> interpret in configured zone.
- Output number -> UTC midnight for the selected plain date.

Do not replace UTC date construction with local-time construction without
explicitly changing the component contract.

### Output type precedence

1. The instance `valueType` input.
2. The global `ImsDatepickerConfig.valueType`.
3. `'millis'`.

The kind of value a control receives never changes what it emits: a control
holding a `Date` emits milliseconds until `valueType="date"` is set.

### Date filters

Global and instance `dateFilter` predicates always receive a Luxon `DateTime` at
UTC midnight, whatever `valueType` the datepicker emits, so one global filter
works for every instance.

## Precision

### Full date: `dd/MM/yyyy`

- Opens in the day view.
- Selecting a day commits the value and closes the overlay.
- Month and year views are intermediate navigation views.

### Month only: `MM/yyyy`

- Opens in the month view.
- Selecting a month commits the value and closes the overlay.
- `monthDay="start"` stores the first day of the month.
- `monthDay="end"` stores the final day of the month.
- The view cycle excludes the day view.

Precision affects parsing, normalization, validation, selection, and emitted
values. It is not equivalent to changing only `formats.display`.

## Configuration Precedence

Instance settings override global settings, except constraints cannot become
less strict:

1. Instance locale/zone/value type/first day/formats.
2. Global `IMS_DATEPICKER_CONFIG`.
3. Built-in defaults.

Range and filter behavior is stricter:

- Effective minimum is the later of application `rangeMin` and instance `min`.
- Effective maximum is the earlier of application `rangeMax` and instance `max`.
- A date must pass both the global and instance filters.
- Built-in fallback range is `1900-01-01` through `2200-12-31`.

An instance must never enable a date rejected by global configuration.

## Parsing And Formatting

Input is numeric only. Progressive input allows digits and the separators:

- `/`
- `-`
- `.`
- whitespace

Month or weekday names are not parsed.

Configured parsing formats are tried first. Supported parse tokens are:

- `yyyy`
- `yy`
- `MM`
- `M`
- `dd`
- `d`

If no configured format matches, shorthand coercion is attempted. Examples for
full-date precision include:

- `5` -> day 5 in the current month and year.
- `2028` -> current month/day in year 2028, clamping the day if necessary.
- `5/2` -> 5 February in the current year.
- `5/2/2028` -> 5 February 2028.
- Compact six- and eight-digit date forms are also supported.

Typed text is committed on blur, on Enter (Ctrl+Enter included, so a submit it
triggers reads the typed date), or when the calendar opens, and only
when it was edited since the last commit. Focusing and leaving the field without
typing leaves the form value, its dirty state, and `dateChange` untouched.

Invalid text is retained in the input and creates the `imsDatepickerParse`
validation error. It is not committed again until it is edited. Committed valid
values are reformatted using the configured display format.

Display formatting additionally supports localized month and weekday tokens:
`LLLL`, `LLL`, `MMMM`, `MMM`, `cccc`, `ccc`, `EEEE`, and `EEE`.

## Injectable Date Parser

Every datepicker injects `IMS_DATEPICKER_PARSER`. A parser is synchronous and
returns either the parsed calendar date as UTC-midnight epoch milliseconds or
`null`. It must not return a `Date`, a Luxon `DateTime`, or another
library-specific value. The datepicker converts the returned milliseconds into
its output value type.

```ts
interface ImsDatepickerParser {
    parse(
        text: string,
        options: ImsDatepickerParserOptions
    ): number | null;
}
```

Register a custom parser at application or feature scope:

```ts
import {Injectable} from '@angular/core';
import {
    ImsDatepickerParser,
    ImsDatepickerParserOptions,
    provideImsDatepickerParser
} from './components/ims-datepicker';

@Injectable()
class IsoDatepickerParser implements ImsDatepickerParser {
    parse(text: string, options: ImsDatepickerParserOptions): number | null {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
        if (!match || options.precision !== 'dd/MM/yyyy') return null;

        const value = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        const date = new Date(value);
        return date.getUTCFullYear() === Number(match[1])
            && date.getUTCMonth() === Number(match[2]) - 1
            && date.getUTCDate() === Number(match[3])
            ? value
            : null;
    }
}

provideImsDatepickerParser(IsoDatepickerParser)
```

`ImsDatepickerParserOptions` provides `precision`, `monthDay`, the effective
formats, locale, and interpretation zone. Providing the parser in a nested
injector customizes only datepickers under that injector; an application-level
provider affects every datepicker.

## Validation

The component provides both `NG_VALUE_ACCESSOR` and `NG_VALIDATORS`.

Possible validation errors:

```ts
{imsDatepickerParse: {text: string}}
{imsDatepickerMin: {
    min: value,
    actual: value,
    minFormatted: string,
    actualFormatted: string
}}
{imsDatepickerMax: {
    max: value,
    actual: value,
    maxFormatted: string,
    actualFormatted: string
}}
{imsDatepickerFilter: {actual: value}}
```

Empty values are valid. Invalid non-empty text is represented by the parse
error while the form value is set to `null`.

The raw range values retain the configured output type. The `*Formatted`
fields use the datepicker's effective `dateInput` or `monthInput` display format
and locale, making them suitable for error-mapper placeholders such as
`{minFormatted}` and `{maxFormatted}`.

The form validates every value it receives, so the validator change callback
runs only when the validation result changes without a new value: range,
filters (including signals a filter reads), precision, month boundary, formats,
or parse state. A committed value is validated once, and `valueChanges` emits
once per commit.

## State Model

Keep these concepts separate:

- `value`: committed Angular form value.
- `normalizedValue`: committed value converted to a date-only UTC `Date`.
- `rawText`: current text displayed in the input.
- `cursor`: active date used for calendar traversal.
- `calendarView`: current `day`, `month`, or `year` view.
- `selected`: cell matching the committed value.
- `active`: cell matching `cursor`; this is the roving-tabindex cell.
- `today`: actual current date in the configured interpretation zone.

The active cell can differ from the selected cell while the user traverses the
grid. Do not derive active state from the committed form value.

## Views And Navigation

### Day view

- Six rows of seven positions are generated.
- Dates outside the current month render as inert blank placeholders.
- Near header navigation moves one month.
- Far header navigation moves one year.

### Month view

- Twelve months render in a 3-column grid.
- Near navigation moves one year.
- Far navigation moves ten years.
- For full-date precision, selecting a month opens the day view.
- For month precision, selecting a month commits and closes.

### Year view

- Twenty-four years render in a 4-column grid.
- Near navigation moves 24 years.
- Far navigation moves 48 years.
- Selecting a year opens the month view.

Disabled dates, months, years, and navigation buttons are calculated from the
effective range and both filters. Calendar movement skips disabled cells.

## Keyboard And Focus Contract

The grids use the roving-tabindex pattern:

- Exactly one enabled active cell has `tabindex="0"`.
- Other cells have `tabindex="-1"`.
- Focusing a cell updates `cursor`.

Grid keys:

| Key | Behavior |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | Move one day, month, or year, respecting LTR/RTL direction. |
| `ArrowUp` / `ArrowDown` | Move one row: 7 days, 3 months, or 4 years. |
| `Home` / `End` | Move to the first/last item in the current period. |
| `PageUp` / `PageDown` | Move one month/year/page depending on the view. |
| `Alt+PageUp` / `Alt+PageDown` | Use the larger page step. |
| `Enter` / `Space` | Select the active cell. |
| `Ctrl+Enter` / `Cmd+Enter` | Nothing. The key is left to whatever surrounds the overlay. |
| `Escape` | Close the overlay and return focus to the text input. |

Arrow keys cross into the neighbouring month, year, or year page instead of
wrapping inside the displayed one. Disabled cells are skipped in the direction of
travel, and at the edge of the selectable range the cursor stays where it is.

Important focus behavior:

- Opening the overlay focuses the active grid cell.
- The focus scheduler retries for one additional animation frame after a view
  change before falling back to the header view button.
- Selecting a year focuses the active month after the month view renders.
- Selecting a month in full-date mode focuses the active day after the day view
  renders.
- Arrow keys pressed while any header button is focused are delegated to grid
  navigation and return focus to the active grid cell.
- Enter or Space on a header button performs the native button click and keeps
  focus on that header button.
- If a focused far-step button becomes disabled, focus moves to the same-direction
  near-step button. If that button is also disabled, or a focused near-step button
  becomes disabled, focus moves to the header view button.
- Clicking empty grid space or a blank day placeholder focuses the active cell,
  allowing immediate keyboard traversal.
- Clicking a real grid cell keeps its normal selection behavior.
- The CDK focus trap keeps focus inside the dialog while it is open.

When changing view rendering or transitions, preserve
`scheduleActiveCellFocus`, its retry, and `cancelActiveCellFocus`.

## Shortcuts

Header shortcuts are:

- Start of month, day view only.
- Today.
- End of month, day view only.

A shortcut moves the active cursor and focuses the resulting grid cell. It does
not commit the form value immediately. Disabled shortcuts cannot be activated.

## Weeks And Events

`showWeekNumbers` adds a non-interactive ISO week-number row-header column to
the day view. Week numbers are informational and do not affect focus,
selection, the form value, or overlay state.

Public interaction events are:

- `opened` and `closed` when the overlay state changes.
- `viewChanged` when day, month, or year view changes.
- `dateChange` when a user commits a value, including `null` for an emptied field.

All visible control text and generated navigation ARIA labels can be translated
globally through `ImsDatepickerConfig.labels` or per instance through `labels`.
The defaults, `IMS_DATEPICKER_DEFAULT_LABELS`, are Hebrew. Templates use
`{period}` and `{count}` placeholders where applicable.

## Accessibility

- The overlay is a modal dialog with `cdkTrapFocus`.
- Readonly state is exposed on the native input with `aria-readonly` and disables
  the calendar trigger.
- The text input is a `role="combobox"` with `aria-haspopup="dialog"`,
  `aria-expanded`, and `aria-controls` pointing at the open dialog. The calendar
  toggle carries the same popup attributes.
- Each calendar is a `role="grid"` whose cells are grouped in `role="row"`
  elements carrying `aria-rowindex`.
- Cells use `role="gridcell"`, `aria-colindex`, `aria-selected`, and disabled
  state.
- Today uses `aria-current="date"`.
- The dialog is labelled by the header view button.
- Day labels use the configurable localized `dayAriaLabel` format.
- Directionality comes from Angular CDK `Directionality`.
- Navigation icons and horizontal keyboard movement adapt to RTL.

## Styling

Styles are global because the CDK overlay panel is rendered outside the
component host. The field uses the shared `.ims-input` contract, the component
host uses `.ims-input-host`, and the visual field is marked with
`data-ims-main-control`. Component and overlay colors consume the shared
semantic `--ims-color-*` and `--ims-background-*` tokens directly.

The painted field is a wrapper around the native input rather than the input
itself, which is the second of the two shapes the shared contract supports. The
component's stylesheet therefore carries no state rules at all: hover — from
the field and from its label alike — the focus ring, invalid, disabled and
readonly are the contract's, reaching the wrapper as inherited tones from the
host. The component only declares its state in the shared vocabulary:
`ims-input--disabled` and `ims-input--readonly` on the field, and
`ims-input--invalid` on the host when typed text will not parse.

The host also uses the shared `.ims-input-action` layout. A declared host width
is the preferred width of the bordered date field; the separate calendar
button adds `--ims-input-action-size` plus `--ims-input-action-gap` when room is
available. In constrained containers the field shrinks so the complete control
stays within the available inline size. The calendar overlay and validation
popover remain anchored to the bordered field rather than the adjacent action.

The bordered field defaults to `--field-width-xs`, while the field and calendar
button use `--field-height`. A `10.5ch` floor on the host keeps a squeezed field
wide enough for a full date, so a narrow container overflows rather than clipping
the value. Apply one of the shared sizing utility classes to override the
preferred field width from consumer markup:

```html
<ims-datepicker class="field-m" [formControl]="date" />
<ims-datepicker class="field-stretch" [formControl]="fullWidthDate" />
```

The height token can also be overridden locally without changing the component:

```scss
.tall-datepicker {
    --field-height: 2rem;
}
```

Readonly mode adds `.ims-readonly` to the input host and keeps the native input
and toggle disabled while using the shared readable-disabled token overrides.
The field carries `.ims-input--readonly` because a `div` cannot be `:disabled`.

Cell state classes:

- `.ims-datepicker__cell--selected`: committed value, filled primary
  background.
- `.ims-datepicker__cell--active`: current traversal cursor.
- `.ims-datepicker__cell--today`: actual current date.

Focus uses the shared semantic focus-ring token and a CSS box shadow rather
than a pseudo-element. Combined today, selected, and focused states retain both
their inset indicator and the external focus ring.

An invalid field retunes `--ims-input-fill` together with its border, so its
hover fill uses the danger tone; the calendar button follows it by reading
`--ims-input-tone`, since it sits beside the painted field rather than inside
it. An open panel accents its field in the same way, and yields to an invalid
control so a rejected value keeps its danger tone while the calendar is up. The
header step buttons are `ims-button-icon`
buttons with `<ims-icon>` glyphs, kept quiet at rest through the
`--ims-button-*` variables.

Each grid row is a CSS subgrid of its grid, so the `role="row"` wrappers do not
change cell layout.

The text input renders dates left to right (`direction: ltr`) in both page
directions and aligns them with `text-align: end`. `end` resolves against the
input's own direction, so the text sits on the field's right edge in RTL and LTR
pages alike. The date text and placeholder are set at `0.86em` of the host's
font size, and the placeholder uses `--ims-color-on-surface-subtle`, a barely
visible neutral. The input pads only its right edge, where the text sits.

Sass nesting follows the repository rule: use nesting for descendants,
pseudo-classes, pseudo-elements, attributes, and state scopes only. Write full
class names for related classes and modifiers.

Grid navigation uses scoped View Transitions when available and falls back to a
normal synchronous update. Transition direction is reversed appropriately for
RTL.

## Safe Change Guide

When changing values or parsing:

1. Keep internal calculations on date-only UTC `Date` values.
2. Check both precision modes.
3. Check Luxon, native Date, and millisecond input and output.
4. Verify interpretation-zone and UTC-output behavior.
5. Update `ims-datepicker.utils.spec.ts`.

When changing views or selection:

1. Preserve the distinction between `cursor` and committed `value`.
2. Resolve candidates through range and filters.
3. Preserve month boundary behavior.
4. Ensure the next view has a valid active cell.
5. Update `ims-datepicker.spec.ts`.

When changing keyboard or focus behavior:

1. Test day, month, and year views.
2. Test both LTR and RTL assumptions.
3. Test header arrow delegation.
4. Test Enter/Space focus retention on header buttons.
5. Test focus after year-to-month and month-to-day changes.
6. Test empty grid-space clicks.
7. Avoid synchronous focus before Angular renders the new view.

When changing styling:

1. Test selected, active, today, disabled, and combined states.
2. Keep focus visible when active and selected are the same cell.
3. Remember that overlay styles and variables cannot rely on host inheritance.
4. Keep selectors compatible with the repository Sass nesting rules.

## Verification

Focused component and utility tests:

```bash
npx ng test --watch=false --include='src/app/components/ims-datepicker/**/*.spec.ts'
```

Production build:

```bash
npm run build:no-source
```
