# IMS Pagination

Numbered pages for a table. `ims-pagination` is the bar below it: the rows
showing, the page buttons, and an optional page-size picker. The `imsPage` pipe cuts the
current page out of a list held in memory. Neither knows about the table, so
both work the same with an `ims-grid`, a `table[ims-table]`, or any other list.

## Usage

```html
<ims-grid ims-table [imsGridSort]="policies()" #sort="imsGridSort" (matSortChange)="pageIndex.set(0)">
    <ims-grid-header>…</ims-grid-header>
    @for (policy of sort.sortedData() | imsPage: pageIndex(); track policy.id) {
        <ims-grid-row>…</ims-grid-row>
    }
</ims-grid>

<ims-pagination [length]="policies().length" [(pageIndex)]="pageIndex"/>
```

```ts
readonly pageIndex = signal(0);
```

That gives pages of 10 rows, with no page-size picker.

Import `ImsPagination` and `ImsPagePipe`. Sort and filter the whole list first,
and cut it into pages last. Set `pageIndex` to `0` when the sort or the filter
changes, or the reader lands in the middle of the new order.

### Another page size

Give the bar and the pipe the same one:

```html
@for (policy of policies() | imsPage: pageIndex() : 20; track policy.id) {…}

<ims-pagination [length]="policies().length" [(pageIndex)]="pageIndex" [pageSize]="20"/>
```

### A page-size picker

Shows only when `pageSizeOptions` is given. Bind `pageSize` both ways, and pass
it to the pipe:

```html
@for (policy of policies() | imsPage: pageIndex() : pageSize(); track policy.id) {…}

<ims-pagination
    [length]="policies().length"
    [(pageIndex)]="pageIndex"
    [(pageSize)]="pageSize"
    [pageSizeOptions]="[10, 25, 50]"
/>
```

```ts
readonly pageSize = signal(10);
```

### Pages from a server

Leave the pipe out, bind the server's total to `length`, and load a page when
`pageIndex` or `pageSize` changes. Read both in one `computed`, since a new page
size can change the two together, and cancel the request a newer one replaces:

```ts
private readonly request = computed(() => ({pageIndex: this.pageIndex(), pageSize: this.pageSize()}));
readonly page = toSignal(toObservable(this.request).pipe(switchMap((request) => this.load(request))));
```

```html
<ims-pagination [length]="page()?.total ?? null" [(pageIndex)]="pageIndex" [(pageSize)]="pageSize"/>
```

Sorting has to happen on the server too: `imsGridSort` would only sort the page
it is given.

### Turning the page from outside the bar

`next()`, `previous()` and `goTo(pageIndex)` do what the bar's own buttons do.
Call them in a template through a reference:

```html
<button type="button" ims-button (click)="pagination.previous()">הקודם</button>
<button type="button" ims-button (click)="pagination.next()">הבא</button>
<button type="button" ims-button (click)="pagination.goTo(0)">להתחלה</button>

<ims-pagination #pagination [length]="policies().length" [(pageIndex)]="pageIndex"/>
```

or in the class through a `viewChild`:

```ts
private readonly pagination = viewChild.required(ImsPagination);

showFirstPage(): void {
    this.pagination().goTo(0);
}
```

They keep to the pages that exist and do nothing while `disabled`. Setting the
bound `pageIndex` still works too, but `disabled` does not block it.

## API

| Member | Default | Purpose |
| --- | --- | --- |
| `length` | required | Rows in the whole list. `null` while not known: no range, and no page after the current one. |
| `[(pageIndex)]` | `0` | The current page, from `0`. |
| `[(pageSize)]` | `10` | Rows per page. |
| `pageSizeOptions` | `[]` | Sizes in the picker, which shows only when there are some. The size in force is added when missing. |
| `disabled` | `false` | Blocks paging, such as while a row has unsaved edits. Not needed while a page loads. |
| `labels` | `null` | Replaces individual texts of `IMS_PAGINATION_LABELS`. |
| `next()` | | Goes to the next page. Does nothing on the last one, or while `length` is `null`. |
| `previous()` | | Goes to the previous page. Does nothing on the first one. |
| `goTo(pageIndex)` | | Goes to a page, from `0`, or to the nearest one that exists. |
| `rows \| imsPage: pageIndex : pageSize` | `pageSize`: `10` | The rows of one page. |

