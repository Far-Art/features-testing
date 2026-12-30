import {
    afterNextRender,
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    Injector,
    input,
    LOCALE_ID,
    model,
    NgZone,
    signal,
    untracked,
    viewChild
} from '@angular/core';
import {IMS_READONLY_STATE, ImsReadonlyStateProvider} from '../../shared/readonly.directive';
import {ImsIcon} from '../ims-icon';
import {ImsSelectDirective} from '../ims-select';
import {ImsTooltip} from '../ims-tooltip';
import {fitPagination} from './ims-pagination-fit';
import {ImsPaginationMotion, ImsPaginationView} from './ims-pagination-motion';
import {IMS_PAGINATION_LABELS, ImsPaginationLabels} from './ims-pagination.types';
import {
    clampPageIndex,
    IMS_PAGINATION_DEFAULT_PAGE_SIZE,
    normalizePageSize,
    resolvePageCount,
    resolvePageSlots
} from './ims-pagination.utils';

/** Keeps a range such as 21–40 reading left to right inside a Hebrew sentence. */
const LEFT_TO_RIGHT_ISOLATE = '\u2066';
const POP_ISOLATE = '\u2069';

const NEVER_READONLY: ImsReadonlyStateProvider = {
    readonlySignal: signal(false).asReadonly(),
    lockedSignal: signal(false).asReadonly()
};

/**
 * Page navigation for a table: the rows showing, numbered pages, and a
 * page-size picker when given `pageSizeOptions`. Goes below an `ims-grid`, a `table[ims-table]`, or any list.
 *
 * It holds no rows. The call site owns `pageIndex` and `pageSize`, and either
 * cuts its list with the `imsPage` pipe or loads that page from a server:
 *
 * ```html
 * <ims-grid ims-table [imsGridSort]="policies()" #sort="imsGridSort">
 *     …
 *     @for (policy of sort.sortedData() | imsPage: pageIndex(); track policy.id) {…}
 * </ims-grid>
 * <ims-pagination
 *     [length]="policies().length"
 *     [(pageIndex)]="pageIndex"
 * />
 * ```
 *
 * `next()`, `previous()` and `goTo()` turn the page from outside the bar,
 * through a template reference or a `viewChild`.
 *
 * Its buttons carry the shared button classes without `ims-button-icon`, which
 * sets the native `disabled` attribute: a browser drops focus from a button
 * that becomes disabled, and "next" does so whenever it reaches the last page.
 *
 * Written against Angular 18: no `linkedSignal`.
 */
@Component({
    selector: 'ims-pagination',
    standalone: true,
    imports: [ImsIcon, ImsSelectDirective, ImsTooltip],
    templateUrl: './ims-pagination.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'ims-pagination',
        '(keydown)': 'onKeydown($event)'
    },
    // Turning a page edits nothing, so an `ims-readonly` around the table must
    // not lock the page-size picker.
    viewProviders: [{provide: IMS_READONLY_STATE, useValue: NEVER_READONLY}]
})
export class ImsPagination {
    /** Rows in the whole list, on every page. `null` while that is not known yet. */
    readonly length = input.required<number | null>();

    /**
     * The current page, from `0`. Moves to the last page by itself when the list
     * gets too short for it, but not when the list is empty, which is also what
     * a list still loading looks like.
     */
    readonly pageIndex = model(0);

    /** Rows per page. */
    readonly pageSize = model(IMS_PAGINATION_DEFAULT_PAGE_SIZE);

    /** Page sizes to pick from. The picker shows only when some are given. */
    readonly pageSizeOptions = input<readonly number[]>([]);

    /** Blocks paging, such as while a row on this page has unsaved edits. Not needed while a page loads. */
    readonly disabled = input<boolean, boolean | string | null | undefined>(false, {transform: booleanAttribute});

    /** Replaces individual texts of the application-wide `IMS_PAGINATION_LABELS`. */
    readonly labels = input<Partial<ImsPaginationLabels> | null>(null);

    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
    /** As wide as the host and never any taller, so making the bar compact does not resize what is observed. */
    private readonly room = viewChild.required<ElementRef<HTMLElement>>('room');
    private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
    private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
    private readonly range = viewChild.required<ElementRef<HTMLElement>>('range');
    private readonly injector = inject(Injector);
    private readonly injectedLabels = inject(IMS_PAGINATION_LABELS);
    private readonly numberFormat = new Intl.NumberFormat(inject(LOCALE_ID));

