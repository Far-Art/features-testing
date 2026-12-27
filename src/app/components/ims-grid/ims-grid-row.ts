import {CdkVirtualScrollViewport} from '@angular/cdk/scrolling';
import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    contentChildren,
    DestroyRef,
    effect,
    ElementRef,
    forwardRef,
    inject,
    Injector,
    input,
    NgZone,
    Signal,
    signal,
    TemplateRef,
    untracked
} from '@angular/core';
import {ImsGridCell} from './ims-grid-cell';
import {
    IMS_GRID_CONTEXT,
    IMS_GRID_ROW_CONTEXT,
    IMS_GRID_ROW_LEAD,
    ImsGridAppearance,
    ImsGridRowContext,
    ImsGridRowLeadContext
} from './ims-grid.tokens';

/** Marks a header with nothing to show. The stylesheet takes it out of the layout. */
const EMPTY_HEADER_CLASS = 'ims-grid-header--empty';

@Component({
    selector: 'ims-grid-row, ims-grid-header, ims-grid-footer',
    standalone: true,
    template: '<ng-content/>',
    host: {
        '[attr.appearance]': 'effectiveAppearance()',
        '[attr.role]': 'role()'
    },
    providers: [
        {
            provide: IMS_GRID_ROW_CONTEXT,
            useExisting: forwardRef(() => ImsGridRow)
        }
    ],
    changeDetection: ChangeDetectionStrategy.OnPush
})
/**
 * Logical grid row/header that participates in an owning `ims-grid` subgrid.
 *
 * `ims-grid-header` contributes column sizing metadata, and takes no space
 * while it has no content of its own to show. `ims-grid-footer` is a
 * closing row, such as totals, laid out like a body row. `ims-grid-row`
 * contributes body cells and can contain nested wrappers; CSS `:has()` turns
 * those wrappers into subgrid bridges.
 */
export class ImsGridRow implements ImsGridRowContext {
    /** Optional header appearance override. Ignored for body rows. */
    readonly appearance = input<ImsGridAppearance | undefined>(undefined);
    /** Number of cells in this row's largest direct cell container. */
    readonly cellCount: Signal<number> = computed(() => this.resolveMaxContainerCellCount(this.ownCells()));
    private readonly destroyRef = inject(DestroyRef);
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly grid = inject(IMS_GRID_CONTEXT, {optional: true});
    private readonly lead = inject(IMS_GRID_ROW_LEAD, {optional: true});
    /** Header appearance after applying the optional row override over the root grid value. */
    readonly effectiveAppearance: Signal<ImsGridAppearance | null> = computed(() => {
        if (!this.isHeaderRow) {
            return null;
        }

        return this.appearance() ?? this.grid?.appearance() ?? 'default';
    });
    private readonly cells = contentChildren(ImsGridCell, {descendants: true});
    private readonly injector = inject(Injector);
    private readonly zone = inject(NgZone);
    /**
     * Bumped after a render. Which cells are this row's own is read from the
     * DOM, and a cell projected through another component — an expansion
     * panel's header, written in the row — reaches the row there only once
     * that component has rendered, after the effect below first runs. Reading
     * this in {@link ownCells} makes the row count and index its cells again
     * once they are in place.
     */
    private readonly layoutVersion = signal(0);
    /** `row` once the owning grid is an `ims-table`; a layout grid's rows have no role. */
    readonly role: Signal<'row' | null> = computed(() => (this.grid?.semantics() ? 'row' : null));

    constructor() {
        this.grid?.registerRow(this);

        const viewport = inject(CdkVirtualScrollViewport, {optional: true});
        if (viewport) {
            this.grid?.registerViewport(viewport);
        }

        this.destroyRef.onDestroy(() => {
            this.grid?.unregisterRow(this);
        });

        // The cells' index signals are written untracked rather than under
        // `allowSignalWrites`. Angular 18 needs one of the two to let an effect
        // write; later versions need neither, and in development log a
        // deprecation warning for every effect created with the flag — one per
        // row, which a virtual viewport creating rows as it scrolls turned into
        // a stream of console calls on the scroll path.
        effect(() => {
            const cells = this.ownCells();
            untracked(() => this.assignColumnIndexes(cells));
        });

        effect(() => {
            this.cells();
            afterNextRender(() => this.layoutVersion.update((version) => version + 1), {injector: this.injector});
        });

        if (this.isHeaderRow) {
            afterNextRender(() => this.trackHeaderContent());
        }
    }

