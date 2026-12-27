# IMS Tree Rows

Nested rows for an `<ims-grid ims-table>`, to any depth. A row with nested rows
gets a button that opens and closes it. Every level shares the header's
columns; only the content of the cell holding the button is indented.

It opens and closes like `mat-expansion-panel` without using it. An open
top-level row and everything in it move apart from their neighbours as one
block; inside it, nested rows follow their row directly. With everything closed
the table looks like any other `ims-table`.

## Usage

Your own data is enough: nothing has to be converted to a common shape. Pick by
how the data nests.

| The data | Write |
| --- | --- |
| A known number of levels, each its own type: policy, fund, section | An `ims-tree-node` per level |
| One type nested in itself, to any depth: folders | One `*imsTreeRow` template |

Both go in `ims-tree-rows`, inside an `<ims-grid ims-table>` with a header. The
component adds the button, the indentation and the open state.

### A node per level

A node is one `ims-grid-row` and the nodes nested in it. Loop with `@for` as
anywhere else:

```html
<ims-tree-rows>
    @for (policy of policies(); track policy.id) {
        <ims-tree-node>
            <ims-grid-row>
                <ims-grid-cell>{{ policy.number }}</ims-grid-cell>
                <ims-grid-cell>{{ policy.balance }}</ims-grid-cell>
            </ims-grid-row>

            @for (fund of policy.funds; track fund.id) {
                <ims-tree-node>
                    <ims-grid-row>
                        <ims-grid-cell>{{ fund.name }}</ims-grid-cell>
                        <ims-grid-cell>{{ fund.balance }}</ims-grid-cell>
                    </ims-grid-row>
                </ims-tree-node>
            }
        </ims-tree-node>
    }
</ims-tree-rows>
```

Import `ImsTreeRows` and `ImsTreeNode`. Nested nodes have to be in the same
template as the node around them, not inside another component.

| On `ims-tree-node` | Purpose |
| --- | --- |
| `[(expanded)]` | Whether it is open. `[expanded]="true"` starts it open. |
| `[expandable]`, with `opened()` | Creates nested rows only once the node opens, when there are too many to create up front. |

```html
<ims-tree-node #node [expandable]="fund.sections.length > 0">
    <ims-grid-row>…</ims-grid-row>
    @if (node.opened()) {
        @for (section of fund.sections; track section.id) {…}
    }
</ims-tree-node>
```

### One repeating template

```html
<ims-tree-rows>
    <ims-grid-row *imsTreeRow="let file of files()">
        <ims-grid-cell>{{ file.name }}</ims-grid-cell>
        <ims-grid-cell>{{ file.size }}</ims-grid-cell>
    </ims-grid-row>
</ims-tree-rows>
```

Import `ImsTreeRows` and `ImsTreeRowDirective`. Nested rows are read from each
row's `children`. The template must hold exactly one `ims-grid-row`.

| Where | Option | Purpose |
| --- | --- | --- |
| `*imsTreeRow` | `children: childrenOf` | Returns a row's nested rows, when they are not in `children`. |
| `*imsTreeRow` | `key: keyOf` | Returns an id, unique across the whole tree. The row object by default, so give one when data is loaded again as new objects, or the open rows close. |
| `*imsTreeRow` | `let level = level` | Depth, from `0`. |
| `*imsTreeRow` | `let expandable = expandable`, `let expanded = expanded` | The row's state, for an icon that follows it. |
| `ims-tree-rows` | `[(expanded)]` | The open rows, to open, close or remember them from outside. A `Set` of row objects, or of keys when `key` is given. Pass a new `Set` to change it; it is never mutated. |

### Opening and closing from code

Both ways of writing the tree have the same two methods on `ims-tree-rows`:

```html
<button type="button" ims-button (click)="tree.expandAll()">פתיחת הכול</button>
<button type="button" ims-button (click)="tree.collapseAll()">סגירת הכול</button>

<ims-tree-rows #tree>…</ims-tree-rows>
```

| On | Member | Purpose |
| --- | --- | --- |
| `ims-tree-rows` | `expandAll()` | Opens every row that has rows nested in it, at every level. This creates the rows that were waiting for their parent to open, so mind it on a very large tree. |
| `ims-tree-rows` | `collapseAll()` | Closes every row at every level, so a row opened again shows its nested rows closed. |
| `ims-tree-node` | `open()`, `close()`, `toggle()` | One node. Closing it leaves what is open inside it as it was. |
| `ims-tree-node` | `isOpen()` | Whether its nested rows are showing. Always `false` on a node without any. |

Reach a node with `#node`, as above. With `*imsTreeRow` there is no node to
reach, so open or close a single row through `[(expanded)]`.

`expandAll()` opens what is there when it is called. Rows whose data loads later
arrive closed.

### Connector lines

`<ims-tree-rows connectorLines>` draws lines from an open row's button down to
each row nested directly in it. Off by default. Hovering a row highlights the
lines from it up through its parents to the top.

## Sorting

Put `imsGridSort` on the grid and an `ims-grid-sort-header` in each header cell
that sorts. Every list is sorted on its own, so a row only changes places with
its siblings and never leaves its parent. Open rows stay open.

