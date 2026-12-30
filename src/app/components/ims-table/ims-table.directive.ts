import {
    afterNextRender,
    booleanAttribute,
    computed,
    contentChildren,
    DestroyRef,
    Directive,
    effect,
    ElementRef,
    forwardRef,
    inject,
    Injector,
    input,
    isDevMode,
    model,
    NgZone,
    numberAttribute,
    signal
} from '@angular/core';
import {CdkVirtualScrollViewport} from '@angular/cdk/scrolling';
import {IMS_PAGINATION_DEFAULT_PAGE_SIZE} from '../ims-pagination/ims-pagination.utils';
import {keepRoomForRows} from './ims-table-min-rows';
import {IMS_TABLE_ROW_ELEMENTS} from './ims-table-row.directive';
import {IMS_TABLE_CONTEXT, ImsTableContext, ImsTableRowRef} from './ims-table.tokens';


/**
 * The table's look: `default`, grey header and footer bands; `dark`, a
 * solid brand header; `dark-gradient`, the same brightening from the first
 * column to the last; `light`, pale blue bands.
 */
export type ImsTableVariation = 'default' | 'dark' | 'dark-gradient' | 'light';

/** Keys that move focus between rows. Enter and Space belong to the row itself. */
const NAVIGATION_KEYS: ReadonlySet<string> = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp']);
/** Those that go on toward the last row when they land on a disabled one. The others go on toward the first. */
const FORWARD_SEARCH_KEYS: ReadonlySet<string> = new Set(['ArrowDown', 'PageDown', 'Home']);
/** Rows moved by PageUp/PageDown when the scrollport or the row cannot be measured. */
const FALLBACK_PAGE_SIZE = 10;
/** Renders to wait for a virtual row scrolled toward before giving up on focusing it. */
const PENDING_FOCUS_RENDER_LIMIT = 10;

/** The rows keyboard navigation moves through, addressed by logical index. */
interface ImsTableRowDomain {
    /** Number of logical rows, rendered or not. */
    readonly count: number;

    /** Logical index of a rendered row, or `-1` when the row is not part of this domain. */
    indexOf(row: ImsTableRowRef): number;

    /** The rendered row at a logical index, or `null` when it is not rendered. */
    rowAt(index: number): ImsTableRowRef | null;
}

/** A walk over the rows for one that can take focus. */
interface ImsTableFocusSearch {
    /** Logical index to look at first. */
    readonly index: number;
    /** `1` to go on toward the last row, `-1` toward the first. */
    readonly step: number;
    /** Whether it already came to an end of the table and turned back, which it does once. */
    readonly turned: boolean;
}

/** A virtual viewport's rows: the rendered window of a longer list. */
interface ImsTableVirtualDomain extends ImsTableRowDomain {
    /** Rendered rows in on-screen order. */
    readonly rendered: readonly ImsTableRowRef[];
}

@Directive({
    selector: 'table[ims-table], ims-grid[ims-table]',
    standalone: true,
    exportAs: 'imsTable',
    providers: [
        {
            provide: IMS_TABLE_CONTEXT,
            useExisting: forwardRef(() => ImsTableDirective)
        }
    ],
    host: {
        'class': 'ims-table-new',
        '[class.ims-table-new--interactive]': 'imsTableInteractive()',
        '[class.ims-table-new--disabled]': 'imsTableDisabled()',
        '[class.ims-table-new--zebra]': 'imsTableZebra()',
        '[class.ims-table-new--dark]': 'imsTableVariation() === "dark"',
        '[class.ims-table-new--dark-gradient]': 'imsTableVariation() === "dark-gradient"',
        '[class.ims-table-new--light]': 'imsTableVariation() === "light"',
        '[attr.role]': 'role()',
        // Only a `grid` may carry it. The rows say it for themselves either way.
        '[attr.aria-disabled]': '(imsTableInteractive() && imsTableDisabled()) || null'
    }
})
/**
 * Opts a native `table` or an `ims-grid` into the IMS table look, and with
 * `imsTableInteractive` into row focus, keyboard navigation and row click outputs.
 *
 * The host gets `.ims-table-new`; all presentation lives in
 * `src/styles/ims-table.scss`. The class is not `.ims-table` because that name
 * already belongs to an existing table style this one must not collide with.
 *
 * Rows take part by carrying `ims-table-row`. In interactive mode the table is a
 * single tab stop: the active row has `tabindex="0"` and every other row `-1`.
 * Arrow keys, Home/End and PageUp/PageDown move between rows; Enter and Space
 * are handled by the row itself. Disabled rows are passed over.
 *
 * Inside an `ims-grid`, a `cdk-virtual-scroll-viewport` holding the rows is
 * supported: the active row is tracked by its data index, and moving past the
 * rendered window scrolls the viewport and focuses the row once it renders.
 * Every item in that viewport must be exactly one `ims-table-row`.
 *
 * `TSelected` is the type of the rows' `imsTableRowValue`, taken from what
 * `imsTableSelected` is bound to.
 */