`IMS_PAGINATION_LABELS` holds the texts for the whole application, in Hebrew by
default. With several bars on a page, give each its own `labels.navigation`, the
name assistive technology lists them by.

## Behavior

- **Too few rows.** When the current page no longer exists, the bar sets
  `pageIndex` to the last page that does, and `imsPage` already shows that page.
  An empty list leaves `pageIndex` alone, since a list still loading looks the
  same.
- **Page size.** A new size keeps the first row showing on the page.
- **Layout.** The page buttons are at the start edge, on the right in Hebrew,
  and the page-size picker and then the range at the end edge.
- **Page buttons.** At most seven slots, gaps included, all equally wide, so
  buttons do not move as the page changes. In the middle of a long list the
  current page keeps the center slot and the numbers slide into it. Near either
  end the numbers hold still and the square slides to the one picked.
- **Motion.** Only the numbers and the square are animated. The buttons are in
  their new slots at once, so quick clicks land, and a click during a slide goes
  on from where it is. A number changes colour as it crosses the square's edge.
  Nothing slides with reduced motion, or when the number of pages changes.
- **Narrow containers.** When everything does not fit on one line of its own
  width, not the window's, the bar shows "page 2 of 7" instead of the page
  buttons.
- **Width.** As wide as its container by default. `width: fit-content` makes it
  as wide as its content, the same on every page, and still compact without room.
- **Focus.** Buttons at either end are disabled with `aria-disabled` alone, so
  focus stays on "next" when it reaches the last page. That is why they carry
  the shared button classes but not `ims-button-icon`, which sets `disabled`.
- **Keyboard.** With focus on any of the page buttons, Left and Right turn the
  page the way the arrows on screen point, so Left is "next" in Hebrew, and Home
  and End go to the first and last page. Focus follows to the current page, or
  stays on the arrow it was on. Keys with a modifier are left to the browser.
- **Tooltips.** The arrows' tooltips name the page they lead to, not "next page",
  which is already their accessible name and would be read twice. A disabled
  arrow has none. The text is `labels.goToPage`.
- **Announcements.** The range is a `status`, read out when it changes.
- **Readonly.** Paging keeps working inside `ims-readonly`, locked or not: it
  edits nothing.

## Rows

- **A short last page.** Add `imsTableMinRows` to the `ims-table`, and it stays
  as tall as a full page of 10 rows, so the bar does not move. With another page
  size, bind it: `<ims-grid ims-table [imsTableMinRows]="pageSize()">`. For a list that may fit
  on one page, bind `policies().length > pageSize() ? pageSize() : 0` to keep no
  room for pages it does not have.
- **Selection.** Give each row of an interactive table an `imsTableRowValue`, so
  the selected row is still marked when its page comes back. Without one, the
  mark goes with the row when its page is left.
- **`FormArray`.** Rows on other pages keep their values, and their errors still
  make the form invalid, so say so where it always shows. Pass the array through
  `[imsGridSort]` and page its `sortedData()`: `imsPage` is pure, and
  `controls` is changed in place.
- **Template-driven forms.** Rows on other pages have no `ngModel`, so the form
  does not know about them. Use a reactive form.
- **`ims-tree-rows`.** Page the top level only, sorted first:
  `*imsTreeRow="let file of sort.sortRows(files()) | imsPage: pageIndex() : pageSize()"`.
  An `ims-tree-node` starts closed again when its page comes back, unless its
  `expanded` is bound.
- **Column widths.** A column sized by its content can change width between
  pages. Give header cells a `width` or `minWidth` to hold them still.
- **Virtual scrolling.** Use one or the other for a table.

## File Map

| File | Purpose |
| --- | --- |
| `ims-pagination.ts`, `ims-pagination.html` | `ImsPagination`, the bar. |
| `ims-page.pipe.ts` | `ImsPagePipe`. |
| `ims-pagination.types.ts` | The labels and their token. |
| `ims-pagination.utils.ts` | Page arithmetic shared by the two, and which page buttons show. |
| `ims-pagination-fit.ts` | Makes the bar compact when it does not fit on one line. |
| `ims-pagination-motion.ts` | Slides the numbers and the square. |
| `src/styles/ims-pagination.scss` | All presentation. Global, loaded from `src/styles.scss`. |
| `src/app/pages/pagination-demo/` | Live examples, routed at `/pagination`. |

Use only APIs available in Angular 18: no `linkedSignal`, and an `effect` that
writes a signal needs `allowSignalWrites`.
