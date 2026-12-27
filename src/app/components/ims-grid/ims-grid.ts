import {CdkVirtualScrollViewport} from '@angular/cdk/scrolling';
import {ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, forwardRef, inject, input, NgZone, Signal, signal} from '@angular/core';
import {IMS_TABLE_CONTEXT} from '../ims-table/ims-table.tokens';
import {IMS_GRID_CONTEXT, IMS_GRID_ROW_LEAD, ImsGridAppearance, ImsGridContext, ImsGridRowContext, ImsGridSemantics} from './ims-grid.tokens';

/** The end rail as it appears in a column template. */
const END_RAIL = 'var(--ims-grid-offset-end)';

@Component({
    selector: 'ims-grid',
    standalone: true,
    template: '<ng-content/>',
    host: {
        '[style.--ims-grid-column-gap]': 'columnGap()',
        '[style.--ims-grid-offset-start]': 'offsetStartCss()',
        '[style.--ims-grid-offset-end]': 'offsetEndCss()',
        '[style.--ims-grid-template]': 'resolvedColumnTemplate()',
        '[style.--ims-grid-host-template]': 'hostColumnTemplate()',
        '[style.row-gap]': 'rowGap()',
        '[attr.appearance]': 'appearance()'
    },
    providers: [
        {
            provide: IMS_GRID_CONTEXT,
            useExisting: forwardRef(() => ImsGrid)
        },
        {
            provide: IMS_GRID_ROW_LEAD,
            useValue: null
        }
    ],
    changeDetection: ChangeDetectionStrategy.OnPush
})
/**
 * Root grid container that owns the shared column template for `ims-grid-row`,
 * `ims-grid-header`, `ims-grid-footer`, and nested subgrid wrappers.
 *
 * The component intentionally keeps layout state at the root and exposes it
 * through CSS custom properties so projected rows can align with the header
 * using CSS `subgrid`.
 */
export class ImsGrid implements ImsGridContext {
    /**
     * Horizontal gutter track between logical columns.
     *
     * Unset leaves the gutter to the stylesheet: 3px on a bare grid, none on an
     * `ims-table`, whose cells pad themselves instead. A value given here is
     * written inline and wins over both.
     */
    readonly gap = input<string | number | undefined>(undefined, {alias: 'columnGap'});
    /** Vertical gap between top-level grid rows. */
    readonly rowGapInput = input<string | number>(0, {alias: 'rowGap'});
    /** Start rail track applied once on the root grid without shrinking full-width children. */
    readonly offsetStart = input<string | number>(0);
    /** End rail track applied once on the root grid without shrinking full-width children. */
    readonly offsetEnd = input<string | number>(0);
    /**
     * Track used for columns without header sizing.
     *
     * `auto` mirrors table auto-layout: intrinsic contributions from header and
     * body subgrid cells establish the column width, then remaining space may
     * be distributed across auto tracks.
     */
    readonly defaultColumnTrack = input<string>('auto');
    /**
     * Optional complete CSS grid-template-columns override.
     *
     * This is an advanced escape hatch. The default template includes offset
     * rails and explicit gutter tracks, which is what `ims-grid-cell` indexes
     * against. Custom templates should preserve that track structure, and end
     * in `var(--ims-grid-offset-end)`: around a virtual viewport, that rail is
     * where the grid makes room for the scrollbar.
     */
    readonly columnTemplate = input<string | undefined>(undefined);
    /** Appearance marker mirrored to `appearance` attribute on host. */
    readonly appearance = input<ImsGridAppearance>('default');
    /** Normalized CSS length for the column gutter track custom property, or `null` to leave it to CSS. */
    readonly columnGap: Signal<string | null> = computed(() => {
        const gap = this.gap();
        return gap === undefined ? null : toCssLength(gap);
    });
    /** Normalized CSS length for the host row gap style. */
    readonly rowGap: Signal<string> = computed(() => toCssLength(this.rowGapInput()));
    /** Normalized CSS length for the root start rail. */
    readonly offsetStartCss: Signal<string> = computed(() => toCssLength(this.offsetStart()));
    /** Normalized CSS length for the root end rail. */
    readonly offsetEndCss: Signal<string> = computed(() => toCssLength(this.offsetEnd()));
    private readonly destroyRef = inject(DestroyRef);
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly zone = inject(NgZone);
    private readonly rows = signal<readonly ImsGridRowContext[]>([]);
    /** A viewport around the whole grid, when it is nested in a virtual row: not one of its own. */
    private readonly outerViewport = inject(CdkVirtualScrollViewport, {optional: true});
    /** Scrollbar width of each virtual viewport inside the grid, by viewport element. */
    private readonly scrollbarWidths = new Map<Element, number>();
    private viewportObserver: ResizeObserver | null = null;
    /** An `ims-table` directive on this same host, which turns the grid from a layout into a table. */
    private readonly table = inject(IMS_TABLE_CONTEXT, {self: true, optional: true});
    /** ARIA semantics passed down to rows and cells: none for a layout grid. */
    readonly semantics: Signal<ImsGridSemantics> = computed(() => {
        if (!this.table) {
            return null;
        }

        return this.table.imsTableInteractive() ? 'grid' : 'table';
    });
    /** Maximum logical column count across header rows, falling back to body rows. */
    readonly columnCount: Signal<number> = computed(() => {
        const rows = this.rows();
        if (rows.length === 0) {
            return 0;
        }

        const headerCounts = rows.map((row) => row.headerCellCount()).filter((count) => count > 0);
        if (headerCounts.length > 0) {
            return Math.max(...headerCounts);
        }

        return Math.max(...rows.map((row) => row.cellCount()));
    });