export class ImsTableDirective<TSelected = unknown> implements ImsTableContext {
    /** Makes rows focusable, keyboard navigable, and emit `rowClick` and `rowDblclick`. */
    readonly imsTableInteractive = input<boolean, boolean | string | null | undefined>(false, {transform: booleanAttribute});
    /**
     * Disables every row: they look disabled, and in an interactive table cannot
     * be focused, clicked or selected. `imsTableRowDisabled` disables one row.
     * The selection stays, and so do sort headers and controls in cells.
     */
    readonly imsTableDisabled = input<boolean, boolean | string | null | undefined>(false, {transform: booleanAttribute});
    /**
     * The `imsTableRowValue` of the selected row, or `null` when none is or the
     * selected row has no value. A click or Space on an interactive row writes it.
     *
     * Optional: rows are marked as selected without it. Bind it to read the
     * selection, or to set it.
     */
    readonly imsTableSelected = model<TSelected | null>(null);
    /** Stripes every other body row, so the eye keeps to one line across a wide table. */
    readonly imsTableZebra = input<boolean, boolean | string | null | undefined>(false, {transform: booleanAttribute});
    /**
     * Rows the table keeps room for when it shows fewer, usually the page size,
     * so that what is below it does not move on a page with fewer rows. Without
     * this input, or with `0`, it keeps no room. With no value it is the default
     * page size of `ims-pagination`. Not for a virtual viewport, which has a
     * height of its own.
     */
    readonly imsTableMinRows = input<number, number | string | null | undefined>(0, {
        transform: (value) => numberAttribute(value, IMS_PAGINATION_DEFAULT_PAGE_SIZE)
    });
    /**
     * Colours of the header, the footer and the lines. Those besides
     * `default` also line numeric cells up on the right, so that decimals meet
     * in a right-to-left table, and tint a hovered row with its own accent.
     */
    readonly imsTableVariation = input<ImsTableVariation>('default');

    private readonly hostElement: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly isGridHost = this.hostElement.tagName === 'IMS-GRID';
    /**
     * ARIA role written on the host.
     *
     * Interactive tables are grids. A native table already is a table, so it
     * keeps its implicit role; an `ims-grid` has none and needs it said.
     */
    readonly role = computed(() => {
        if (this.imsTableInteractive()) {
            return 'grid';
        }

        return this.isGridHost ? 'table' : null;
    });

    private readonly viewports = contentChildren(CdkVirtualScrollViewport, {descendants: true});
    /** The virtual viewport whose rows belong to this table, not to a table nested in one of its cells. */
    private readonly viewport = computed(() =>
        this.viewports().find((viewport) => this.ownsElement(viewport.elementRef.nativeElement)) ?? null
    );

