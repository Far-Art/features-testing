# IMS Table Implementation Guide

`ims-table` gives a native `table` and an `ims-grid` one look, and with
`imsTableInteractive` one keyboard model and one pair of row outputs. Treat the
behavior documented here as part of the component contract unless a requested
change explicitly replaces it.

## File Map

| File | Purpose |
| --- | --- |
| `ims-table.directive.ts` | `ImsTableDirective` on `table[ims-table]` and `ims-grid[ims-table]`: the host class, roles, tab stops, selection, keyboard navigation, virtual-viewport support. |
| `ims-table-row.directive.ts` | `ImsTableRowDirective` on `tr[ims-table-row]` and `ims-grid-row[ims-table-row]`: `rowClick`, `rowDblclick`, the selected mark, the disabled state, click filtering, Enter and Space. |
| `ims-table-min-rows.ts` | Measures the room `imsTableMinRows` keeps. |
| `ims-table.tokens.ts` | `IMS_TABLE_CONTEXT`, and the contracts between the table, its rows, and `ims-grid`. |
| `index.ts` | Public API barrel. |
| `ims-table.directive.spec.ts` | Specs for both directives, on both hosts, with and without a virtual viewport. |
| `src/styles/ims-table.scss` | All presentation. Global, loaded from `src/styles.scss`. |
| `src/app/pages/table-demo/` | Live examples, routed at `/table`. |

The host class is `.ims-table-new`, not `.ims-table`: that name belongs to an
existing table style this one lives beside. Nothing in this component or its
stylesheet touches `.ims-table`. A table that adopts the directive should drop
the old class, or both styles apply.

## Basic Usage

```html
<table ims-table>
    <thead>
        <tr><th>מספר פוליסה</th><th class="ims-table-new__cell--numeric">פרמיה</th></tr>
    </thead>
    <tbody>
        @for (policy of policies; track policy.id) {
            <tr><td>{{ policy.number }}</td><td class="ims-table-new__cell--numeric">{{ policy.premium }}</td></tr>
        }
    </tbody>
</table>
```

```html
<ims-grid ims-table>
    <ims-grid-header>
        <ims-grid-cell>מספר פוליסה</ims-grid-cell>
        <ims-grid-cell class="ims-table-new__cell--numeric">פרמיה</ims-grid-cell>
    </ims-grid-header>
    @for (policy of policies; track policy.id) {
        <ims-grid-row>
            <ims-grid-cell>{{ policy.number }}</ims-grid-cell>
            <ims-grid-cell class="ims-table-new__cell--numeric">{{ policy.premium }}</ims-grid-cell>
        </ims-grid-row>
    }
</ims-grid>
```

## Variations

```html
<table ims-table imsTableVariation="dark">…</table>
<ims-grid ims-table [imsTableVariation]="look()">…</ims-grid>
```

| `imsTableVariation` | Look |
| --- | --- |
| `default` | Grey header and footer bands. |
| `dark` | Solid brand header with white text, pale blue footer, blue-tinted stripes. |
| `dark-gradient` | `dark`, with the header brightening to blue toward the last column. |
| `light` | Pale blue header, a paler footer, and a blue frame. |

The gradient follows the writing direction: it starts at the first column in
Hebrew too. All three also differ from `default` in three ways:

- Lines between rows are lighter, and the frame is slightly firmer.
- A hovered row is tinted with its own `--ims-table-row-accent` rather than grey.
- `.ims-table-new__cell--numeric` lines up on the right in both writing
  directions, so decimals meet. `default` uses the end edge, which in Hebrew is
  the left. A sort header with `arrowPosition="before"` moves its arrow to the
  label's other side there, so the label stays above its numbers.

A variation only repoints the slots below, at zero specificity, so a rule on the
table still overrides any of them. To add one: a value in `ImsTableVariation`, a
class binding on the directive, its class in `$variations` in `ims-table.scss`
for what they all share, and a `:where()` block there for its own slots.

## Zebra

