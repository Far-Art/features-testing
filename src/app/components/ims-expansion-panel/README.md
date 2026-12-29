# IMS Expansion Panel Implementation Guide

`ims-expansion-panel` is a header that stays and a body that opens and closes
under it. It extends `CdkAccordionItem`, so an `ims-accordion` can group it (see
`../ims-accordion/README.md`). Only the toggle button at the header's start
opens and closes a panel — the header row itself is not clickable, so it can
hold controls of its own.

The same panel also serves as an expandable row: in an `ims-grid` an
`ims-grid-row` takes the header's place, and on a native table the panel is a
`tbody`.

It runs on Angular 18.2 / CDK 18.2 as well as on this repository's version; see
[Angular 18.2](#angular-182).

Treat the behavior documented here as part of the component contract unless a
requested change explicitly replaces it.

## Replacing an Older Version

The panel, the accordion, `ims-grid` and `imsExpandCollapseButton` use the same
selectors, classes, CSS variables, TypeScript names and file paths as the
application's older components of those names. So they replace the old ones and
cannot live beside them: port them together with every place that uses the old
components, and delete the old files and stylesheets.

## File Map

| File | Purpose |
| --- | --- |
| `ims-expansion-panel.ts` | `ImsExpansionPanel`, on `ims-expansion-panel` and `tbody[ims-expansion-panel]`. The state, the region, the grid and table modes. |
| `ims-expansion-panel-header.ts` | `ImsExpansionPanelHeader`: the top row, with a toggle at its start. |
| `ims-expansion-panel-body.ts` | `ImsExpansionPanelBody`: the content box that opens and closes. |
| `ims-expansion-panel-content.directive.ts` | `ImsExpansionPanelContent`, on `ng-template[imsExpansionPanelContent]`: body content rendered the first time the panel opens. |
| `ims-expansion-panel-toggle.ts` | `ImsExpansionPanelToggle`: the button, an `imsExpandCollapseButton` (see `../ims-expand-collapse-button/README.md`). Rendered by the header; placed by hand in a table row. |
| `ims-expansion-panel.tokens.ts` | `IMS_EXPANSION_PANEL` and `ImsExpansionPanelContext`, which connect the header, body and toggle to their panel. |
| `index.ts` | Public API barrel. |
| `src/styles/ims-expansion-panel.scss` | All presentation. Global, loaded from `src/styles.scss`. |
| `src/app/pages/expansion-panel-demo/` | Live examples, routed at `/expansion-panel`. |
| `src/app/shared/ims-virtual-scroll-autosize.directive.ts` | `imsVirtualScrollAutosize`, the virtual scroll strategy for rows that change height. |
| `src/app/components/ims-grid/ims-grid-row.ts` | Re-indexes a row's cells after a render, which cells projected through a panel's header need, and writes their indexes without `allowSignalWrites`. |

## Basic Usage

```html
<ims-expansion-panel>
    <ims-expansion-panel-header>
        <h3>פרטי פוליסה</h3>
        <ims-checkbox [formControl]="includeCancelled">כלול חיובים שבוטלו</ims-checkbox>
    </ims-expansion-panel-header>
    <ims-expansion-panel-body>
        <p>מספר פוליסה 41-220-8873.</p>
    </ims-expansion-panel-body>
</ims-expansion-panel>
```

Clicking the checkbox does not fold the panel; only the toggle at the header's
start does — the right edge in this RTL application.

State, from `CdkAccordionItem`:

```html
<ims-expansion-panel [(expanded)]="open" [disabled]="locked()" (opened)="load()">…</ims-expansion-panel>
```

```html
<ims-expansion-panel #notes="imsExpansionPanel">
    <ims-expansion-panel-header hideToggle>
        הערות
        <button type="button" ims-button (click)="notes.toggle()">
            {{ notes.isExpanded() ? 'הסתר' : 'הצג' }}
        </button>
    </ims-expansion-panel-header>
    <ims-expansion-panel-body>…</ims-expansion-panel-body>
</ims-expansion-panel>
```

## In an Accordion

`ims-accordion` is a component of its own, imported from `../ims-accordion`; its
README covers the behavior it gives any item. This section is about panels in it.

```html
<ims-accordion #accordion="imsAccordion" [multi]="multi()">
    <ims-expansion-panel>…</ims-expansion-panel>
    <ims-expansion-panel>…</ims-expansion-panel>
</ims-accordion>

<button type="button" ims-button (click)="accordion.closeAll()">סגור הכל</button>
```

Opening a panel closes the others unless `multi` is set. `openAll()` acts only
with `multi`; both skip disabled panels. A panel nested in another panel's body
belongs to no accordion.

The element form stacks its panels the way `mat-accordion` does:

- Closed panels sit tight, with no gap and one border between neighbours
  rather than two. Only the stack's outer corners are rounded.
- An open panel parts from the panels on both sides of it:
  `--ims-expansion-panel-spacing` (1rem) above it and below it, with all four
  of its corners rounded. A closed panel's corners never change: the panels
  beside an open one stay square, apart from the stack's outer corners.
- Every framed panel casts a low shadow, as `mat-expansion-panel` does. In the
  stack each panel covers the part of the shadow above it that falls on it, so
  closed panels read as one raised block, and an open panel, parted from them,
  shows its own shadow all round.
- The space is the neighbours' margin, not the open panel's own: the panel
  above holds the space under itself, the panel below holds the space above
  itself. Where there is no neighbour there is no space, so the first panel
  opens without moving down, and nothing is left under the last. Two open
  panels side by side are one spacing apart.
- A panel with a panel above it moves down by the spacing as it opens, as in
  `mat-accordion`, and its toggle moves with it, away from the pointer.
- The margins and the open panel's radius are transitioned with the body, so
  the stack parts as a panel opens and closes up as it closes. No border
  appears or jumps: the two that overlapped while the panels touched move
  apart.
- With `multi` off, opening a panel still closes the one that was open. When
  that one is above, the panel just opened moves up by its height, as in any
  accordion.

This applies to panels that are direct children of `<ims-accordion>`. The
attribute form adds the behavior and nothing else, for a host that has its own
layout: an `ims-grid` or a `table` whose rows are panels.

## Expandable Rows in `ims-grid`

Write an `ims-grid-row` directly in the panel, in place of the header, and put
an `ims-expansion-panel-toggle` in one of its cells:

```html
<ims-grid ims-table imsTableInteractive imsAccordion>
    <ims-grid-header>
        <ims-grid-cell width="3rem"><span class="visually-hidden">פרטים</span></ims-grid-cell>
        <ims-grid-cell width="9rem">מספר תביעה</ims-grid-cell>
        <ims-grid-cell>שם לקוח</ims-grid-cell>
    </ims-grid-header>

    @for (claim of claims; track claim.id) {
        <ims-expansion-panel #panel="imsExpansionPanel">
            <ims-grid-row ims-table-row (rowDblclick)="panel.toggle()">
                <ims-grid-cell><ims-expansion-panel-toggle/></ims-grid-cell>
                <ims-grid-cell>{{ claim.number }}</ims-grid-cell>
                <ims-grid-cell>{{ claim.customerName }}</ims-grid-cell>
            </ims-grid-row>
            <ims-expansion-panel-body>{{ claim.description }}</ims-expansion-panel-body>
        </ims-expansion-panel>
    }
</ims-grid>
```

- The panel becomes a group of rows. `ims-grid`'s own rule makes any element
  holding a row a subgrid, so the row lines up with the grid's header. The
  panel drops its frame, radius, shadow and background.
- Every `ims-grid-row` written directly in the panel is projected into the
  header slot and stays visible. The body is laid across the whole grid under
  it, with `contain: inline-size` so a long line in it cannot widen the columns.
- The body is free layout. A list that should line up in columns goes in the
  body as an independent nested `ims-grid`; extra `ims-grid-row`s directly in
  the body are not supported.
- In an `ims-table`, a group is drawn like a row: one line between it and the
  row or group beside it, and the frame's edges left to the frame. A group
  draws the line on both its edges and overlaps whatever is above it by that
  line, so groups that touch share one line, and a group parted from its
  neighbours keeps a line on its side of each gap. The row's own separator
  gives way to the panel's divider, which shows only while the body is open.
  Zebra counts groups, not the rows inside them.
- An open group parts from the groups on both sides of it, as an open panel
  does in an accordion: `--ims-expansion-panel-spacing` (1rem) above it and
  below it, held by the neighbours' margins and transitioned with the body. The
  group right under the header opens without moving down, and nothing is left
  over the footer or the frame's bottom edge. Only groups part: an
  `ims-grid-row` outside a panel stays against the group beside it. This
  applies with or without `imsAccordion`.
- No line appears or vanishes as a group opens or closes. The two lines that
  overlapped while the groups touched move apart with the margins.
- The push is in the block direction only. An inline margin on a subgrid shifts
  the items at its edges, which would push the row's fill past its first and
  last cells.
- With `imsTableInteractive`, the toggle is one of the row's controls: Tab from the
  focused row reaches it. Bind `(rowDblclick)="panel.toggle()"` to let Enter
  open the row too.
- A row with nothing to show takes `[hideToggle]` and `[disabled]` together:
  the first hides its toggle, which keeps its space, so the row is as tall as
  the others; the second stops Enter and `openAll()` opening
  it.
- Not supported inside a `cdk-virtual-scroll-viewport`: a group's height varies,
  and a fixed-size viewport needs every item one row tall.

Roles follow the grid. In an `ims-table`, the body region is a `row` and its
content a `cell` (`gridcell` when interactive), since a table holds rows rather
than regions. In a bare layout grid they have no role.

## Rows That Hold a Panel, With Nested Rows

The other way round from the expandable rows above: write the panel *inside*
an `ims-grid-row`. The panel keeps its look — frame, header band, divider,
body — while its header holds the row's cells and its body holds nested rows,
every cell on the grid's columns, under the grid's header. The rows can scroll
in a virtual viewport, and opening one makes that row taller:

```html
<ims-grid ims-table>
    <ims-grid-header>
        <ims-grid-cell width="3rem"><span class="visually-hidden">פרטים</span></ims-grid-cell>
        <ims-grid-cell width="9rem">מספר</ims-grid-cell>
        <ims-grid-cell minWidth="12rem" maxWidth="1fr">לקוח / תיאור</ims-grid-cell>
        <ims-grid-cell width="9rem">סכום</ims-grid-cell>
    </ims-grid-header>

    <ims-accordion>
        <cdk-virtual-scroll-viewport imsVirtualScrollAutosize="33" class="policies-viewport">
            <ims-grid-row *cdkVirtualFor="let policy of policies; trackBy: trackPolicy; templateCacheSize: 0">
                <ims-expansion-panel
                    [expanded]="openId() === policy.id"
                    (expandedChange)="onExpandedChange(policy.id, $event)"
                >
                    <ims-expansion-panel-header>
                        <ims-grid-cell><ims-expansion-panel-toggle/></ims-grid-cell>
                        <ims-grid-cell>{{ policy.number }}</ims-grid-cell>
                        <ims-grid-cell>{{ policy.customerName }}</ims-grid-cell>
                        <ims-grid-cell>{{ policy.premium }}</ims-grid-cell>
                    </ims-expansion-panel-header>
                    <ims-expansion-panel-body>
                        <ng-template imsExpansionPanelContent>
                            @for (claim of policy.claims; track claim.id) {
                                <ims-grid-row>
                                    <ims-grid-cell></ims-grid-cell>
                                    <ims-grid-cell>{{ claim.number }}</ims-grid-cell>
                                    <ims-grid-cell>{{ claim.description }}</ims-grid-cell>
                                    <ims-grid-cell>{{ claim.amount }}</ims-grid-cell>
                                </ims-grid-row>
                            }
                        </ng-template>
                    </ims-expansion-panel-body>
                </ims-expansion-panel>
            </ims-grid-row>
        </cdk-virtual-scroll-viewport>
    </ims-accordion>
</ims-grid>
```

The panel knows it holds a row's content when an `ims-grid-row` is above it
in the template with no `ims-grid-cell` in between, and takes the class
`.ims-expansion-panel--in-grid-row`. A panel written inside a cell is that
cell's content and keeps its ordinary layout.

- **Columns.** `ims-grid` makes every element between a row and its cells a
  subgrid — the panel, its header, the region, the body and each nested row —
  so the cells land on the grid's columns with no help. The panel takes out
  what would push an edge cell off its column: the header's and body's inline
  padding, and the header's gap, since a subgrid's own gap replaces its
  parent's.
- **Toggle.** It goes in a cell, as in an expandable row; the header renders
  none of its own here. Give the toggle column a header cell, as above.
- **Look in an `ims-table`.** The panels look as they do outside a grid —
  frame, shadow, stacked like an accordion's, an open one rounded and parted
  from its neighbours — inside the table's own frame. A closed panel is square
  on every corner, the first and last ones included, and the stack's outer
  edges share the table's lines: the first panel's top border goes under the
  header's line, the last one's bottom border under the footer's line or the
  table's frame, and every panel's side borders under the frame. The grid needs
  no `offsetStart` or `offsetEnd` for this; given, they inset the header's
  cells and the panels' alike, and the panels still reach the frame. Beside a
  virtual viewport's scrollbar a panel ends at the scrollbar, as a table row
  does. On the row holding a panel the table's row fill, separator and
  height step aside; the nested rows are table rows, with fill, separators and
  hover.
- **Look in a bare `ims-grid`.** The panels keep their frame and stack like an
  accordion's: one border between neighbours, the stack's outer corners
  rounded, an open panel parting from the rows on both sides of it. A bare
  grid's cells have no padding, so inset the content with the grid's
  `offsetStart` and `offsetEnd` (and `columnGap`), which move the header's
  cells by the same amount.
- **`ims-accordion` in a grid** spans it, as a row does. Around a virtual
  viewport it is a block; holding rows directly, the grid's own rule makes it
  a subgrid bridge.

### Virtual scrolling

CDK's `itemSize` strategy assumes every item has that one height, which an
open row breaks. Put `imsVirtualScrollAutosize` on the viewport in its place,
with the closed row height as its value: 33 in an `ims-table`, its 32px row
plus the separator.

- It measures each row once rendered and keeps the measurement. A
  `ResizeObserver` keeps up with a row while it opens or closes; the work runs
  in the next animation frame, not in the observer's callback, which would
  make the browser report a "ResizeObserver loop completed with undelivered
  notifications" error.
- Rows just rendered are measured once the render has settled, in a microtask
  before the browser paints, not in the viewport's own after-render callback.
  That callback runs ahead of the rows' own render hooks, and `ims-grid-row`
  places the cells of a panel's header in one of them: measured there, every
  new row came out 209px tall, its cells still stacked in one column. Scrolling
  up, the strategy then "kept the view in place" by throwing the list about
  1900px down for a frame and back — the blink, at its worst — and scrolling
  down it cut the next range short.
- When a row above the visible ones changes height — the accordion closing
  one up there while you open one on screen, or a row measured for the first
  time as you scroll up — the scroll offset moves with it, so the rows on
  screen, the one just clicked included, stay where they are. The directive
  turns the browser's own scroll anchoring off on that viewport: it makes the
  same correction a step earlier, and the two together scroll twice as far.
- A row changes height with the rows around it only at the bottom of the
  rendered range, in the buffer below the viewport, where nothing on screen
  moves and no scroll correction is needed. Each panel's 1px overlap with the
  next is at its bottom edge, so only the last rendered panel differs; the
  space above an open row is a margin on the row before it, and the space
  below is on the open row's own row. The overlap is not animated, only the
  space. Scrolling down and up through the 400 rows, the strategy made no
  corrections, where with the overlap at the top it made one at every update
  scrolling up.
- `minBufferPx` and `maxBufferPx` work as on CDK's directive, with larger
  defaults: 300 and 600 rather than 100 and 200. A trackpad swipe on a Mac
  scrolls on the compositor, which does not wait for the page, at up to about
  8000px/s — more than 100px a frame. With CDK's defaults the rows added after
  that arrived a frame or two late, and until they did the viewport showed an
  empty edge: the list blinked as it scrolled. Measured in Chrome on a Mac at
  Retina scale, a swipe at that speed painted an empty edge in 20 of 106
  frames before, and in none after; faster still, only the end-of-list bounce
  shows one.
- **Render the nested rows lazily.** Put them in
  `<ng-template imsExpansionPanelContent>`, as in the template above. A closed
  panel's body is clipped to nothing but otherwise built in full, and nested
  rows were most of what each row cost to create as it scrolled in. Lazily,
  a closed row is built without them. With that and `ims-grid-row` no longer
  logging a warning per row, an update of the range went from 10.3ms to 4.5ms
  of script at the same buffer.

**Keep the open state in your data.** The viewport destroys a row's panel when
it scrolls out of the buffer, so bind `[expanded]` and `(expandedChange)` to a
field, and add `templateCacheSize: 0` to `*cdkVirtualFor`, so a recycled row
never shows another item's state, or animates into it, as it scrolls in.

**Known limits.**

- Inside a virtual viewport the rows sit on a grid of the viewport's own that
  repeats the grid's template (`ims-grid-adapters.scss`). Columns line up when
  their widths do not depend on content — fixed widths, or `minmax(…, 1fr)`.
  An `auto` column is sized separately inside and outside the viewport.
- In a virtual viewport of a bare `ims-grid`, the stack's rounded corners go on
  the first and last rows *rendered*. Those sit in the buffer, out of sight,
  unless the list is scrolled to an end.
- In an `ims-table`, the row holding a panel is a `row` and its nested rows are
  `row`s inside it, as nested rows elsewhere in `ims-grid` are. The body takes
  no role.

## Expandable Rows in a Native Table

Put the panel on a `tbody`, one per group. The first `tr` is the header; every
later `tr` is the body:

```html
<table ims-table>
    <thead>…</thead>
    @for (claim of claims; track claim.id) {
        <tbody ims-expansion-panel>
            <tr>
                <td><ims-expansion-panel-toggle/></td>
                <td>{{ claim.number }}</td>
                <td>{{ claim.customerName }}</td>
            </tr>
            <tr>
                <td colspan="3"><ims-expansion-panel-body>{{ claim.description }}</ims-expansion-panel-body></td>
            </tr>
        </tbody>
    }
</table>
```

- A table row cannot animate its height, so the body rows show and hide at once
  (`display: none` while closed). A table also ignores margins on its rows and
  row groups, so an open `tbody` does not push the others away as an open group
  in an `ims-grid` does.
- The panel renders no region of its own here, so the `ims-expansion-panel-body`
  carries the id the toggle's `aria-controls` points to. Use one body per panel.
- In an `ims-table`, body rows take no hover or stripe of their own, a cell
  holding an `ims-expansion-panel-body` loses its padding so the body fills it,
  zebra counts `tbody` groups, and the last closed group leaves its edge to the
  frame.

## Public API

### `ImsExpansionPanel`

Selectors `ims-expansion-panel`, `tbody[ims-expansion-panel]`; exported as
`imsExpansionPanel`. Inherits from `CdkAccordionItem`:

| Member | Kind | Purpose |
| --- | --- | --- |
| `expanded` | input, two-way with `expandedChange` | Whether the body shows. `booleanAttribute`. |
| `disabled` | input | The toggle is disabled, and `open()`, `close()`, `toggle()` and the accordion's `openAll()`/`closeAll()` skip the panel. Binding `expanded` still works. |
| `opened`, `closed`, `expandedChange`, `destroyed` | outputs | |
| `open()`, `close()`, `toggle()` | methods | |
| `id` | `string` | Unique id. `bodyId` and `headerId` derive from it. |

Added:

| Member | Kind | Purpose |
| --- | --- | --- |
| `hideToggle` | `input<boolean>` | Hides the panel's toggle instead of greying it out: the header's, and an `ims-expansion-panel-toggle` placed in a grid or table cell. The toggle keeps its space, so the header's title stays lined up with the other panels' and a table row keeps its height. The panel still opens from `expanded`, its methods and its accordion; bind `disabled` too for a row with nothing to show. `booleanAttribute`. |
| `variation` | `input<'default' \| 'secondary'>` | `default`: the house-blue header band and a `light` toggle. `secondary`: a white header and a `dark` toggle. Where a grid or table row heads the panel, the toggle is `dark` in both. Defaults to `'default'`. |
| `severity` | `input<'neutral' \| 'info' \| 'success' \| 'warning' \| 'danger'>` | The tone the panel is painted in, in the colours `ims-panel` gives the same word: frame, body, header band and header text. A `secondary` panel keeps its white header and takes the rest. Defaults to `'neutral'`, the soft house-blue band. |
| `invalid` | `input<boolean>` | The panel's content needs attention — a field inside it that does not validate, say, unseen while the panel is closed. The header's text and the toggle turn danger red, the toggle over any severity of its own; the panel keeps its `severity`. Say it in the toggle's `expandLabel` too. `booleanAttribute`. See [Invalid content](#invalid-content). |
| `isExpanded` | `Signal<boolean>` | `expanded` as a signal, for OnPush views and template references. |
| `isDisabled` | `Signal<boolean>` | `disabled` as a signal. Updated in `ngDoCheck`; see [Angular 18.2](#angular-182). |
| `bodyId`, `headerId` | `string` | Ids of the region and the header's title area. |
| `isTableBody` | `boolean` | Whether the panel is on a `tbody`. |
| `isHeadedByRow` | `Signal<boolean>` | Whether an `ims-grid-row` or a `tbody`'s first `tr` stands in for the header. |

### `ImsExpansionPanelHeader`

| Member | Kind | Purpose |
| --- | --- | --- |
| `hideToggle` | `input<boolean>` | Hides this header's toggle, keeping its space. `booleanAttribute`; a bare `hideToggle` attribute works. The panel's own `hideToggle` does the same and also reaches toggles placed in cells. |
| `toggleVariation` | `input<'light' \| 'dark' \| undefined>` | The toggle's variation. Unset, it follows the panel's `variation`. |
| `toggleSeverity` | `input<'info' \| 'success' \| 'warning' \| 'danger' \| undefined>` | The toggle's own severity, its `ims-button-severity`. Unset, it keeps the house blue. The panel's `invalid` overrides it with `danger`. |
| `expandLabel` | `input<string>` | Toggle's accessible name while closed. Defaults to `'הרחב'`. |
| `collapseLabel` | `input<string>` | Toggle's accessible name while open. Defaults to `'כווץ'`. |

### `ImsExpansionPanelToggle`

`expandLabel` and `collapseLabel`, as on the header, and `variation`
(`'light' | 'dark'`): `light` is a white plate with a blue plus, `dark` the
inverse, a dark blue plate with a white plus. Unset, it stands out from what it
sits on: `light` on a `default` panel's tinted header, `dark` on a `secondary`
panel's white one and in a grid or table row that heads a panel. `severity` (`'info' |
'success' | 'warning' | 'danger'`) is the button's own `ims-button-severity`, as
`toggleSeverity` on the header; the panel's `invalid` overrides it with
`danger`. It toggles the nearest panel, wherever inside it it sits. In a table,
name it after its row:

```html
<ims-expansion-panel-toggle [expandLabel]="'פרטי תביעה ' + claim.number"/>
```

### `ImsExpansionPanelBody`

No inputs. A padded box that paints its own background.

### `ImsExpansionPanelContent`

On `ng-template[imsExpansionPanelContent]`, inside the body; no inputs. Its
content is rendered the first time the panel opens rather than with the panel,
as `matExpansionPanelContent`'s is, and then stays: it is there while the panel
folds closed, and opening the panel again does not build it twice. Use it for a
body that is costly to build, and always for nested rows in a virtual viewport.

```html
<ims-expansion-panel-body>
    <ng-template imsExpansionPanelContent>…</ng-template>
</ims-expansion-panel-body>
```

It checks the panel's state in `ngDoCheck`, with the view the template is
written in. That view also carries the panel's open class, so it is checked
whenever the panel opens, and the content appears in that same pass.

## Styling

Three boxes paint the panel, and each paints its own background:

| Element | Paints | Variable | Default |
| --- | --- | --- | --- |
| `ims-expansion-panel` | The frame, and the fill behind the body | `--ims-expansion-panel-background` | The severity's surface fill, `--ims-color-status-neutral-surface` for `neutral` (transparent as a grid row group) |
| `ims-expansion-panel-header` | The band | `--ims-expansion-panel-header-background` | The severity's band: `--ims-color-primary-100` for `neutral`, the status accent for the others; `--ims-color-surface-panel` (white) in a `secondary` panel |
| `ims-expansion-panel-body` | The content box | `--ims-expansion-panel-body-background` | transparent |

Every default on these three is wrapped in `:where()`, so it has no specificity.
Selecting a part by its element name is enough, from a global stylesheet or a
component's own, in any load order:

```scss
ims-expansion-panel-header {
    background: red;
    color: white;
}

ims-expansion-panel-body {
    background: var(--ims-color-warning-50);
}
```

Or set the variables, on the panel or on any ancestor; each default sits at the
use site as a fallback rather than being declared on the panel:

```scss
.claims-section {
    --ims-expansion-panel-header-background: var(--ims-color-success-200);
}
```

Use `background` rather than `background-color` with the variables: like the
`--ims-background-*` tokens, a value may be a gradient.

### Severity

`severity` paints the panel the way `ims-panel` paints the same word, so the two
agree wherever both appear:

| Severity | Band | Header text | Frame and divider | Fill |
| --- | --- | --- | --- | --- |
| `neutral` (default) | `primary-100` | `on-status-info` | `status-neutral-border` | `status-neutral-surface` |
| `info` | `status-info-accent` | `on-status-info` | `status-info-border` | `status-info-surface` |
| `success` | `status-success-accent` | `on-status-success` | `status-success-border` | `status-success-surface` |
| `warning` | `status-warning-accent` | `warning-900` | `status-warning-border` | `status-warning-surface` |
| `danger` | `status-danger-accent` | `on-status-danger` | `status-danger-border` | `status-danger-surface` |

Amber's text is one step darker than its token, as on `ims-panel` and
`.ims-button--warning`: read straight across, it misses AA on the amber band.

The toggle keeps the house blue at every severity: a navy glyph on a `light`
one, a solid fill on a `dark` one.

The severity sets the values the panel falls back to, declared on every panel —
`neutral` included — so a panel nested in another's body never takes its
parent's tone. The variables above still win over it.

### Invalid content

`invalid` marks a panel whose content needs attention, such as a field that does
not validate inside a closed panel. It colours two things and leaves the panel's
severity alone, so the panel still reads as the panel it is:

- The header's text and its headings: `danger-600`, the vivid red, over any
  band. It clears AA for the header's text on the default band (4.5:1) and on a
  white `secondary` header (5.5:1). On a toned band it does not — 3.4:1 on
  `info`'s, 2.9:1 on `success`'s, 2.6:1 on `warning`'s, 2.5:1 on `danger`'s —
  where `danger-800` would still give 5.5:1 or more. Where the header is a row —
  an expandable row in a grid, a `tbody`'s first row — the row's text, through
  `--ims-table-row-color` in an `ims-table`.
- The toggle: `ims-button-severity="danger"`, over any severity it was given.
  A light toggle is a white plate with a red plus; a dark
  one is a solid red fill.

```html
<ims-expansion-panel [invalid]="form.invalid">
    <ims-expansion-panel-header [expandLabel]="form.invalid ? 'הרחב, יש שדות שגויים' : 'הרחב'">
        <h3>פרטי מבוטח</h3>
    </ims-expansion-panel-header>
    <ims-expansion-panel-body>…</ims-expansion-panel-body>
</ims-expansion-panel>
```

To colour the toggle alone, give it a severity of its own: `toggleSeverity` on
the header, or `severity` on an `ims-expansion-panel-toggle` placed in a cell.

The rest of the customization API:

| Variable | Default | Purpose |
| --- | --- | --- |
| `--ims-expansion-panel-border` | `--ims-color-status-neutral-border`; `--ims-table-separator` in an `ims-table` | Frame, divider, and a row group's separator. |
| `--ims-expansion-panel-radius` | `0.75rem` | Frame radius. |
| `--ims-expansion-panel-shadow` | a low two-layer shadow tinted with `--ims-color-primary-950`, cast downward only | The frame's shadow. The default reaches the sides and the bottom but not above the top edge, so the top border stays sharp. A panel that is a group of rows in an `ims-grid`, an expandable row, has none. Set `none` to turn it off. |
| `--ims-expansion-panel-padding` | `0.75rem` | The header's inline padding and the body's padding, so their text shares an edge. |
| `--ims-expand-collapse-button-size` | `18px`; `16px` in a panel nested in another | Toggle size. The button's own variable, read with a fallback, so it can be set on the panel or any ancestor. |
| `--ims-expand-collapse-button-radius` | `4px` | Toggle corner radius, read the same way. |
| `--ims-expand-collapse-button-shadow` | `0 1px 2px`, `primary-950` at 20% | The toggle's slight shadow, read the same way. `none` removes it. |
| `--ims-expansion-panel-spacing` | `1rem` | The space an open panel opens above and below itself, in an `ims-accordion` and in an `ims-grid`. Held by the neighbouring panels' margins, so the first panel has none above it and the last none below. |

Classes: `.ims-expansion-panel`, `--expanded`, `--disabled`, `--grid-row`, `--secondary`,
`--info`, `--success`, `--warning`, `--danger`, `--invalid`;
`.ims-expansion-panel__region`, `__region-content`; `.ims-expansion-panel-header`,
`__content`, `__toggle`, `__toggle--hidden`; `.ims-expansion-panel-body`;
`.ims-expansion-panel-toggle`, `--hidden`, `__button`.

## Angular 18.2

The same files compile and run on Angular 18.2 / CDK 18.2 (TypeScript 5.5, the
CLI 18 `tsconfig` with `useDefineForClassFields: false`, `strictTemplates`).
Two things in `CdkAccordionItem` differ between CDK 18 and later versions, and
the panel is written so that neither matters:

| CDK 18 | Later | How the panel copes |
| --- | --- | --- |
| Constructor injection: `constructor(accordion, changeDetectorRef, expansionDispatcher)` | `inject()` in field initializers, no constructor parameters | The panel declares no constructor. Angular builds it with the inherited factory, which passes CDK 18 its three arguments, and the panel's own `inject()` calls sit in field initializers, which run in the injection context in both. |
| `disabled` is a plain field | `disabled` is an accessor over a signal | Nothing reads `disabled` in a template. `ngDoCheck` copies it into `isDisabled`, which the toggle reads, so a disabled panel greys its button out after the first render too. An override cannot do this: TypeScript accepts an accessor override of an accessor but not of a field. |

`expanded` is an accessor in both, so the override that keeps `isExpanded` in
step works in both.

Everything else used is Angular 17.2 or older: `input()`, `model()` (in
`imsExpandCollapseButton`), `contentChild()`, `@if`, `ng-content` inside `@if`.

The toggle is an `imsExpandCollapseButton`, so porting the panel brings
`ims-expand-collapse-button/`, its stylesheet and
`ims-tooltip/ims-tooltip.types.ts` along, but not `ims-button`. The panel does
not import `ims-accordion`; bring `ims-accordion/` and `ims-accordion.scss` only
where panels are grouped.

Rows that hold a panel bring three more: the changed `ims-grid/ims-grid-row.ts`,
`shared/ims-virtual-scroll-autosize.directive.ts` for a virtual viewport, and
`ims-grid-adapters.scss`, which lays a viewport's rows on the grid's template.
The nested-row layout, opening a row and the strategy's scrolling were checked
on 18.2 / CDK 18.2 as well, and so were the lazy nested rows of
`imsExpansionPanelContent` and `ims-grid-row` writing its cells' indexes
untracked. Angular 18 refuses a signal write inside an effect unless the
effect has `allowSignalWrites` or the write is `untracked`; the row uses the
second, which later versions accept without the deprecation warning the flag
now logs.

## Accessibility

- The toggle is a native button with `aria-expanded` and `aria-controls`, and
  an accessible name from `expandLabel` / `collapseLabel`.
- A hidden toggle (`hideToggle`) is `visibility: hidden`: it keeps its space,
  but it is out of the tab order and the accessibility tree, and takes no
  clicks.
- The region is `role="region"`, named by the header's title area. Without a
  header it stays unnamed, which keeps it out of the landmark list.
- A closed body is `visibility: hidden`: out of the tab order and the
  accessibility tree. It keeps its layout and is only clipped to nothing, so a
  list or chart in it measures the same open or closed.
- The header carries no `role`, since it may hold controls. Project an `h2` or
  `h3` when it is a heading; the stylesheet zeroes the heading's margins.
- The toggle's focus halo and disabled look are `imsExpandCollapseButton`'s.
- `invalid` and a toggle's severity are colour, which a screen reader does not
  announce. Say the same in the toggle's `expandLabel` (and `collapseLabel`),
  as the demo does, so the closed panel tells everyone that it needs attention.

## Safe Change Guide

- Keep every paint rule on the panel, header and body inside `:where()`, or a
  call site's `ims-expansion-panel-header { background: … }` silently loses.
- Keep the defaults as `var()` fallbacks at the use site. Declaring them on the
  panel would stop a variable set on an ancestor from reaching it.
- Keep each background on its own part's host element. Painting it on an inner
  wrapper would cover a background a call site sets on the host.
- Keep the panel frame off `tbody` (`:not(tbody)`), or a table panel becomes a
  block and leaves its table.
- Keep a severity's values declared on every panel, `neutral` included, and
  read beneath the public variables. Declared on the toned panels alone, they
  would reach a neutral panel nested in a toned one's body; read above the
  variables, they would override a call site's colour.
- Keep `invalid` to the header's two ink values and the toggle's severity.
  Repointing the band or the frame too would turn the panel into a `danger`
  one and lose the severity it was given; declared before the severity blocks,
  it would lose to them.
- Keep a grid cell that holds the toggle unclipped
  (`ims-grid-cell:has(> .ims-expansion-panel-toggle)`), or in a grid that
  pads no cells the button loses its shadow and its focus halo at the cell's
  edges.
- Keep the nested toggle's size in its two steps, resolved on
  `.ims-expansion-panel-toggle` and handed to `__button`. Set to `16px` on the
  nested panel instead, it would override a size set on an ancestor.
- Keep the divider inside the clip (`__region-content::before`), or a closed
  panel shows a line above its bottom edge.
- Keep `visibility` in the region's transition, or closing hides the content
  before it has folded away.
- Keep the region out of the subgrid chain and `contain: inline-size` on it in
  grid mode, or a long body line widens the grid's columns.
- Keep `CDK_ACCORDION` restated as `undefined` in the panel's providers. They
  are not inherited from `CdkAccordionItem`, and without it a nested panel
  would join its parent's accordion.
- Keep writes to `expanded` going through the overridden setter, which is what
  keeps `isExpanded` in step.
- Keep the toggle and the host class reading `isDisabled()`, not `disabled`. On
  CDK 18 `disabled` is a plain field, which an OnPush view does not follow.
- Keep `ImsExpansionPanel` without a constructor, or it has to call
  `super(accordion, changeDetectorRef, dispatcher)` on CDK 18 and `super()` on
  later versions, and no single call compiles on both.
- Keep the grid push in block margins. An inline margin on the grid-row panel,
  a subgrid, is added to its edge items and pushes the row's fill past its first
  and last cells.
- In an `ims-table`, keep a panel inside a grid row a panel — frame, shadow,
  and a radius while open — and its inline margin at minus its border's width.
  That puts its side borders under the table's frame, and, since a subgrid adds
  both to its edge items, keeps the cells on the header's columns.
- In an `ims-table`, keep the 1px overlap with the header's line and the frame
  on the grid's own child (the row, accordion or viewport), not on the first and
  last panels. On the panels it would make a virtual row's height depend on its
  place, and take the bottom border off the last panel of a list too short to
  fill its viewport.
- In a panel inside a grid row, keep the header's and the body's inline padding
  at 0 and the header content's `column-gap` at 0, and keep the divider at
  `grid-column: 1 / -1`. On a subgrid, inline padding and gaps move the edge
  cells off their columns, and the divider would land in the zero-width rail.
- Keep `overflow-anchor: none` on the `imsVirtualScrollAutosize` viewport, and
  keep its measuring in the frame after the `ResizeObserver` fires rather than
  in the callback. The first doubles every scroll correction when removed; the
  second brings back the "ResizeObserver loop" error.
- Keep the strategy's measuring of newly rendered rows in the microtask after
  the render (`measureAfterRender`), not in `onContentRendered` itself, which
  runs before the rows have finished their own layout. Measured there, rows
  came out at the height of a half-built layout, and every update while
  scrolling up threw the list down and back.
- Keep `ImsGridRow`'s re-index after a render. Cells projected through the
  panel's header reach the row in the DOM only once the header renders, and
  without it they all stack in the first column.
- Keep the push in the neighbours' margins — the panel or row before an open
  one and the one after it — rather than in the open panel's own, in the
  accordion and for expandable rows. That is what keeps the first panel from
  moving down and leaves no space under the last.
- For panels inside grid rows, keep the 1px overlap on each panel's bottom
  edge and unanimated, and the space on the rows: above an open panel on the
  row before it, below it on its own row. A height that depends on the rows
  around it then changes only at the bottom of a virtual viewport's rendered
  range, below the viewport. With the overlap at the top the first rendered
  row changed height with every update, and an animated overlap finished after
  a fast scroll had carried the row above the viewport; both made the strategy
  correct the scroll mid-swipe.
- In an `ims-table`, keep the expandable group's line on both its edges, with
  the -1px overlap. With a line on one edge only, a parted group has a line on
  just one side of each gap, and a line switched on as the group opens jumps
  instead of moving with the margin.
- Keep `align-self: stretch` on `__region-content`. Inside a grid row the
  region is a subgrid bridge, whose items `ims-grid` centers; centered, the
  content box keeps its full height while the track animates, and the content
  shows over the header and the rows around the panel.
- Keep a hidden toggle rendered and `visibility: hidden`, not left out with
  `@if` or `display: none`. Its space is what keeps a header's title lined up
  with the other panels' and a table row as tall as the rest.
- Keep the default shadow's `blur + spread - offset` at 0 or below in each
  layer. Any more and it reaches above the top edge, which softens the top
  border, and in a stack it shades the bottom of the panel above.
- Keep the nested rows of a row in a virtual viewport inside
  `imsExpansionPanelContent`, and the autosize buffers at 300 / 600 or more.
  Built with every row, the nested rows were most of what each update of the
  range cost; with CDK's 100 / 200 a fast swipe outran the rendered rows, and
  the list blinked with an empty edge.
- Keep `ImsExpansionPanelContent`'s check in `ngDoCheck` of the view the
  template is written in. An effect would run on a schedule that differs
  between Angular 18 and later, and could render the content a pass after the
  panel had started to open.
- Keep `ims-grid-row`'s index writes `untracked`, with no `allowSignalWrites`
  on its effect. With the flag, later Angular versions log a warning for every
  row created, which a virtual viewport turned into a console call per row on
  the scroll path.
- Keep the accordion's stacking rules on `ims-accordion > ims-expansion-panel`.
  The class `.ims-accordion` is on the attribute form too, and there the panels
  are grid rows or `tbody`s.