With `*imsTreeRow` that is all:

```html
<ims-grid ims-table imsGridSort>
    <ims-grid-header>
        <ims-grid-cell><ims-grid-sort-header field="name">שם</ims-grid-sort-header></ims-grid-cell>
    </ims-grid-header>
```

With a node per level, pass each list that should follow the headers through
`sortRows`. One left out, such as liquid before non-liquid, keeps its order:

```html
<ims-grid ims-table imsGridSort #sort="imsGridSort">
    …
    @for (policy of sort.sortRows(policies()); track policy.id) {
        …
        @for (fund of sort.sortRows(policy.funds); track fund.id) {
```

A header sorts every level by the same `field`. A level without that field stays
as it is. When a level calls it something else, return the right value from
`[imsGridSortAccessor]="sortValue"`:

```ts
readonly sortValue = (row: Policy | Fund, field: string): unknown =>
    field === 'name' && 'customerName' in row ? row.customerName : row[field as keyof typeof row];
```

Import `ImsGridSortDirective` and `ImsGridSortHeader`. `track` by an id, or rows
lose their open state and their inputs when the order changes.

## Forms

Controls go straight into cells, as in any `ims-grid`. With a node per level the
form's groups go on the nodes, so names only have to be unique within a group:

```html
<form [formGroup]="form">
    …
    <ims-tree-node [formGroupName]="fund.id">
        …
        <ims-grid-cell><input imsInput formControlName="liquid"></ims-grid-cell>
```

```html
<form #form="ngForm">
    …
    <ims-tree-node [ngModelGroup]="fund.id">
        …
        <ims-grid-cell><input imsInput name="liquid" [(ngModel)]="fund.requested"></ims-grid-cell>
```

- A closed row keeps its values, and its errors still make the form invalid. Say
  so somewhere that is always showing, such as the footer.
- Rows that have not been created yet have no `ngModel`, so a template-driven
  form does not know about them. That is every row under an unopened one with
  `*imsTreeRow` or `opened()`, and none with plain nodes. A reactive form holds
  its controls either way.
- With `*imsTreeRow` bind `[formControl]`, or names that are unique across the
  tree: its rows cannot nest groups.
- Leave `imsTableInteractive` off the table, as with any grid of fields.

## File Map

| File | Purpose |
| --- | --- |
| `ims-tree-rows.ts` | `ImsTreeRows`: the container, and the rows of a repeating template. |
| `ims-tree-node.ts` | `ImsTreeNode`: one row, its button, and what is nested in it. |
| `ims-tree-row.directive.ts` | `*imsTreeRow`: the repeating template and its data. |
| `ims-tree-rows.tokens.ts` | The contracts between the three. |
| `src/styles/ims-tree-rows.scss` | All presentation. Global, loaded from `src/styles.scss`. |
| `src/app/pages/tree-rows-demo/` | Live examples, routed at `/tree-rows`: files, employees nested under a property other than `children`, and policies with each kind of form. |

The button reaches the first cell through `IMS_GRID_ROW_LEAD` in `ims-grid`:
content a row draws at the start of its first cell, ahead of the call site's.

## Behavior

- The button is in the first cell, and takes its accessible name from that
  cell's text. A row with nothing nested in it gets the same space without a
  button, so the text of one level lines up.
- Only the button opens and closes a row. In an `imsTableInteractive` table a
  click on the row still emits `rowClick`, and the arrow keys pass over closed rows.
- What is open inside a row is as it was when the row opens again.
- `*imsTreeRow` creates nested rows the first time their row opens and keeps them
  from then on. Plain nodes are created with the rest of the template.
- Nested rows never widen a column: the header and the top-level rows size them.
  Opening a row therefore cannot move the columns. Give the column with the
  button a `minWidth`, since nested names have the indentation to fit as well.
- `imsTableZebra` counts the rows showing, so stripes shift below a row that opens.
- With `prefers-reduced-motion`, rows open and close without the animation.

## Layout

Set these on the table, or above it.

| Variable | Default | Purpose |
| --- | --- | --- |
| `--ims-tree-rows-indent` | `1rem` | Indentation per level. |
| `--ims-tree-rows-gap` | `0.5rem` | Space above and below an open top-level row's block. Two open neighbours share one, and there is none above the first row or below the last. `0px` removes it. |
| `--ims-tree-rows-gap-fill` | `--ims-color-surface-subtle` | What shows in that space. |
| `--ims-tree-rows-line` | `--ims-color-border` | Colour of the lines drawn with `connectorLines`. |
| `--ims-tree-rows-line-hover` | `--ims-color-interactive-strong` | Colour of the lines from the hovered row up, and of their outline. |
| `--ims-tree-rows-duration` | `225ms` | Animation length, `mat-expansion-panel`'s. |

## Limits

- Inside an `ims-grid` only. A native `table` cannot nest rows in boxes of
  their own, which the animation needs.
- Not inside a virtual viewport, which needs every item to be one fixed-height
  row.
- Use only APIs available in Angular 18: no `linkedSignal`, no `animate.leave`.