    /**
     * The selected row when it has no `imsTableRowValue`: its item index in a
     * virtual viewport, where row elements are recycled, else the row itself.
     * Counts only while `imsTableSelected` is `null`.
     */
    private readonly selectedRowKey = signal<ImsTableRowRef | number | null>(null);
    private readonly rows = new Map<HTMLElement, ImsTableRowRef>();
    private readonly ngZone = inject(NgZone);
    private readonly injector = inject(Injector);
    /** The tab stop outside a virtual viewport, tracked by element so it survives sorting. */
    private activeRow: ImsTableRowRef | null = null;
    /** The tab stop inside a virtual viewport, tracked by data index because row elements are recycled. */
    private activeIndex = -1;
    /** The virtual row being scrolled to, to be focused once it renders. */
    private pendingFocus: ImsTableFocusSearch | null = null;
    private pendingFocusRenders = 0;
    private tabStopsDirty = false;
    private flushScheduled = false;
    private destroyed = false;

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.destroyed = true;
            this.pendingFocus = null;
        });

        effect(() => {
            this.imsTableInteractive();
            this.imsTableDisabled();
            // Until a row has had focus, Tab enters at the selected one.
            this.imsTableSelected();
            this.markTabStopsDirty();
        });

        // A virtual viewport reuses row elements for other items as it scrolls, so
        // which element is the tab stop has to be worked out again once the new
        // window has rendered.
        effect((onCleanup) => {
            const viewport = this.viewport();
            if (!viewport) {
                return;
            }

            const subscription = viewport.renderedRangeStream.subscribe(() => this.markTabStopsDirty());
            onCleanup(() => subscription.unsubscribe());
        });

        effect((onCleanup) => {
            const minRows = this.imsTableMinRows();
            if (minRows > 0 && !this.viewport()) {
                onCleanup(this.ngZone.runOutsideAngular(() => keepRoomForRows(this.hostElement, minRows)));
            }
        });

        // A control that appears inside a row after the row was synced — an @if
        // that turns true — would otherwise land back in the tab order.
        effect((onCleanup) => {
            if (!this.imsTableInteractive()) {
                return;
            }

            const observer = this.ngZone.runOutsideAngular(
                () => new MutationObserver((records) => this.onContentMutations(records))
            );
            observer.observe(this.hostElement, {childList: true, subtree: true});
            onCleanup(() => observer.disconnect());
        });
    }

    registerRow(row: ImsTableRowRef): void {
        this.rows.set(row.element, row);
        this.markTabStopsDirty();
    }

    unregisterRow(row: ImsTableRowRef): void {
        if (this.rows.get(row.element) === row) {
            this.rows.delete(row.element);
        }
        if (this.activeRow === row) {
            this.activeRow = null;
        }
        if (this.selectedRowKey() === row) {
            this.selectedRowKey.set(null);
        }
        this.markTabStopsDirty();
    }

    refreshTabStops(): void {
        this.markTabStopsDirty();
    }

    activateRow(row: ImsTableRowRef): void {
        this.pendingFocus = null;
        this.setActiveRow(row);
        this.syncTabStops();
    }

    isRowSelected(row: ImsTableRowRef): boolean {
        const selected = this.imsTableSelected() ?? null;
        const value = row.imsTableRowValue() ?? null;
        return value === null ? selected === null && this.selectedRowKey() === rowKey(row) : selected === value;
    }

    selectRow(row: ImsTableRowRef): void {
        const value = row.imsTableRowValue() ?? null;
        this.selectedRowKey.set(value === null ? rowKey(row) : null);
        // A row cannot name its table's `TSelected`, so its value arrives untyped.
        this.imsTableSelected.set(value as TSelected | null);
    }

    navigate(row: ImsTableRowRef, event: KeyboardEvent): boolean {
        if (!this.imsTableInteractive() || !NAVIGATION_KEYS.has(event.key)) {
            return false;
        }

        const viewport = this.viewport();
        const virtual = viewport !== null && viewport.elementRef.nativeElement.contains(row.element);
        if (viewport && !virtual) {
            // A table with a virtual body navigates that body only. A row outside
            // it, such as a totals row, is still clickable but not on the path.
            return false;
        }

        const virtualDomain = virtual ? this.virtualDomain(viewport) : null;
        const domain = virtualDomain ?? this.plainDomain();
        const current = domain.indexOf(row);
        if (current < 0 || domain.count === 0) {
            return false;
        }

        const target = findFocusable(domain, {
            index: clamp(this.resolveTargetIndex(event.key, current, domain.count, row), 0, domain.count - 1),
            step: FORWARD_SEARCH_KEYS.has(event.key) ? 1 : -1,
            turned: false
        });
        if (!target || target.index === current) {
            // Still handled: with no row to move to the key does nothing, and
            // must not fall through to scrolling the page instead.
            return true;
        }

        const targetRow = domain.rowAt(target.index);
        if (targetRow) {
            this.focusRow(targetRow);
        } else if (viewport && virtualDomain) {
            this.revealVirtualRow(viewport, virtualDomain, target);
        }

        return true;
    }

    private resolveTargetIndex(key: string, current: number, count: number, row: ImsTableRowRef): number {
        switch (key) {
            case 'ArrowDown':
                return current + 1;
            case 'ArrowUp':
                return current - 1;
            case 'Home':
                return 0;
            case 'End':
                return count - 1;
            case 'PageDown':
                return current + this.pageSize(row);
            case 'PageUp':
                return current - this.pageSize(row);
            default:
                return current;
        }
    }

    /** Rows in one visible page, less one so the row moved from stays in view. */
    private pageSize(row: ImsTableRowRef): number {
        const rowHeight = row.element.getBoundingClientRect().height;
        const viewport = this.viewport();
        const visibleHeight = viewport ? viewport.getViewportSize() : resolveScrollportHeight(row.element);
        if (!(rowHeight > 0) || !(visibleHeight > 0)) {
            return FALLBACK_PAGE_SIZE;
        }

        return Math.max(1, Math.floor(visibleHeight / rowHeight) - 1);
    }

    private focusRow(row: ImsTableRowRef): void {
        this.setActiveRow(row);
        this.syncTabStops();
        row.element.focus();
    }

    private setActiveRow(row: ImsTableRowRef): void {
        const viewport = this.viewport();
        if (viewport && viewport.elementRef.nativeElement.contains(row.element)) {
            this.activeIndex = this.virtualDomain(viewport).indexOf(row);
            return;
        }

        this.activeRow = row;
    }

    /**
     * Scrolls a virtual viewport until the row at `target` is rendered, then
     * leaves focusing it to the next render.
     *
     * The viewport only re-measures on a scroll event, which arrives a frame
     * later — and never, in a hidden tab. `checkViewportSize()` makes it read the
     * new offset now, so the range is already updated when this returns.
     */
    private revealVirtualRow(
        viewport: CdkVirtualScrollViewport,
        domain: ImsTableVirtualDomain,
        target: ImsTableFocusSearch
    ): void {
        const index = target.index;
        this.activeIndex = index;
        this.pendingFocus = target;
        this.pendingFocusRenders = 0;
        this.scheduleFlush();

        const rowHeight = domain.rendered[0]?.element.getBoundingClientRect().height ?? 0;
        if (rowHeight > 0) {
            // The least scroll that brings the row into view, so moving one row
            // past the bottom edge lands it at the bottom rather than the top.
            const viewportSize = viewport.getViewportSize();
            const scrollOffset = viewport.measureScrollOffset('top');
            const rowStart = index * rowHeight;
            const rowEnd = rowStart + rowHeight;
            if (rowStart < scrollOffset) {
                viewport.scrollToOffset(rowStart);
            } else if (rowEnd > scrollOffset + viewportSize) {
                viewport.scrollToOffset(Math.max(0, rowEnd - viewportSize));
            }
        } else {
            viewport.scrollToIndex(index);
        }

        viewport.checkViewportSize();
    }

    /**
     * Scrolls on from inside a render hook, once that render is over. Until then
     * the viewport still counts its own last update as pending, and drops a new
     * range without rendering it.
     */
    private revealAfterRender(
        viewport: CdkVirtualScrollViewport,
        domain: ImsTableVirtualDomain,
        target: ImsTableFocusSearch
    ): void {
        this.pendingFocus = target;
        void Promise.resolve().then(() => {
            // Something else may have taken focus, or the table be gone.
            if (this.pendingFocus === target) {
                this.revealVirtualRow(viewport, domain, target);
            }
        });
    }

    private markTabStopsDirty(): void {
        this.tabStopsDirty = true;
        this.scheduleFlush();
    }

    /**
     * Runs the pending work once the next render has put the rows in the DOM.
     *
     * Booked per need with `afterNextRender` rather than kept with a hook on
     * every render: the table has nothing to do on most renders, and
     * `afterNextRender` is the same API from Angular 18 on, where the
     * every-render hook has changed name.
     */
    private scheduleFlush(): void {
        // Rows written straight into the table's own view unregister after it is
        // destroyed, when a render can no longer be waited for.
        if (this.flushScheduled || this.destroyed) {
            return;
        }

        this.flushScheduled = true;
        afterNextRender(
            () => {
                this.flushScheduled = false;
                this.flushAfterRender();
            },
            {injector: this.injector}
        );
    }

    private flushAfterRender(): void {
        if (this.pendingFocus) {
            this.flushPendingFocus(this.pendingFocus);
        }

        if (this.tabStopsDirty) {
            this.tabStopsDirty = false;
            this.syncTabStops();
        }
    }

    private flushPendingFocus(pending: ImsTableFocusSearch): void {
        const viewport = this.viewport();
        const domain = viewport ? this.virtualDomain(viewport) : null;
        if (viewport && domain?.rowAt(pending.index)) {
            this.pendingFocus = null;
            // Whether a row is disabled is known only once it renders. When this
            // one is, go on from it, which can lead out of the window again.
            const target = findFocusable(domain, pending);
            const row = target && domain.rowAt(target.index);
            if (row) {
                this.focusRow(row);
            } else if (target) {
                this.revealAfterRender(viewport, domain, target);
            }
            return;
        }

        this.pendingFocusRenders += 1;
        if (!viewport || this.pendingFocusRenders >= PENDING_FOCUS_RENDER_LIMIT) {
            this.pendingFocus = null;
            return;
        }

        // Not rendered yet: CDK renders the new window in a render of its own,
        // after this one. Wait for that.
        this.scheduleFlush();
    }

    /**
     * Gives the tab stop `tabindex="0"` and every other row `-1`. Clears both on
     * a disabled row, which not even a click may focus, and on every row when
     * the table is not interactive. The controls in those rows are the page's to
     * disable: they stay in the tab order, or only the pointer could reach them.
     */
    private syncTabStops(): void {
        const rows = this.connectedRows();
        const viewport = this.viewport();
        if (viewport) {
            this.syncVirtualRowIndexes(viewport);
        }

        if (!this.imsTableInteractive() || this.imsTableDisabled()) {
            for (const row of rows) {
                row.setTabIndex(null);
                row.setContentTabbable(true);
            }
            return;
        }

        const active = this.renderedActiveRow(rows, viewport);
        const tabStop = this.resolveTabStop(rows, viewport, active);
        // A row disabled while it has focus would drop it to the page, and the
        // keyboard user's place with it.
        const focused = this.hostElement.ownerDocument.activeElement;
        const handFocusOver = !this.pendingFocus && active?.disabled() && active.element === focused;
        for (const row of rows) {
            const disabled = row.disabled();
            row.setTabIndex(disabled ? null : row === tabStop ? 0 : -1);
            row.setContentTabbable(disabled || row === tabStop);
        }

        if (handFocusOver) {
            tabStop?.element.focus();
        }
    }

    private onContentMutations(records: readonly MutationRecord[]): void {
        const touched = new Set<ImsTableRowRef>();
        for (const record of records) {
            const target = record.target instanceof Element ? record.target : record.target.parentElement;
            const rowElement = target?.closest<HTMLElement>(IMS_TABLE_ROW_ELEMENTS);
            const row = rowElement ? this.rows.get(rowElement) : undefined;
            if (row) {
                touched.add(row);
            }
        }

        for (const row of touched) {
            row.refreshContentTabbable();
        }
    }

    /** The row that last had focus, or `null` before there is one and while it is not rendered. */
    private renderedActiveRow(
        rows: readonly ImsTableRowRef[],
        viewport: CdkVirtualScrollViewport | null
    ): ImsTableRowRef | null {
        if (viewport) {
            return this.virtualDomain(viewport).rowAt(this.activeIndex);
        }

        return this.activeRow && rows.includes(this.activeRow) ? this.activeRow : null;
    }

    /**
     * The row Tab lands on: the active one, or the nearest to it when it is
     * disabled, else the first selected row, else the first row. Never a
     * disabled one.
     */
    private resolveTabStop(
        rows: readonly ImsTableRowRef[],
        viewport: CdkVirtualScrollViewport | null,
        active: ImsTableRowRef | null
    ): ImsTableRowRef | null {
        if (active && !active.disabled()) {
            return active;
        }

        const ordered = viewport ? this.virtualDomain(viewport).rendered : sortByDocumentOrder(rows);
        if (active) {
            const focusable = (row: ImsTableRowRef): boolean => !row.disabled() && isVisibleRow(row);
            const position = ordered.indexOf(active);
            return ordered.slice(position + 1).find(focusable)
                ?? ordered.slice(0, position).reverse().find(focusable)
                ?? null;
        }

        const enabled = ordered.filter((row) => !row.disabled());
        return enabled.find(isSelectedRow) ?? enabled[0] ?? null;
    }

    /**
     * Tells assistive technology where each rendered row sits in the whole list
     * and how long the list is, since only a window of it exists in the DOM.
     */
    private syncVirtualRowIndexes(viewport: CdkVirtualScrollViewport): void {
        const headerRows = this.ownedElements('ims-grid-header, thead > tr');
        const footerRows = this.ownedElements('ims-grid-footer, tfoot > tr');
        const itemCount = viewport.getDataLength();

        this.hostElement.setAttribute('aria-rowcount', String(headerRows.length + itemCount + footerRows.length));
        headerRows.forEach((header, index) => header.setAttribute('aria-rowindex', String(index + 1)));
        footerRows.forEach((footer, index) =>
            footer.setAttribute('aria-rowindex', String(headerRows.length + itemCount + index + 1))
        );

        const domain = this.virtualDomain(viewport);
        for (const row of domain.rendered) {
            row.element.setAttribute('aria-rowindex', String(headerRows.length + domain.indexOf(row) + 1));
        }
    }

    private ownedElements(selector: string): HTMLElement[] {
        return Array.from(this.hostElement.querySelectorAll<HTMLElement>(selector)).filter((element) =>
            this.ownsElement(element)
        );
    }

    private plainDomain(): ImsTableRowDomain {
        const rows = sortByDocumentOrder(this.connectedRows().filter(isVisibleRow));
        return {
            count: rows.length,
            indexOf: (row) => rows.indexOf(row),
            rowAt: (index) => rows[index] ?? null
        };
    }

    /**
     * Maps rendered rows onto item indexes.
     *
     * Each row reports the index it is showing through `[ims-table-row]="i"`.
     * That stays true while CDK is between windows — the range already moved,
     * the rows not yet re-rendered — when counting from the start of the new
     * range would name the wrong element.
     *
     * Rows that do not report one are counted from the start of the rendered
     * range instead: CDK keeps its views in item order, so this holds except in
     * that moment between windows.
     */
    private virtualDomain(viewport: CdkVirtualScrollViewport): ImsTableVirtualDomain {
        const viewportElement = viewport.elementRef.nativeElement;
        const rendered = sortByDocumentOrder(
            this.connectedRows().filter((row) => viewportElement.contains(row.element))
        );
        const count = viewport.getDataLength();

        if (rendered.every((row) => row.index() !== null)) {
            return {
                rendered,
                count,
                indexOf: (row) => (rendered.includes(row) ? row.index() ?? -1 : -1),
                rowAt: (index) => rendered.find((row) => row.index() === index) ?? null
            };
        }

        warnMissingRowIndex();
        const start = viewport.getRenderedRange().start;
        return {
            rendered,
            count,
            indexOf: (row) => {
                const position = rendered.indexOf(row);
                return position < 0 ? -1 : start + position;
            },
            rowAt: (index) => (index < start ? null : rendered[index - start] ?? null)
        };
    }

    /** Registered rows that are in the document. A virtual viewport detaches the ones it caches. */
    private connectedRows(): ImsTableRowRef[] {
        return Array.from(this.rows.values()).filter((row) => row.element.isConnected);
    }

    /** Whether the nearest table around `element` is this one rather than one nested inside it. */
    private ownsElement(element: HTMLElement): boolean {
        return element.parentElement?.closest('.ims-table-new') === this.hostElement;
    }
}