```html
<table ims-table imsTableZebra>…</table>
<ims-grid ims-table [imsTableZebra]="striped()">…</ims-grid>
```

`imsTableZebra` (off by default) stripes every second body row. The stripe is a
translucent layer like hover and selection, drawn beneath both, so it shows on
a recolored or preset row too, and a hovered stripe still darkens. Rows are
counted among their siblings, the header not included.

Inside a virtual viewport, rows stripe by the item index bound to
`[ims-table-row]`, not by their place among the rendered elements, which moves
as the window scrolls. Without a bound index, virtual rows are not striped.

## Footer

A closing row, such as totals: `tfoot` on a native table, `ims-grid-footer` on
a grid. It takes the header's band and weight and pins to the bottom of the
scrollport, so totals stay in view beside the rows they sum. It is a summary,
not a row of the list: no hover, selection, focus or keyboard stop.

```html
<tfoot>
    <tr>
        <th scope="row" colspan="4">סה״כ</th>
        <td class="ims-table-new__cell--numeric">{{ total }}</td>
    </tr>
</tfoot>
```

```html
<ims-grid-footer>
    <ims-grid-cell span="1 / 4">סה״כ</ims-grid-cell>
    <ims-grid-cell span="4 / 5" class="ims-table-new__cell--numeric">{{ total }}</ims-grid-cell>
</ims-grid-footer>
```

In a grid, a cell after a spanning cell needs its own `span`: cells are placed
by their position in the row, not after the span before them.

A native table needs its rows in `thead`, `tbody` or `tfoot`; the stylesheet
uses child combinators so a plain table nested in a cell keeps its own look.
An `ims-grid` without `ims-table` stays a bare layout grid, as forms use it.

## Interactive Rows

```html
<table ims-table imsTableInteractive>
    <tbody>
        @for (policy of policies; track policy.id) {
            <tr
                ims-table-row
                [class.ims-active]="policy.id === openId()"
                (rowDblclick)="open(policy)"
            >…</tr>
        }
    </tbody>
</table>
```

`imsTableInteractive` turns on, together: the pointer cursor, row focus,
the keyboard, selection, and the two outputs. Without it rows are static and the outputs never fire, so
a table cannot answer the mouse while ignoring the keyboard.

Only rows that carry `ims-table-row` take part. A row without it — an
empty-state row, a group heading — is passed over by the keyboard.

### Selection

A click or Space on a row selects it, with nothing to bind. The row gets
`ims-selected` and `aria-selected="true"`, the row selected before loses them,
and then `rowClick` fires. One row is selected at a time. Clicking it again
keeps it selected, since a double-click emits `rowClick` twice. Arrow keys move
focus, not the selection.

Bind the selection when the page has to read it, preselect a row, or clear it:

```html
<table ims-table imsTableInteractive [(imsTableSelected)]="selectedId">
    …
    <tr ims-table-row [imsTableRowValue]="policy.id">…</tr>
```

- `imsTableSelected` holds the `imsTableRowValue` of the selected row. It is
  already updated when `rowClick` fires. Set it to `null` to clear.
- Give every row a value. A clicked row without one, or with `null`, is still
  marked, but `imsTableSelected` is `null` then and cannot clear the mark.
- Values are compared with `===`. Use an id rather than the item, so the
  selection survives a reload that builds new objects.

What the selection stays with:

| Rows | Stays with |
| --- | --- |
| With `imsTableRowValue` | The value, through sorting, reloading and scrolling, and while no row shows it. |
| Without, in `@for` | The row element, so the item `track` keeps it for. |
| Without, in a virtual viewport | The bound item index. Bind values if the items can be sorted or filtered. |

A row whose template binds `[attr.aria-selected]` is left to that binding: a
click emits `rowClick` and marks nothing. Bind it to a boolean on every row to
run a selection of your own, such as several rows at once. Do not bind it
together with `imsTableRowValue`.

Without `imsTableInteractive` nothing is marked, and a bound
`imsTableSelected` is left alone.

### Disabled