    /**
     * Keeps {@link EMPTY_HEADER_CLASS} on the header while it has nothing to show.
     *
     * Read from the DOM, because what a cell projects is not known to Angular
     * here, and `:empty` in CSS does not match a cell whose binding came out
     * blank with whitespace around it. Written straight to the host: the
     * observer runs before paint, so the header never shows in between.
     */
    private trackHeaderContent(): void {
        const update = () => this.hostElement.classList.toggle(EMPTY_HEADER_CLASS, !hasVisibleContent(this.hostElement));
        update();

        this.zone.runOutsideAngular(() => {
            const observer = new MutationObserver(update);
            observer.observe(this.hostElement, {childList: true, characterData: true, subtree: true});
            this.destroyRef.onDestroy(() => observer.disconnect());
        });
    }

    /** Returns cells whose nearest grid row/header is this row. */
    private ownCells(): readonly ImsGridCell[] {
        this.layoutVersion();
        return this.cells().filter((cell) => this.belongsToThisRow(cell));
    }

    /** Excludes cells projected into nested rows from this row's calculations. */
    private belongsToThisRow(cell: ImsGridCell): boolean {
        const nearestRow = cell.getHostElement().closest('ims-grid-row, ims-grid-header, ims-grid-footer');
        return nearestRow === this.hostElement;
    }

    /** Assigns logical column indexes independently for each direct cell container. */
    private assignColumnIndexes(cells: readonly ImsGridCell[]): void {
        const cellsByContainer = this.groupCellsByContainer(cells);
        for (const containerCells of cellsByContainer.values()) {
            containerCells.forEach((cell, index) => cell.setColumnIndex(index));
        }
    }

    /** Groups cells by their direct parent so wrapped header/body content can index independently. */
    private groupCellsByContainer(cells: readonly ImsGridCell[]): Map<HTMLElement, ImsGridCell[]> {
        const map = new Map<HTMLElement, ImsGridCell[]>();
        for (const cell of cells) {
            const container = cell.parentElement ?? this.hostElement;
            const group = map.get(container);
            if (group) {
                group.push(cell);
            } else {
                map.set(container, [cell]);
            }
        }

        return map;
    }

    /** Finds the largest direct cell container, used as this row's logical column count. */
    private resolveMaxContainerCellCount(cells: readonly ImsGridCell[]): number {
        const grouped = this.groupCellsByContainer(cells);
        let max = 0;
        for (const group of grouped.values()) {
            let groupColumnCount = group.length;
            for (const cell of group) {
                const explicitColumnCount = cell.minimumExplicitColumnCount;
                if (explicitColumnCount !== null && explicitColumnCount > groupColumnCount) {
                    groupColumnCount = explicitColumnCount;
                }
            }

            if (groupColumnCount > max) {
                max = groupColumnCount;
            }
        }

        return max;
    }

    /** Uses the first direct cell container as the source for header column track metadata. */
    private resolvePrimaryContainerCells(cells: readonly ImsGridCell[]): readonly ImsGridCell[] {
        if (cells.length === 0) {
            return [];
        }

        const primaryContainer = cells[0].parentElement ?? this.hostElement;
        return cells.filter((cell) => (cell.parentElement ?? this.hostElement) === primaryContainer);
    }

    /** Whether this instance was created from the `ims-grid-header` selector. */
    readonly isHeaderRow = this.hostElement.tagName === 'IMS-GRID-HEADER';

    /** Header column count reported to the root grid, or `0` for body rows. */
    readonly headerCellCount: Signal<number> = computed(() =>
        this.isHeaderRow ? this.resolveMaxContainerCellCount(this.ownCells()) : 0
    );

    /** Returns the row/header host element. */
    getHostElement(): HTMLElement {
        return this.hostElement;
    }

    /** Returns the CSS track declared by the header cell at `columnIndex`, when set. */
    resolveColumnTrack(columnIndex: number): string | null {
        const cells = this.resolvePrimaryContainerCells(this.ownCells());
        return cells[columnIndex]?.columnTrackCss ?? null;
    }

    /** Returns the row's lead for its first cell, and nothing for the others or in a row without one. */
    resolveLead(cell: HTMLElement): TemplateRef<ImsGridRowLeadContext> | null {
        const template = this.lead?.();
        return template && this.ownCells()[0]?.getHostElement() === cell ? template : null;
    }

}

/**
 * Whether a header holds any text, or any innermost element besides its cells.
 * An element without text still counts: it may be an icon or a control.
 */
function hasVisibleContent(header: HTMLElement): boolean {
    return !!header.textContent?.trim()
        || Array.from(header.querySelectorAll('*'))
                .some((element) => element.childElementCount === 0 && element.localName !== 'ims-grid-cell');
}