    protected readonly effectiveLabels = computed<ImsPaginationLabels>(() => ({
        ...this.injectedLabels,
        ...this.labels()
    }));

    protected readonly effectivePageSize = computed(() => normalizePageSize(this.pageSize()));

    /** Pages in the list, or `null` while its length is not known. */
    protected readonly pageCount = computed(() => {
        const length = this.length();
        return length === null ? null : resolvePageCount(length, this.effectivePageSize());
    });

    /** `pageIndex`, or the nearest page that exists. */
    protected readonly currentIndex = computed(() =>
        clampPageIndex(this.pageIndex(), this.pageCount() ?? Number.POSITIVE_INFINITY)
    );

    protected readonly view = computed<ImsPaginationView>(() => {
        const pageCount = this.pageCount();
        const current = this.currentIndex();
        const slots = pageCount === null
            ? [{key: current, pageIndex: current}]
            : resolvePageSlots(current, pageCount);
        return {pageCount, slots, currentSlot: slots.findIndex((slot) => slot.pageIndex === current)};
    });

    /** Digits in the largest page number, so every page button is wide enough for it. */
    protected readonly pageDigits = computed(() =>
        this.formatNumber(this.pageCount() ?? this.currentIndex() + 1).length
    );

    protected readonly previousDisabled = computed(() => this.disabled() || this.currentIndex() === 0);
    protected readonly nextDisabled = computed(() => {
        const pageCount = this.pageCount();
        return this.disabled() || pageCount === null || this.currentIndex() >= pageCount - 1;
    });

    /**
     * Where the arrows lead, rather than the names they already have, which a
     * screen reader would read twice. None on a disabled one, which leads nowhere.
     */
    protected readonly previousTooltip = computed(() =>
        this.previousDisabled() ? null : this.goToPageText(this.currentIndex() - 1)
    );
    protected readonly nextTooltip = computed(() =>
        this.nextDisabled() ? null : this.goToPageText(this.currentIndex() + 1)
    );

    /** The page sizes offered, with the one in force among them even when the call site left it out. */
    protected readonly sizeOptions = computed<readonly number[]>(() => {
        const options = this.pageSizeOptions();
        return options.length === 0
            ? []
            : Array.from(new Set([...options, this.effectivePageSize()])).sort((left, right) => left - right);
    });

    protected readonly rangeText = computed(() => {
        const length = this.length();
        if (length === null) {
            return '';
        }

        if (length <= 0) {
            return this.effectiveLabels().empty;
        }

        const first = this.currentIndex() * this.effectivePageSize() + 1;
        const last = Math.min(length, first + this.effectivePageSize() - 1);
        const range = first === last ? this.formatNumber(first) : this.formatRange(first, last);
        return this.rangeOfTotal(range, length);
    });

    /** As wide as the range gets on any page. Its room is kept, so the bar's width does not change with the page. */
    protected readonly longestRangeText = computed(() => {
        const length = this.length();
        return length ? this.rangeOfTotal(this.formatRange(length, length), length) : null;
    });

    protected readonly pageOfCountText = computed(() => {
        const labels = this.effectiveLabels();
        const pageCount = this.pageCount();
        const page = this.formatNumber(this.currentIndex() + 1);
        return pageCount === null
            ? labels.page.replace('{page}', page)
            : labels.pageOfCount.replace('{page}', page).replace('{count}', this.formatNumber(pageCount));
    });

    constructor() {
        // Reports the page actually showing once the list is too short for the
        // one asked for, so a call site that loads pages loads the right one.
        // `allowSignalWrites` is required by Angular 18 and ignored since.
        effect(
            () => {
                const current = this.currentIndex();
                if (this.length() && current !== this.pageIndex()) {
                    this.pageIndex.set(current);
                }
            },
            {allowSignalWrites: true}
        );

        // What sets the width of the bar, besides the range, which is observed.
        effect(() => {
            this.view();
            this.pageDigits();
            this.sizeOptions();
            this.effectiveLabels();
            afterNextRender(() => this.fit(), {injector: this.injector});
        });
        this.fitOnResize();

        const motion = new ImsPaginationMotion();
        let shown: ImsPaginationView | null = null;
        effect(() => {
            const before = shown;
            const after = this.view();
            shown = after;
            if (before) {
                afterNextRender(() => motion.slide(this.list().nativeElement, before, after), {injector: this.injector});
            }
        });
    }