```html
<table ims-table imsTableInteractive [imsTableDisabled]="saving()">
    …
    <tr ims-table-row [imsTableRowDisabled]="policy.cancelled">…</tr>
```

`imsTableRowDisabled` disables one row, `imsTableDisabled` all of them. A
disabled row:

- is painted with `--ims-table-disabled-fill` and `--ims-table-disabled-color`,
  over its own fill or preset, and does not answer hover. This works in a table
  that is not interactive too.
- cannot be focused or selected, and emits neither `rowClick` nor `rowDblclick`.
- is passed over by the keyboard: a key that would land on it goes on to the next
  row in the same direction, or stays when there is none. A disabled first row is
  not the tab stop either.
- gets `aria-disabled="true"`. So does an interactive table disabled as a whole.

What disabling leaves alone:

- **The selection.** A selected row that becomes disabled stays selected, in grey,
  and `imsTableSelected` can still select a disabled row. Clear it in the page if
  the row should no longer count.
- **Controls in the row.** Disable a button or an input in the cell itself. One
  left enabled can be clicked, and stays in the tab order so the keyboard can
  reach it too.
- **The header.** Sort headers still sort.
- **Rows nested inside the row**, which have an `imsTableRowDisabled` of their own.

A row disabled while it has focus hands it to the nearest enabled row. With the
whole table disabled there is none, and focus is lost.

A row without `ims-table-row` has no `imsTableRowDisabled`, but `imsTableDisabled`
paints it as well. In a virtual viewport, a row off screen is known to be disabled
only once it renders, so the keyboard scrolls to it first and then goes on.

### Why outputs, not native events

Native `click` and `dblclick` on a row do not cover:

- Enter and Space on a focused row, which fire neither.
- A click on a button, link, input, label or other control in a cell, which
  bubbles to the row. It belongs to the control.
- A drag that selects cell text, which ends in a `click`.
- A click in a nested row, which also reaches its parent.

`rowClick` and `rowDblclick` filter all four. They emit the triggering
`MouseEvent | KeyboardEvent`, so modifier keys can be read. The row's data
comes from the template, as in `open(policy)`.

A double-click emits `rowClick`, `rowClick`, then `rowDblclick`, in the order
the browser fires them. `rowClick` is not delayed to wait for a second click,
so a handler should do what is harmless twice, not toggle. The second press of a
double-click is cancelled so it does not highlight a word; a drag from a single
press still selects text.

### Keyboard