let missingRowIndexWarned = false;

function warnMissingRowIndex(): void {
    if (missingRowIndexWarned || !isDevMode()) {
        return;
    }

    missingRowIndexWarned = true;
    console.warn(
        'ims-table: rows in a virtual viewport should bind their item index, as in ' +
        '<ims-grid-row [ims-table-row]="i" *cdkVirtualFor="let item of items; let i = index">. ' +
        'Without it, keyboard focus and the selected mark can land on the wrong row while the viewport re-renders.'
    );
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/**
 * The first row from `search.index` on that is not disabled, looking the other
 * way when there is none up to the end. A virtual row that is not rendered
 * counts as found, since only rendering it tells whether it is disabled.
 */
function findFocusable(domain: ImsTableRowDomain, search: ImsTableFocusSearch): ImsTableFocusSearch | null {
    const {step, turned} = search;
    for (let index = search.index; index >= 0 && index < domain.count; index += step) {
        if (!domain.rowAt(index)?.disabled()) {
            return {index, step, turned};
        }
    }

    return turned ? null : findFocusable(domain, {index: search.index - step, step: -step, turned: true});
}

/** What identifies a row that has no `imsTableRowValue`. */
function rowKey(row: ImsTableRowRef): ImsTableRowRef | number {
    return row.index() ?? row;
}

/** Selected by either hook the stylesheet paints: the ARIA attribute or the class. */
function isSelectedRow(row: ImsTableRowRef): boolean {
    return row.element.getAttribute('aria-selected') === 'true'
        || row.element.classList.contains('ims-selected');
}

/**
 * A row inside a collapsed panel cannot take focus, so arrow keys pass over it.
 * That includes one collapsed with `visibility: hidden`, as nested tree rows are.
 */
function isVisibleRow(row: ImsTableRowRef): boolean {
    const element = row.element;
    return typeof element.checkVisibility === 'function' ? element.checkVisibility({visibilityProperty: true}) : true;
}

function sortByDocumentOrder(rows: readonly ImsTableRowRef[]): ImsTableRowRef[] {
    return [...rows].sort((left, right) =>
        left.element.compareDocumentPosition(right.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    );
}

/** Height of the nearest ancestor that scrolls vertically, or of the window when none does. */
function resolveScrollportHeight(element: HTMLElement): number {
    const view = element.ownerDocument.defaultView;
    let ancestor = element.parentElement;
    while (ancestor) {
        const overflowY = view?.getComputedStyle(ancestor).overflowY;
        const scrolls = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
        if (scrolls && ancestor.scrollHeight > ancestor.clientHeight) {
            return ancestor.clientHeight;
        }

        ancestor = ancestor.parentElement;
    }

    return view?.innerHeight ?? 0;
}