    /**
     * Goes to a page, counted from `0` as `pageIndex` is, or to the nearest one
     * that exists. Any page is taken while `length` is not known. Does nothing
     * while `disabled`.
     */
    goTo(pageIndex: number): void {
        // Untracked, as in the two below, so an effect that turns the page does
        // not run again whenever the page or the length changes.
        untracked(() => {
            if (!this.disabled()) {
                this.pageIndex.set(clampPageIndex(pageIndex, this.pageCount() ?? Number.POSITIVE_INFINITY));
            }
        });
    }

    /** Goes to the previous page. Does nothing on the first one, or while `disabled`. */
    previous(): void {
        untracked(() => {
            if (!this.previousDisabled()) {
                this.pageIndex.set(this.currentIndex() - 1);
            }
        });
    }

    /** Goes to the next page. Does nothing on the last one, while `length` is not known, or while `disabled`. */
    next(): void {
        untracked(() => {
            if (!this.nextDisabled()) {
                this.pageIndex.set(this.currentIndex() + 1);
            }
        });
    }

    /**
     * Left and Right turn the page the way the arrows on screen point, and Home
     * and End go to the first and last one. Only from the page buttons: in the
     * page-size picker these keys pick a size.
     */
    protected onKeydown(event: KeyboardEvent): void {
        const target = event.target as HTMLElement;
        const pages = target.closest('.ims-pagination__pages');
        // With a modifier they are the browser's, such as Alt+Left to go back.
        if (!pages || this.disabled() || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }

        const forwardKey = getComputedStyle(pages).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
        switch (event.key) {
            case 'ArrowLeft':
            case 'ArrowRight':
                if (event.key === forwardKey) {
                    this.next();
                } else {
                    this.previous();
                }
                break;
            case 'Home':
                this.goTo(0);
                break;
            case 'End':
                this.goTo((this.pageCount() ?? this.currentIndex() + 1) - 1);
                break;
            default:
                return;
        }

        // At either end too, where the page would scroll instead.
        event.preventDefault();

        // The focused number moves away and can drop out of the row, taking
        // focus with it. Focus goes to the current page, and stays on an arrow.
        if (target.closest('.ims-pagination__page')) {
            afterNextRender(
                () => pages.querySelector<HTMLElement>('[aria-current="page"]')?.focus({preventScroll: true}),
                {injector: this.injector}
            );
        }
    }

    /** Keeps the first row showing on the page, so the reader does not lose their place. */
    protected onPageSizeChange(event: Event): void {
        const pageSize = Number((event.target as HTMLSelectElement).value);
        const firstRow = this.currentIndex() * this.effectivePageSize();
        this.pageSize.set(pageSize);
        this.pageIndex.set(Math.floor(firstRow / pageSize));
    }

    protected pageLabel(pageIndex: number): string {
        return this.effectiveLabels().page.replace('{page}', this.formatNumber(pageIndex + 1));
    }

    private fit(): void {
        fitPagination(this.host.nativeElement, this.bar().nativeElement);
    }

    private fitOnResize(): void {
        const zone = inject(NgZone);
        const destroyRef = inject(DestroyRef);
        afterNextRender(() => {
            if (typeof ResizeObserver === 'undefined') {
                return;
            }

            const observer = zone.runOutsideAngular(() => new ResizeObserver(() => this.fit()));
            observer.observe(this.room().nativeElement);
            // Its text also gets another width when a web font arrives.
            observer.observe(this.range().nativeElement);
            destroyRef.onDestroy(() => observer.disconnect());
        });
    }

    private formatRange(first: number, last: number): string {
        return `${LEFT_TO_RIGHT_ISOLATE}${this.formatNumber(first)}–${this.formatNumber(last)}${POP_ISOLATE}`;
    }

    private rangeOfTotal(range: string, total: number): string {
        return this.effectiveLabels().range.replace('{range}', range).replace('{total}', this.formatNumber(total));
    }

    private goToPageText(pageIndex: number): string {
        return this.effectiveLabels().goToPage.replace('{page}', this.formatNumber(pageIndex + 1));
    }

    protected formatNumber(value: number): string {
        return this.numberFormat.format(value);
    }
}