| Key | Effect |
| --- | --- |
| Tab | Enters the table at the active row: the last focused, else the first selected, else the first. Never a disabled one. |
| Tab again | The active row's own controls, then out of the table. |
| ↑ / ↓ | Previous or next row that is not [disabled](#disabled). Stops at either end. |
| Home / End | First or last row. |
| PageUp / PageDown | One visible page of rows. |
| Space | Selects the row, then `rowClick` |
| Enter | `rowDblclick` |
| Ctrl+Enter / Cmd+Enter | Nothing. The key is left to whatever surrounds the table. |

The table is one tab stop. The active row has `tabindex="0"`, every other row
`-1`. Controls inside rows other than the active one are taken out of the tab
order (`tabindex="-1"`, the original value kept in `data-ims-table-tabindex`
and restored when their row becomes active). They stay clickable, and clicking
one makes its row active. A control that appears in a row later is caught by a
`MutationObserver`.

Keys pressed in a control inside a row belong to that control: the arrows move
an input's caret, Space toggles a checkbox. A grid of form fields should
therefore stay non-interactive.

### Roles

| Host | Not interactive | Interactive |
| --- | --- | --- |
| `table` | its native table role | `grid` |
| `ims-grid` | `table`; rows `row`; cells `cell`; header cells `columnheader` | `grid`; cells `gridcell` |
| `ims-grid` without `ims-table` | none | — |

`ImsGrid` reads an `ims-table` on its own host and passes the semantics down
through `IMS_GRID_CONTEXT`; each row and cell takes them from its nearest grid.

## Nested Rows

`ims-tree-rows` adds rows that expand and collapse, to any depth, inside an
`<ims-grid ims-table>`. See `../ims-tree-rows/README.md`.

## Pagination

Put an `ims-pagination` after the table, on either host, and cut the rows with
the `imsPage` pipe. See `../ims-pagination/README.md`. Use it or a virtual
viewport for a table, not both.

### Keeping the height

```html
<ims-grid ims-table [imsTableMinRows]="pageSize()">…</ims-grid>
```

`imsTableMinRows` keeps room for that many rows when the table shows fewer, so
nothing below it moves on a short last page, under a filter, or before the
first rows load.

- A table without the input, or with `0`, is only as tall as its rows.
- With no value, `<ims-grid ims-table imsTableMinRows>`, it is `10`, the default
  page size of `ims-pagination` (`IMS_PAGINATION_DEFAULT_PAGE_SIZE`). So it is
  when bound to `null` or `undefined`.
- Bind the page size when it is another, as above.
- The room is inside the frame, below the rows and above a footer. It is drawn
  by the stylesheet, not with empty rows, so it is not striped, counted, focused
  or announced.
- A missing row counts as tall as the average of those showing, or
  `--ims-table-row-height` before there are any. With rows of different heights
  the result is close rather than exact.
- In `ims-tree-rows` only top-level rows count, and an expandable row counts as
  one, without its body. Opening one still makes the table taller.
- It has no effect with a virtual viewport.

## Virtual Scrolling

```html
<ims-grid ims-table imsTableInteractive>
    <ims-grid-header>…</ims-grid-header>
    <cdk-virtual-scroll-viewport itemSize="32">
        <ims-grid-row
            [ims-table-row]="i"
            *cdkVirtualFor="let policy of policies; let i = index"
        >…</ims-grid-row>
    </cdk-virtual-scroll-viewport>
</ims-grid>
```

Supported inside an `ims-grid`. The active row is tracked by item index, since
CDK recycles row elements. Moving past the rendered window scrolls the viewport
by the least amount that brings the row into view, calls
`checkViewportSize()` so the new window is computed now rather than on the next
scroll event, and focuses the row on the first render that shows it.

Bind the item index to the attribute, as above. It is how the table knows which
item a recycled element is showing at every moment, including the one between
CDK moving its range and the rows re-rendering. Without it the table counts
from the start of the rendered range and warns once in development.

Every item in the viewport must be exactly one `ims-table-row`, which a
fixed-size viewport needs anyway. The host gets `aria-rowcount` and each
rendered row, header and footer `aria-rowindex`, so assistive technology knows
where a row sits in the whole list. `itemSize` should match `--ims-table-row-height` (32px by
default).

The viewport's scrollbar makes its rows narrower than the header and footer.
`ims-grid` measures it and adds its width to its own end rail
(`--ims-grid-scrollbar-gutter`), so the columns line up with and without a
scrollbar, and the header band still reaches the frame.

Give every column a `width` or a `minWidth` here, as a length, a percentage or,
for `width`, an `fr`. The rows cannot share the header's columns through
`subgrid`, so a column sized by its content is measured twice, from the header's
text and from the rendered rows' text, and the two do not line up. That is any
column with neither, one with only a `maxWidth` such as `50%`, and one that uses
`max-content`. `imsTextTruncate` does not help: cut text still counts at its full
length.

The grid writes its columns to two custom properties, which differ only in that
scrollbar. Read them when debugging, but don't set them:

| Property | Lays out | Scrollbar |
| --- | --- | --- |
| `--ims-grid-template` | The rows in the viewport | Not in it: it is already out of their width. |
| `--ims-grid-host-template` | The grid itself, and through `subgrid` its header, footer and any rows outside the viewport | Added to the end rail and taken out of percentages, so `50%` is as wide as in the rows. |

Without a scrollbar both give the same columns. A `columnTemplate` of your own
goes into both. Keep the structure of the generated one: the start rail, the
columns with a `var(--ims-grid-column-gap)` track between them, and
`var(--ims-grid-offset-end)` last, which is where the scrollbar is added.

## Colors

All colors are custom properties. Each one inherits unless noted, so it can be
set on the table, on a row, or above the table, and the defaults sit at zero specificity
so any rule on the table wins.

| Variable | Default | Paints |
| --- | --- | --- |
| `--ims-table-row-fill` | `--ims-color-surface-panel` | Row background |
| `--ims-table-row-color` | `--ims-color-on-surface` | Row text |
| `--ims-table-row-accent` | `--ims-color-interactive` | Selection bar, selected, active and focused tints, focus lines |
| `--ims-table-hover-layer` | neutral-600 at 7% | Hover layer |
| `--ims-table-stripe-layer` | neutral-600 at 4% | Stripe layer of an `imsTableZebra` table |
| `--ims-table-disabled-fill` | `--ims-color-surface-subtle` | Background of a disabled row |
| `--ims-table-disabled-color` | `--ims-color-on-surface-disabled` | Text, selected tint and selection bar of a disabled row, and the footer text of a disabled table |
| `--ims-table-header-fill` | `--ims-color-surface-subtle` | Header band. A color or a gradient. |
| `--ims-table-header-cell-fill` | none | One header cell's own background, over the band. A color or a gradient. Not inherited. |
| `--ims-table-header-color` | `--ims-color-on-surface` | Header text |
| `--ims-table-header-sorted-color` | `--ims-color-interactive-strong` | Text of the sorted column's header |
| `--ims-table-header-line` | `--ims-table-separator` | Line under the header |
| `--ims-table-footer-fill` | `--ims-table-header-fill` | Footer band. A color or a gradient. |
| `--ims-table-footer-color` | `--ims-table-header-color` | Footer text |
| `--ims-table-footer-line` | `--ims-table-separator` | Line above the footer |
| `--ims-table-border` | `--ims-color-border-subtle` | Frame |
| `--ims-table-separator` | `--ims-color-border-subtle` | Line under each row and the header |
| `--ims-table-cell-fill` | transparent | One cell's own fill. Not inherited. |

Hover, selected and active are translucent layers painted over the row's fill,
not replacements for it. One variable recolors a row, and the states still show
on it:

```html
<tr ims-table-row [style.--ims-table-row-fill]="policy.overdue ? '#FFE0B2' : null">
```

```scss
.overdue-row {
    --ims-table-row-fill: var(--ims-color-warning-100);
    // Optional: select it in its own hue rather than blue over orange.
    --ims-table-row-accent: var(--ims-color-warning-600);
}
```

Presets repoint the fill and the accent from the status tokens:
`ims-success`, `ims-warning`, `ims-danger`. There is no `info`: its
fill is the blue a selected row is tinted with.

A cell fill is painted above its row, so a highlighted cell does not show the
row's hover or selected tint. The selection bar still does.

### Header backgrounds

`--ims-table-header-fill` paints the whole header, and
`--ims-table-header-cell-fill` one header cell, over it. Both take any CSS
background, gradients included, on a native table and on an `ims-grid`:

```html
<ims-grid ims-table style="--ims-table-header-fill: linear-gradient(to left, #001A70, #1057C8)">…</ims-grid>

<th [style.--ims-table-header-cell-fill]="highlighted() ? '#FFE0B2' : null">פרמיה</th>
<ims-grid-cell style="--ims-table-header-cell-fill: linear-gradient(to left, #FFE0B2, #FFF3E0)">פרמיה</ims-grid-cell>
```

- A gradient on the table runs once across the row, because the band is painted
  on the `thead` or `ims-grid-header` rather than on each cell. The footer
  follows it unless `--ims-table-footer-fill` is set.
- CSS gradients have no writing-direction keyword: in a right-to-left table,
  `to left` starts at the first column.
- On a dark background set `--ims-table-header-color` in the same place, and
  `--ims-table-header-sorted-color` if the column sorts.
- A translucent cell fill shows the band beneath it, never the rows scrolling
  under the header.

## Row States

| State | Hook | Look |
| --- | --- | --- |
| Hover | `:hover` | `--ims-table-hover-layer`, on every row as a reading aid |
| Selected | `aria-selected="true"` or `.ims-selected`; a clicked row gets both | Accent at 10%, plus a 3px bar on the start edge |
| Active | `.ims-active` | Accent at 20%, no bar. Emphasis the call site asks for, with no ARIA meaning. |
| Disabled | `imsTableRowDisabled`, or `imsTableDisabled` for every row | Grey fill and text, no hover or focus. A selected row keeps its tint and bar, in grey. |
| Focused | `:focus-visible` | Accent at 8%, a 1px accent line along the top and bottom edges, and a 3px bar half the row's height. On a selected or active row the tints add up, and a selected row keeps its full bar. |

Selected and active together take the stronger tint and the bar.
`aria-selected` belongs on rows of an interactive table, whose role is `grid`.

A template can write `.ims-selected` too, to mark a row in a table that is not
interactive:

```html
<ims-grid-row [class.ims-selected]="policy.id === markedId">…</ims-grid-row>
```

It looks the same as `aria-selected="true"` but announces nothing to assistive
technology. In an interactive table leave the class to the table: a
`[class.ims-selected]` in the template wins over the table's own. To choose the
selected row there, use [`imsTableSelected`](#selection).

## Layout

| Variable | Default | Purpose |
| --- | --- | --- |
| `--ims-table-row-height` | `--field-height` + 6px (32px) | Minimum row height. Room for an input and its focus halo. |
| `--ims-table-cell-padding-block` | `0.1875rem` | Keeps a control's focus halo inside the cell's clip. |
| `--ims-table-cell-padding-inline` | `0.625rem` | |
| `--ims-table-numeric-align` | `end` | Edge numeric cells line up on: `end` or `right`. |
| `--ims-table-radius` | `0.5rem` | Frame radius. |
| `--ims-table-sticky-offset` | `--ims-sticky-offset-top`, or `0px` where that is unset | How far below the scrollport's top the header pins. |
| `--ims-table-sticky-offset-end` | `0px` | How far above the scrollport's bottom the footer pins. |

In an `ims-grid`, cells pad themselves and the column gutter is `0`. An
explicit `columnGap` on the grid is still written inline and adds to the
padding. A header cell with only a `minWidth` grows into the leftover width, as
with `maxWidth="1fr"`; `maxWidth="max-content"` stops it at its content. When
none of its columns can grow — all fixed widths, or `minmax(…, max-content)` —
the end rail takes the leftover width, so rows, the header band and the
separators still reach the frame. `.ims-table-new__cell--numeric` lines digits up with `tabular-nums`
on the end edge, in a header cell too, sort header included.

`minWidth` and `maxWidth` also bound a `width`, and as in CSS the minimum wins
over a smaller maximum. `width="1fr" maxWidth="50%"` shares the leftover width
with the other `fr` columns until the column reaches half the grid; the others
then take what it leaves. A percentage is of the grid's width, less the
scrollbar of a virtual viewport in it. The share is approximate, though never
past the maximum, beside both another `fr` column and one sized by its content,
or with more than three other `fr` columns that have a maximum, or a minimum.

A control in an `ims-grid` cell fills its column unless it has a width of its
own, and its column never gets narrower than the control's minimum width. A
table holding one is never narrower than its columns' minimums either: it
overflows its container, which should scroll it, rather than cutting columns off
at its frame. Its text columns then stop at their longest word, as a native
table's do.

An `ims-grid-header` with nothing in it takes no space: no band, no line and no
row gap. Its cells can still be there to size the columns, with `width`,
`minWidth` or `maxWidth`. It comes back as soon as a cell gets text or an
element, such as an icon or a sort header. Whitespace counts as text, so write a
title that can be blank with no space around it:
`<ims-grid-cell>{{ title }}</ims-grid-cell>`.

The header and footer are sticky. The table clips with `overflow: clip`, not
`hidden`, so they pin to whatever scrolls around the table — the page
included, where a footer sits at the window's bottom edge while the table's
top is in view.