    /** Adds a row/header to the root grid's column calculations. */
    registerRow(row: ImsGridRowContext): void {
        this.rows.update((rows) => rows.includes(row) ? rows : [...rows, row]);
    }

    /** Removes a row/header from the root grid's column calculations. */
    unregisterRow(row: ImsGridRowContext): void {
        this.rows.update((rows) => rows.filter((current) => current !== row));
    }

    /**
     * Follows the scrollbar width of a virtual viewport inside this grid.
     *
     * The viewport's rows are laid out in what its scrollbar leaves, while the
     * header and the footer have the grid's full width. The grid adds the
     * scrollbar's width to its own end rail, so both share out the same width
     * among the columns. Every row in the viewport calls this as it is created;
     * only the first call does anything.
     */
    registerViewport(viewport: CdkVirtualScrollViewport): void {
        const element = viewport.elementRef.nativeElement;
        if (viewport === this.outerViewport || this.scrollbarWidths.has(element) || typeof ResizeObserver === 'undefined') {
            return;
        }

        this.scrollbarWidths.set(element, 0);
        // The content box shrinks when a scrollbar appears, so this also fires
        // when the list grows past the viewport or is filtered to fit in it.
        this.zone.runOutsideAngular(() => {
            this.viewportObserver ??= new ResizeObserver((entries) => this.updateScrollbarGutter(entries));
            this.viewportObserver.observe(element);
        });
    }

    /**
     * CSS `grid-template-columns` value applied to the root grid.
     *
     * A header cell `width` is authoritative. Otherwise header and body cell
     * intrinsic sizes both contribute, with optional minWidth/maxWidth
     * constraints. Offset inputs are modeled as real grid tracks so components
     * spanning the whole grid keep their natural width while cells align inside
     * the offset rails.
     */
    readonly resolvedColumnTemplate: Signal<string> = computed(() => {
        const explicitTemplate = this.columnTemplate()?.trim();
        if (explicitTemplate) {
            return explicitTemplate;
        }

        const columnCount = this.columnCount();
        if (columnCount <= 0) {
            return 'none';
        }

        const headerRow = this.rows().find((row) => row.headerCellCount() > 0);
        const defaultTrack = this.defaultColumnTrack().trim() || 'auto';
        const columnTracks: string[] = [];
        for (let index = 0; index < columnCount; index += 1) {
            columnTracks.push(headerRow?.resolveColumnTrack(index) ?? defaultTrack);
        }

        // A table paints its rows edge to edge inside its frame. When no column
        // can take the grid's leftover width, the end rail takes it, so the
        // rows, the header band and the separators still reach the frame.
        const fillEndRail = this.semantics() !== null && !columnTracks.some(isGrowingTrack);
        return buildTemplateWithOffsetRails(columnTracks, fillEndRail);
    });

    /**
     * The template the grid itself is laid out on: the shared one, with the
     * scrollbar of a virtual viewport added to the end rail. The viewport's rows
     * use the shared one, since the scrollbar is already out of their width.
     */
    protected readonly hostColumnTemplate: Signal<string> = computed(() =>
        this.resolvedColumnTemplate().replaceAll(END_RAIL, `calc(${END_RAIL} + var(--ims-grid-scrollbar-gutter))`)
    );

    constructor() {
        const document = this.hostElement.ownerDocument;
        const onCopy = (event: ClipboardEvent) => this.onCopy(event);
        document.addEventListener('copy', onCopy);
        this.destroyRef.onDestroy(() => {
            document.removeEventListener('copy', onCopy);
            this.viewportObserver?.disconnect();
        });
    }

    /**
     * Written straight to the host rather than through a signal: the observer
     * runs after layout and before paint, so the header moves in the same frame
     * the scrollbar appears in.
     */
    private updateScrollbarGutter(entries: readonly ResizeObserverEntry[]): void {
        for (const {target, borderBoxSize, contentBoxSize} of entries) {
            if (target.isConnected) {
                this.scrollbarWidths.set(target, resolveScrollbarWidth(target, borderBoxSize[0], contentBoxSize[0]));
            } else {
                this.scrollbarWidths.delete(target);
                this.viewportObserver?.unobserve(target);
            }
        }

        const gutter = Math.max(0, ...this.scrollbarWidths.values());
        this.hostElement.style.setProperty('--ims-grid-scrollbar-gutter', `${gutter}px`);
    }

    /** Copies a selected grid range as tab/newline-delimited cell text. */
    onCopy(event: ClipboardEvent): void {
        const selectedText = resolveSelectedGridText(
            this.hostElement,
            this.hostElement.ownerDocument.getSelection()
        );
        if (selectedText === null || !event.clipboardData) {
            return;
        }

        event.clipboardData.setData('text/plain', selectedText);
        event.preventDefault();
    }
}

function buildTemplateWithOffsetRails(columnTracks: readonly string[], fillEndRail: boolean): string {
    const tracks = ['var(--ims-grid-offset-start)'];

    columnTracks.forEach((track, index) => {
        if (index > 0) {
            tracks.push('var(--ims-grid-column-gap)');
        }

        tracks.push(track);
    });

    tracks.push(fillEndRail ? `minmax(${END_RAIL}, 1fr)` : END_RAIL);

    return tracks.join(' ');
}

/**
 * What a vertical scrollbar takes from an element's width: the part of the
 * border box that is not content, padding or border. Unlike `offsetWidth -
 * clientWidth`, it is not rounded, and at a display scale such as 150% a
 * scrollbar is not a whole number of CSS pixels wide.
 */
function resolveScrollbarWidth(element: Element, borderBox: ResizeObserverSize, contentBox: ResizeObserverSize): number {
    const style = getComputedStyle(element);
    const edges = [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]
        .reduce((sum, edge) => sum + parseFloat(edge), 0);
    return Math.max(0, borderBox.inlineSize - contentBox.inlineSize - edges);
}

/** Whether a track takes a share of leftover width: `auto` stretches, `fr` flexes. */
function isGrowingTrack(track: string): boolean {
    const normalized = track.trim().toLowerCase();
    return normalized === 'auto' || /\dfr\b/.test(normalized) || /,\s*auto\s*\)$/.test(normalized);
}

/** Converts numeric or unitless length inputs into valid CSS length strings. */
function toCssLength(value: string | number): string {
    if (typeof value === 'number') {
        return `${value}px`;
    }

    const normalized = value.trim();
    if (!normalized) {
        return '0px';
    }

    if (/^-?\d+(\.\d+)?$/.test(normalized)) {
        return `${normalized}px`;
    }

    return normalized;
}

function resolveSelectedGridText(hostElement: HTMLElement, selection: Selection | null): string | null {
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        return null;
    }

    const rows = Array.from(
        hostElement.querySelectorAll<HTMLElement>('ims-grid-header, ims-grid-row, ims-grid-footer')
    ).filter((row) => row.closest('ims-grid') === hostElement);

    const lines: string[] = [];
    for (const row of rows) {
        const selectedCells = resolveOwnGridCells(row)
            .map((cell) => resolveSelectedNodeText(selection, cell))
            .filter((text): text is string => text !== null);

        if (selectedCells.length > 0) {
            lines.push(selectedCells.map(normalizeCopiedCellText).join('\t'));
        }
    }

    return lines.length > 0 ? lines.join('\n') : null;
}

function resolveOwnGridCells(row: HTMLElement): readonly HTMLElement[] {
    return Array.from(row.querySelectorAll<HTMLElement>('ims-grid-cell'))
                .filter((cell) => cell.closest('ims-grid-row, ims-grid-header, ims-grid-footer') === row);
}

function resolveSelectedNodeText(selection: Selection, node: HTMLElement): string | null {
    const selectedParts: string[] = [];
    for (let index = 0; index < selection.rangeCount; index += 1) {
        const range = selection.getRangeAt(index);
        if (!rangeIntersectsNode(range, node)) {
            continue;
        }

        const clippedRange = range.cloneRange();
        if (!node.contains(range.startContainer)) {
            clippedRange.setStart(node, 0);
        }
        if (!node.contains(range.endContainer)) {
            clippedRange.setEnd(node, node.childNodes.length);
        }

        selectedParts.push(clippedRange.toString());
    }

    return selectedParts.length > 0 ? selectedParts.join('') : null;
}

function rangeIntersectsNode(range: Range, node: Node): boolean {
    try {
        return range.intersectsNode(node);
    } catch {
        return false;
    }
}

function normalizeCopiedCellText(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
}
