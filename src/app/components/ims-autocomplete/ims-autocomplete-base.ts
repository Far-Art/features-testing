import {
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    ConnectedOverlayPositionChange,
    ConnectedPosition
} from '@angular/cdk/overlay';
import {
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    CdkVirtualScrollViewport
} from '@angular/cdk/scrolling';
import {Directionality} from '@angular/cdk/bidi';
import {
    AfterViewInit,
    booleanAttribute,
    ChangeDetectorRef,
    computed,
    Directive,
    effect,
    ElementRef,
    inject,
    input,
    numberAttribute,
    OnDestroy,
    output,
    signal,
    untracked,
    viewChild
} from '@angular/core';
import {BasicValueAccessor} from '../../shared/basic-value-accessor';
import {ImsTextTruncateDirective} from '../../shared/ims-text-truncate.directive';
import {delaySubmit, isSubmitShortcut} from '../../shared/ims-submit-shortcut';
import {runViewTransition} from '../../shared/view-transition';
import {ImsSelectionReadonlyPanel} from '../../shared/ims-selection/ims-selection-readonly-panel';
import {ImsSelectionToolbar} from '../../shared/ims-selection/ims-selection-toolbar';
import {
    IMS_SELECTION_EMPTY_DISPLAY,
    IMS_SELECTION_LABELS,
    ImsSelectionDisplayState,
    ImsSelectionLabels,
    ImsSelectionOverlaySide
} from '../../shared/ims-selection/ims-selection.types';
import {
    SELECTION_FILTER_FALLBACK_HEIGHT,
    countViewModes,
    matchesSearchTerms,
    measureTextWidth,
    mergeEditDialogResult,
    normalizeSearchText,
    optionsForViewMode,
    resolveAvailableValueWidth,
    resolveListboxMaxHeight,
    resolveMultiDisplay,
    resolveToolbarSide,
    toggleSelectedValue
} from '../../shared/ims-selection/ims-selection.utils';
import {ImsTransferDialogService, ImsTransferRow} from '../ims-transfer-dialog';
import {
    ImsAutocompleteCompareWith,
    ImsAutocompleteDisplayWith,
    ImsAutocompleteEditDialogMode,
    ImsAutocompleteHighlightPart,
    ImsAutocompleteOption,
    ImsAutocompleteOptionInput,
    ImsAutocompleteSortMode,
    ImsAutocompleteToolbarMode,
    ImsAutocompleteToolbarSide,
    ImsAutocompleteValue,
    ImsAutocompleteViewMode
} from './ims-autocomplete.types';

/** Template dependencies of every autocomplete component, all of which render `ims-autocomplete.html`. */
export const IMS_AUTOCOMPLETE_IMPORTS = [
    CdkOverlayOrigin,
    CdkConnectedOverlay,
    CdkVirtualScrollViewport,
    CdkVirtualForOf,
    CdkFixedSizeVirtualScroll,
    ImsSelectionReadonlyPanel,
    ImsSelectionToolbar,
    ImsTextTruncateDirective
];

const OVERLAY_POSITIONS: ConnectedPosition[] = [
    {
        originX: 'start',
        originY: 'bottom',
        overlayX: 'start',
        overlayY: 'top',
        offsetY: 4
    },
    {
        originX: 'end',
        originY: 'bottom',
        overlayX: 'end',
        overlayY: 'top',
        offsetY: 4
    },
    {
        originX: 'start',
        originY: 'top',
        overlayX: 'start',
        overlayY: 'bottom',
        offsetY: -4
    },
    {
        originX: 'end',
        originY: 'top',
        overlayX: 'end',
        overlayY: 'bottom',
        offsetY: -4
    }
];

const defaultCompare = <T>(first: T, second: T) => first === second;

/** Turns each string into an option whose value and label are that string. */
const toOptions = <T>(inputs: readonly ImsAutocompleteOptionInput<T>[]): readonly ImsAutocompleteOption<T>[] =>
    inputs.map((option) => typeof option === 'string' ? {value: option, label: option} : option);

/** How many of the longest labels `sizingLabels` renders to size the menu. */
const SIZING_LABEL_COUNT = 8;

/**
 * The `count` longest labels by character count, longest first. One pass, so it
 * stays cheap for a static list of 100,000 options.
 */
function longestLabels(options: readonly ImsAutocompleteOption<unknown>[], count: number): readonly string[] {
    const longest: string[] = [];

    for (const {label} of options) {
        if (longest.length === count && label.length <= longest[count - 1].length) continue;

        let index = longest.length;
        while (index > 0 && longest[index - 1].length < label.length) index--;
        longest.splice(index, 0, label);
        if (longest.length > count) longest.pop();
    }

    return longest;
}
const LISTBOX_BOUNDS = {min: 96, max: 350};

let nextAutocompleteId = 0;

/**
 * Behavior shared by `ims-autocomplete` and `ims-autocomplete-async`, which
 * differ only in where their options come from: each supplies them through
 * `getSourceOptions()`.
 *
 * A form-compatible autocomplete supporting free text, strict option
 * selection, multiple values and virtualized option rendering. Single mode
 * writes `T`, a free-text `string`, or `null` depending on `strict`. Multiple
 * mode writes a readonly `T[]` and always requires values from the option list.
 *
 * Selected labels are compacted to fit the trigger. Truncated input or
 * selection text exposes the full value through `ImsTextTruncateDirective`.
 */
@Directive()
export abstract class ImsAutocompleteBase<T = unknown>
    extends BasicValueAccessor<ImsAutocompleteValue<T>>
    implements AfterViewInit, OnDestroy {
    readonly directionality = inject(Directionality);
    /** Enables multi-selection. Multi-select always requires choosing options from the list. */
    readonly multiple = input<boolean, boolean | string | null | undefined>(false, {
        transform: booleanAttribute
    });
    /** Placeholder displayed in the input or trigger when empty. Defaults to `labels.autocompletePlaceholder`. */
    readonly placeholder = input<string | null>(null);
    /** Requires single-selection text to resolve to an option. Multi-select is always strict. */
    readonly strict = input<boolean, boolean | string | null | undefined>(false, {
        transform: booleanAttribute
    });
    /** Sort mode for the visible option labels. `default` preserves source order. */
    readonly sort = input<ImsAutocompleteSortMode>('default');
    /** Controls whether the multi-select toolbar is shown: always, never, or above the auto threshold. */
    readonly toolbar = input<ImsAutocompleteToolbarMode>('auto');
    /** Option count threshold used by `toolbar="auto"`. */
    readonly toolbarAutoMinOptions = input(15, {transform: numberAttribute});
    /** Controls whether the toolbar edit action uses the built-in dialog, emits a request, or is hidden. */
    readonly editDialogMode = input<ImsAutocompleteEditDialogMode>('default');
    /** Lets a custom edit-dialog owner disable the toolbar action independently. */
    readonly editDialogDisabled = input<boolean, boolean | string | null | undefined>(false, {
        transform: booleanAttribute
    });
    /** Accessible label for the toolbar edit action. Defaults to `labels.editSelection`. */
    readonly editDialogAriaLabel = input<string | null>(null);
    /** Emitted instead of opening the built-in dialog when `editDialogMode="custom"`. */
    readonly editDialogRequested = output<void>();
    /**
     * Emitted whenever the user changes the value: an option picked or toggled,
     * a free-text commit, a strict commit that found no match, or an edit-dialog
     * result. Form writes and `value` bindings never emit, and neither does a
     * commit that writes back the value the field already holds.
     */
    readonly selectionChange = output<ImsAutocompleteValue<T>>();
    /** Fixed item height used by the CDK virtual scroll viewport. Defaults to an `ims-select` option row. */
    readonly optionHeight = input(33, {transform: numberAttribute});
    /** Equality function for option values. Defaults to strict reference equality. */
    readonly compareWith = input<ImsAutocompleteCompareWith<T>>(defaultCompare);
    /**
     * Label for a selected value that no known option describes, such as an
     * initial form value outside the first page an async loader returns. An
     * option, including one picked earlier and no longer loaded, always labels
     * its own value; this is only the fallback.
     */
    readonly displayWith = input<ImsAutocompleteDisplayWith<T> | null>(null);
    /** Replaces individual texts of the application-wide `IMS_SELECTION_LABELS`. */
    readonly labels = input<Partial<ImsSelectionLabels> | null>(null);
    /** Accessible label for the single input or multi trigger. */
    readonly ariaLabel = input<string | null>(null);
    /** ID reference for one or more external labels. */
    readonly ariaLabelledby = input<string | null>(null);
    readonly query = signal('');
    readonly open = signal(false);
    readonly viewMode = signal<ImsAutocompleteViewMode>('all');
    readonly activeIndex = signal(-1);
    readonly toolbarSide = signal<ImsAutocompleteToolbarSide>('right');
    readonly panelWidth = signal(0);
    /**
     * Floor for the menu's width: the field's width, raised to the menu's own
     * width while the panel is open. The menu may grow past the field to fit its
     * options, and new results or a narrower match do not narrow it again.
     */
    readonly menuMinWidth = signal(0);
    readonly listboxMinHeight = signal(0);
    readonly listboxMaxHeight = signal(LISTBOX_BOUNDS.max);
    readonly multiDisplay = signal<ImsSelectionDisplayState>(IMS_SELECTION_EMPTY_DISPLAY);
    readonly autocompleteId = `ims-autocomplete-${nextAutocompleteId++}`;
    readonly listboxId = `${this.autocompleteId}-listbox`;
    readonly readonlyPanelId = `${this.autocompleteId}-selected-values`;
    readonly readonlyPanelTitleId = `${this.readonlyPanelId}-title`;
    readonly overlayPositions = OVERLAY_POSITIONS;
    readonly effectiveLabels = computed<ImsSelectionLabels>(() => ({
        ...this.injectedLabels,
        ...(this.labels() ?? {})
    }));
    readonly effectivePlaceholder = computed(() =>
        this.placeholder() ?? this.effectiveLabels().autocompletePlaceholder
    );
    readonly readonlyMultipleMode = computed(() => this.interactionDisabled() && this.multiple());
    readonly effectiveStrict = computed(() => this.multiple() || this.strict());
    readonly selectedValues = computed<readonly T[]>(() => {
        const currentValue = this.value();
        if (this.multiple()) {
            return Array.isArray(currentValue) ? currentValue as readonly T[] : [];
        }

        if (currentValue === null || currentValue === undefined) {
            return [];
        }

        // A string is free text, unless it is the value of a string option.
        if (typeof currentValue === 'string') {
            const isOptionValue = this.sourceOptions().some((option) =>
                typeof option.value === 'string' && this.valuesEqual(option.value, currentValue as T)
            );
            return isOptionValue ? [currentValue as T] : [];
        }

        return [currentValue as T];
    });
    readonly selectedLabels = computed(() =>
        this.selectedValues().map((selectedValue) => this.resolveValueLabel(selectedValue))
    );
    readonly hasSelection = computed(() => {
        if (this.multiple()) return this.selectedValues().length > 0;
        const currentValue = this.value();
        return currentValue !== null && currentValue !== undefined && currentValue !== '';
    });
    readonly sourceOptions = computed(() => toOptions(this.getSourceOptions()));
    /**
     * Labels of the widest-looking source options, rendered as hidden rows that
     * give the menu its width. The virtual viewport lays its rows out of flow,
     * so they give it none. Taken from all source options, not the filtered
     * ones, so typing does not change the width.
     */
    readonly sizingLabels = computed(() => longestLabels(this.sourceOptions(), SIZING_LABEL_COUNT));
    readonly loading = computed(() => this.isLoading());
    readonly showToolbar = computed(() => {
        if (this.readonlyMultipleMode() || !this.multiple()) return false;

        const mode = this.toolbar();
        if (mode === 'on') return true;
        if (mode === 'off') return false;
        return this.sourceOptions().length >= this.toolbarAutoMinOptions();
    });
    readonly editDialogButtonDisabled = computed(() =>
        this.interactionDisabled()
        || this.editDialogDisabled()
        || (this.editDialogMode() === 'default' && this.editableOptions().length === 0)
    );
    /**
     * The source options in display order. Sorted here rather than inside
     * `filteredOptions` so a sorted list is not re-sorted on every keystroke;
     * filtering a sorted list and sorting a filtered one give the same order.
     */
    private readonly sortedOptions = computed(() => {
        const options = this.sourceOptions();
        const sort = this.sort();
        if (sort === 'default') return options;

        return [...options].sort((first, second) =>
            first.label.localeCompare(second.label) * (sort === 'asc' ? 1 : -1)
        );
    });
    /**
     * `sortedOptions` with each label normalized for search once per source
     * change. Normalizing inside the filter costs a trim, a regex and a locale
     * lowercase per option, which a static list of 100,000 would pay again on
     * every character typed — enough to fall visibly behind a held backspace.
     */
    private readonly searchableOptions = computed(() =>
        this.sortedOptions().map((option) => ({option, text: normalizeSearchText(option.label)}))
    );
    readonly filteredOptions = computed(() => {
        const query = normalizeSearchText(this.query());
        if (!query) return this.sortedOptions();

        const terms = query.split(' ');

        return this.searchableOptions()
            .filter((entry) => matchesSearchTerms(entry.text, terms))
            .map((entry) => entry.option);
    });
    readonly visibleOptions = computed(() => this.optionsInViewMode(this.viewMode()));
    readonly viewOptionCounts = computed(() =>
        countViewModes(this.filteredOptions(), (option) => this.isSelected(option))
    );
    readonly activeOption = computed(() => this.visibleOptions()[this.activeIndex()] ?? null);
    readonly activeOptionId = computed(() => {
        const activeIndex = this.activeIndex();
        return activeIndex < 0 ? null : this.optionId(activeIndex);
    });
    /** Non-disabled options matching the current filter, regardless of view mode. Feeds the edit dialog. */
    readonly editableOptions = computed(() =>
        this.filteredOptions().filter((option) => !option.disabled)
    );
    readonly listboxHeight = computed(() => {
        const optionsCount = this.visibleOptions().length;
        if (optionsCount === 0) return Math.max(this.listboxMinHeight(), this.optionHeight() + 16);

        const optionHeight = Math.min(
            this.listboxMaxHeight(),
            Math.max(this.optionHeight(), optionsCount * this.optionHeight())
        );

        return Math.max(this.listboxMinHeight(), optionHeight);
    });

    /**
     * True while a strict single commit waits for options matching the typed
     * text. Committing against the previous query's options instead would clear
     * a value the user had typed exactly.
     */
    private readonly pendingStrictCommit = signal(false);

    /** Tells a submit waiting for the pending strict commit whether it went through. */
    private settleStrictCommit: ((committed: boolean) => void) | null = null;

    /** True once the source options answer the current query; see `sourceMatchesQuery()`. */
    private readonly sourceCurrent = computed(() => this.sourceMatchesQuery());

    /** Options of values about to be selected that may no longer be loaded; see `rememberOptions()`. */
    private readonly rememberedOptions = signal<readonly ImsAutocompleteOption<T>[]>([]);

    /** The result `selectedOptionCache` last computed, which its next computation builds on. */
    private previousSelectedOptions: readonly ImsAutocompleteOption<T>[] = [];

    /**
     * Options that label the current selection, kept after they leave the
     * source options. An async source holds only the latest query's results, so
     * without this a selected value would lose its label as soon as the user
     * searched for something else.
     *
     * This is a `linkedSignal` without `linkedSignal`, which Angular 18 lacks:
     * the computation keeps its last result in `previousSelectedOptions` to look
     * up values the source no longer holds.
     */
    private readonly selectedOptionCache = computed(() => {
        const options = this.sourceOptions();
        const compare = this.compareWith();
        const knownOptions = [...this.previousSelectedOptions, ...this.rememberedOptions()];
        const selectedOptions = this.selectedValues().flatMap((value) => {
            const option = options.find((candidate) => compare(candidate.value, value))
                ?? knownOptions.find((candidate) => compare(candidate.value, value));
            return option ? [option] : [];
        });

        this.previousSelectedOptions = selectedOptions;
        return selectedOptions;
    });

    /** True when some selected value has neither a known option nor a `displayWith` label. */
    private readonly hasUnlabeledSelection = computed(() =>
        this.displayWith() === null
        && this.selectedValues().some((value) => this.findKnownOption(value) === undefined)
    );

    /**
     * True while options are needed: the panel is open, a strict commit waits
     * for results, or a selected value still needs a label. A source that loads
     * on demand should load only while this holds.
     */
    protected readonly optionsRequested = computed(() =>
        this.open() || this.pendingStrictCommit() || this.hasUnlabeledSelection()
    );

    private resizeObserver: ResizeObserver | null = null;
    private measureFrame: ReturnType<typeof requestAnimationFrame> | null = null;
    private overlaySide: ImsSelectionOverlaySide | undefined;
    private readonly injectedLabels = inject(IMS_SELECTION_LABELS);
    private readonly changeDetectorRef = inject(ChangeDetectorRef);
    private readonly transferDialog = inject(ImsTransferDialogService);
    private readonly origin = viewChild<ElementRef<HTMLElement>>('origin');
    private readonly connectedOverlay = viewChild(CdkConnectedOverlay);
    private readonly singleInput = viewChild<ElementRef<HTMLInputElement>>('singleInput');
    private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
    private readonly filterInput = viewChild<ElementRef<HTMLInputElement>>('filterInput');
    private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
    private readonly readonlyPanel = viewChild(ImsSelectionReadonlyPanel);
    private readonly toolbarPanel = viewChild(ImsSelectionToolbar, {read: ElementRef});
    private readonly valueRow = viewChild<ElementRef<HTMLElement>>('valueRow');
    private readonly viewport = viewChild<CdkVirtualScrollViewport>('viewport');
    private readonly measureTextElement = viewChild<ElementRef<HTMLElement>>('measureText');
    private readonly measureBadgeElement = viewChild<ElementRef<HTMLElement>>('measureBadge');

    private readonly valuesEqual = (first: T, second: T): boolean => this.compareWith()(first, second);

    constructor() {
        super();

        // The cache recomputes only when read, and label lookups reach it only
        // once an option has already left the source. Reading it here keeps it
        // current while the options it must remember are still loaded.
        effect(() => this.selectedOptionCache());

        // Angular 18 throws when an effect writes a signal unless it passes
        // `allowSignalWrites`. Later versions allow it and ignore the flag.
        effect(() => {
            if (this.interactionDisabled() && !this.readonlyMultipleMode() && this.open()) {
                this.closePanel(false);
            }
        }, {allowSignalWrites: true});

        effect(() => {
            if (!this.open() || this.readonlyMultipleMode()) return;

            const viewMode = this.viewMode();
            if (viewMode !== 'all' && this.optionsInViewMode(viewMode).length === 0) {
                this.viewMode.set('all');
                this.activeIndex.set(-1);
                return;
            }

            const options = this.visibleOptions();
            const activeIndex = this.activeIndex();
            this.scheduleListboxMeasure();

            if (options.length === 0) {
                if (activeIndex !== -1) this.activeIndex.set(-1);
                return;
            }

            if (activeIndex < 0 || activeIndex >= options.length || options[activeIndex].disabled) {
                this.activeIndex.set(this.findInitialActiveIndex(options));
            }
        }, {allowSignalWrites: true});

        effect(() => {
            if (this.multiple()) {
                this.selectedLabels();
                this.scheduleDisplayMeasure();
            }
        });

        // The CDK re-measures its viewport only when told to, and nothing but a
        // window resize tells it on its own: it never watches the element. This
        // viewport's height follows the option count and the room the overlay
        // has, and it can settle in a later pass than the options that changed
        // it — change detection is coalesced, and the overlay may reposition as
        // the panel grows. A list that grows from one row then keeps the range
        // the CDK decided for one row: eight rows, whatever the viewport's
        // height, until something unrelated re-runs a measurement. Watching the
        // element itself covers every cause, including ones not listed here.
        effect((onCleanup) => {
            const element = this.viewport()?.elementRef.nativeElement;
            if (!element) return;

            const observer = new ResizeObserver(() => this.scheduleListboxMeasure());
            observer.observe(element);
            onCleanup(() => observer.disconnect());
        });

        // Anything that can widen the menu, or change the room the toolbar needs
        // beside it. `visibleOptions` is one of them: the menu also grows to fit
        // whichever rows are rendered, and filtering changes those.
        effect(() => {
            if (!this.open()) return;
            this.showToolbar();
            this.sizingLabels();
            this.visibleOptions();
            this.loading();
            queueMicrotask(() => {
                this.captureMenuWidth();
                this.updateToolbarSide();
            });
        });

        // The viewport keeps its scroll offset when its options change, so a
        // narrowed list that was scrolled — even by the browser clamping the
        // offset to a shorter list — leaves the next, wider one starting part
        // way down, with the matches above the offset hidden until the user
        // scrolls up. A new query, or new results for one, puts the view back
        // on the active option. Selecting in multiple mode does not reach
        // here: it changes the view of the options, not the options.
        effect(() => {
            this.query();
            this.sourceOptions();
            if (!untracked(this.open)) return;
            queueMicrotask(() => this.scrollActiveOptionIntoView());
        });

        effect(() => {
            if (this.multiple() || this.open() || this.pendingStrictCommit()) return;
            this.syncSingleTextFromValue();
        }, {allowSignalWrites: true});

        effect(() => {
            if (!this.pendingStrictCommit() || !this.sourceCurrent()) return;

            untracked(() => {
                this.pendingStrictCommit.set(false);
                const commit = !this.open() && !this.interactionDisabled();
                if (commit) {
                    this.commitSingleInput();
                }
                this.settleStrictCommit?.(commit);
            });
        }, {allowSignalWrites: true});
    }

    ngAfterViewInit(): void {
        const valueRow = this.valueRow()?.nativeElement;
        if (valueRow) {
            this.resizeObserver = new ResizeObserver(() => this.scheduleDisplayMeasure());
            this.resizeObserver.observe(valueRow);
        }

        this.scheduleDisplayMeasure();
    }

    ngOnDestroy(): void {
        this.resizeObserver?.disconnect();
        this.destroyOptionsSource();
        if (this.measureFrame !== null) {
            cancelAnimationFrame(this.measureFrame);
        }
    }

    openPanel(): void {
        if ((this.interactionDisabled() && !this.readonlyMultipleMode()) || this.open()) return;
        this.pendingStrictCommit.set(false);
        this.settleStrictCommit?.(false);
        this.overlaySide = undefined;
        this.updatePanelGeometry();
        if (!this.readonlyMultipleMode()) {
            this.activeIndex.set(this.findInitialActiveIndex(this.visibleOptions()));
        }
        this.open.set(true);
    }

    closePanel(commitText: boolean): void {
        if (!this.open()) return;

        this.open.set(false);
        this.viewMode.set('all');
        this.menuMinWidth.set(0);
        this.listboxMinHeight.set(0);
        this.activeIndex.set(-1);

        if (commitText && !this.multiple() && !this.interactionDisabled()) {
            this.commitSingleInput();
        }

        if (this.multiple()) {
            this.query.set('');
        }

        this.markAsTouched();
    }

    togglePanel(): void {
        if (this.open()) {
            this.closePanel(true);
        } else {
            this.openPanel();
        }
    }

    onOverlayAttached(): void {
        queueMicrotask(() => {
            this.updatePanelGeometry();

            if (this.readonlyMultipleMode()) {
                this.readonlyPanel()?.focus();
                return;
            }

            this.captureMenuWidth();
            this.updateToolbarSide();
            this.captureListboxHeight();
            if (this.multiple()) {
                this.filterInput()?.nativeElement.focus({preventScroll: true});
            }

            this.scrollActiveOptionIntoView();
        });
    }

    onOverlayPositionChange(event: ConnectedOverlayPositionChange): void {
        this.overlaySide = event.connectionPair.originY === 'top' ? 'above' : 'below';
        this.updateListboxMaxHeight(this.overlaySide);
        this.updateToolbarSide();
    }

    onOutsideClick(event: MouseEvent): void {
        const target = event.target;
        if (target instanceof Node && this.origin()?.nativeElement.contains(target)) return;
        this.closePanel(true);
    }

    onSingleInput(event: Event): void {
        if (this.interactionDisabled()) return;

        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;

        this.query.set(target.value);
        this.openPanel();
        this.activeIndex.set(this.findInitialActiveIndex(this.visibleOptions()));

        if (!this.effectiveStrict()) {
            this.emitValue(target.value);
        }
    }

    onMultiFilterInput(event: Event): void {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;

        this.query.set(target.value);
        this.activeIndex.set(this.findInitialActiveIndex(this.visibleOptions()));
    }

    /** Marks a multi trigger touched when focus leaves it without the panel having opened. */
    onMultiTriggerBlur(): void {
        if (!this.open()) {
            this.markAsTouched();
        }
    }

    openEditDialog(): void {
        if (this.interactionDisabled()) return;

        const rows: ImsTransferRow<T>[] = this.editableOptions().map((option, index) => ({
            id: `ims-autocomplete-option-${index}`,
            label: option.label,
            value: option.value,
            checked: this.isSelected(option)
        }));

        if (rows.length === 0) return;

        this.closePanel(false);

        const labels = this.effectiveLabels();
        const dialogRef = this.transferDialog.open<T, 'options'>({
            lists: [{id: 'options', title: labels.editDialogOptions, rows}],
            dialogTitle: labels.editDialogTitle
        });

        dialogRef.closed.subscribe((result) => {
            if (result === undefined) return;

            // The rows may have left the source options while the dialog was open.
            this.rememberOptions(rows);
            this.emitValue(mergeEditDialogResult(
                this.selectedValues(),
                rows.map((row) => row.value),
                result.checked,
                this.valuesEqual
            ));
        });
    }

    requestEditDialog(): void {
        if (this.editDialogMode() === 'off' || this.editDialogButtonDisabled()) return;

        if (this.editDialogMode() === 'custom') {
            this.closePanel(false);
            this.editDialogRequested.emit();
            return;
        }

        this.openEditDialog();
    }

    setViewMode(mode: ImsAutocompleteViewMode): void {
        if (this.isViewModeDisabled(mode)) return;

        const nextMode = this.resolveViewMode(mode);
        if (nextMode === this.viewMode()) return;

        this.captureListboxHeight();
        runViewTransition(
            () => {
                this.viewMode.set(nextMode);
                this.activeIndex.set(-1);
            },
            () => this.changeDetectorRef.detectChanges()
        );
        queueMicrotask(() => {
            this.captureListboxHeight();
            this.viewport()?.checkViewportSize();
        });
    }

    isViewModeDisabled(mode: ImsAutocompleteViewMode): boolean {
        return this.viewOptionCounts()[mode] === 0;
    }

    onSingleBlur(): void {
        queueMicrotask(() => {
            if (!this.open()) {
                if (!this.interactionDisabled()) {
                    this.commitSingleInput();
                }
                this.markAsTouched();
            }
        });
    }

    onKeydown(event: KeyboardEvent): void {
        if (isSubmitShortcut(event)) {
            // The multiple trigger is a button, which would open the panel with a
            // native click.
            event.preventDefault();
            if (!this.multiple()) this.commitForSubmit(event);
            return;
        }

        if (this.readonlyMultipleMode()) {
            if (event.key === 'Escape' && this.open()) {
                this.closeOnEscape(event, false);
            } else if (event.key === 'Tab') {
                this.closePanel(false);
            }
            return;
        }

        if (this.interactionDisabled()) {
            return;
        }

        if (this.isToolbarKeyboardEvent(event) && event.key !== 'Escape' && event.key !== 'Tab') {
            return;
        }

        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                this.openPanel();
                this.moveActiveOption(1);
                break;
            case 'ArrowUp':
                event.preventDefault();
                this.openPanel();
                this.moveActiveOption(-1);
                break;
            case 'Home':
                if (this.open() && !(event.target instanceof HTMLInputElement)) {
                    event.preventDefault();
                    this.moveToBoundary('first');
                }
                break;
            case 'End':
                if (this.open() && !(event.target instanceof HTMLInputElement)) {
                    event.preventDefault();
                    this.moveToBoundary('last');
                }
                break;
            case 'Enter':
                if (this.open()) {
                    event.preventDefault();
                    this.selectActiveOption();
                }
                break;
            case 'Escape':
                if (this.open()) {
                    this.closeOnEscape(event, true);
                }
                break;
            case 'Tab':
                this.closePanel(true);
                break;
        }
    }

    selectOption(option: ImsAutocompleteOption<T>): void {
        if (this.interactionDisabled() || option.disabled) return;

        if (this.multiple()) {
            this.captureListboxHeight();
            this.emitValue(toggleSelectedValue(this.selectedValues(), option.value, this.valuesEqual));
            this.query.set('');
            this.activeIndex.set(this.findInitialActiveIndex(this.visibleOptions()));
            queueMicrotask(() => this.filterInput()?.nativeElement.focus({preventScroll: true}));
            return;
        }

        this.query.set(option.label);
        this.emitValue(option.value);
        this.closePanel(false);
        this.focusOrigin();
    }

    isSelected(option: ImsAutocompleteOption<T>): boolean {
        return this.selectedValues().some((value) => this.valuesEqual(value, option.value));
    }

    activateOption(option: ImsAutocompleteOption<T>): void {
        const index = this.visibleOptions().findIndex((visibleOption) => visibleOption === option);
        if (index < 0 || option.disabled) return;
        this.activeIndex.set(index);
    }

    optionId(index: number): string {
        return `${this.autocompleteId}-option-${index}`;
    }

    trackByOption = (_index: number, option: ImsAutocompleteOption<T>) => option.value;

    /**
     * The trigger in multiple mode, the text input otherwise: only one of the
     * two is ever rendered, and each is the whole field.
     */
    protected override focusTarget(): HTMLElement | null {
        return this.multiple()
            ? this.trigger()?.nativeElement ?? null
            : this.singleInput()?.nativeElement ?? null;
    }

    highlightParts(label: string): readonly ImsAutocompleteHighlightPart[] {
        const terms = this.searchTerms();
        if (terms.length === 0) {
            return [
                {
                    text: label,
                    match: false
                }
            ];
        }

        const labelLower = label.toLocaleLowerCase();
        const ranges: { start: number; end: number }[] = [];

        for (const term of terms) {
            let matchIndex = labelLower.indexOf(term);

            while (matchIndex >= 0) {
                ranges.push({
                    start: matchIndex,
                    end: matchIndex + term.length
                });
                matchIndex = labelLower.indexOf(term, matchIndex + term.length);
            }
        }

        if (ranges.length === 0) {
            return [
                {
                    text: label,
                    match: false
                }
            ];
        }

        ranges.sort((first, second) => first.start - second.start || second.end - first.end);

        const parts: ImsAutocompleteHighlightPart[] = [];
        let cursor = 0;
        let activeRange: { start: number; end: number } | null = null;

        for (const range of ranges) {
            if (!activeRange) {
                activeRange = range;
                continue;
            }

            if (range.start <= activeRange.end) {
                activeRange = {
                    start: activeRange.start,
                    end: Math.max(activeRange.end, range.end)
                };
                continue;
            }

            this.pushHighlightParts(label, parts, cursor, activeRange);
            cursor = activeRange.end;
            activeRange = range;
        }

        if (activeRange) {
            this.pushHighlightParts(label, parts, cursor, activeRange);
            cursor = activeRange.end;
        }

        if (cursor < label.length) {
            parts.push({
                text: label.slice(cursor),
                match: false
            });
        }

        return parts.length ? parts : [
            {
                text: label,
                match: false
            }
        ];
    }

    /** The options this autocomplete currently offers and filters. `sourceOptions` turns strings into options. */
    protected abstract getSourceOptions(): readonly ImsAutocompleteOptionInput<T>[];

    protected isLoading(): boolean {
        return false;
    }

    /**
     * Whether the source options already answer the current query. A static
     * list always does. A source that loads per query does not, from the moment
     * the query changes until its results arrive, and a strict commit waits for
     * them rather than judging the typed text against the previous results.
     */
    protected sourceMatchesQuery(): boolean {
        return true;
    }

    /**
     * Stops whatever produces the options, when the component is destroyed.
     * `ImsAutocompleteAsync` cancels its pending load here.
     */
    protected destroyOptionsSource(): void {
        // A static option list has nothing to stop.
    }

    private searchTerms(): readonly string[] {
        const query = normalizeSearchText(this.query());
        return query ? query.split(' ') : [];
    }

    private pushHighlightParts(
        label: string,
        parts: ImsAutocompleteHighlightPart[],
        cursor: number,
        range: { start: number; end: number }
    ): void {
        if (range.start > cursor) {
            parts.push({
                text: label.slice(cursor, range.start),
                match: false
            });
        }

        parts.push({
            text: label.slice(range.start, range.end),
            match: true
        });
    }

    private isToolbarKeyboardEvent(event: KeyboardEvent): boolean {
        const target = event.target;
        return target instanceof HTMLElement && target.closest('.ims-autocomplete__toolbar') !== null;
    }

    private resolveViewMode(mode: ImsAutocompleteViewMode): ImsAutocompleteViewMode {
        return mode === 'all' || this.optionsInViewMode(mode).length > 0 ? mode : 'all';
    }

    private optionsInViewMode(mode: ImsAutocompleteViewMode): readonly ImsAutocompleteOption<T>[] {
        return optionsForViewMode(this.filteredOptions(), mode, (option) => this.isSelected(option));
    }

    private emitValue(value: ImsAutocompleteValue<T>): void {
        // A multi value and an edit-dialog result are always freshly built
        // arrays, so only an unchanged single value can be identical here —
        // a blur that re-commits the text it already wrote, for instance.
        const changed = !Object.is(untracked(this.value), value);

        this.value.set(value);
        this.onChange(value);
        this.scheduleDisplayMeasure();

        if (changed) {
            this.selectionChange.emit(value);
        }
    }

    /** Commits the typed text as Tab does, and holds the submit while a strict commit waits for results. */
    private commitForSubmit(event: KeyboardEvent): void {
        this.closePanel(true);
        if (!this.pendingStrictCommit()) return;

        delaySubmit(event, new Promise((resolve) => {
            this.settleStrictCommit?.(false);
            this.settleStrictCommit = resolve;
        }));
    }

    private commitSingleInput(): void {
        if (this.multiple()) return;

        if (!this.effectiveStrict()) {
            const currentValue = this.value();
            if (
                currentValue !== null &&
                currentValue !== undefined &&
                typeof currentValue !== 'string' &&
                this.resolveValueLabel(currentValue as T) === this.query()
            ) {
                return;
            }

            this.emitValue(this.query());
            return;
        }

        if (!this.sourceCurrent()) {
            this.pendingStrictCommit.set(true);
            return;
        }

        const query = normalizeSearchText(this.query());
        const exactOption = this.visibleOptions().find(
            (option) => !option.disabled && normalizeSearchText(option.label) === query
        );

        if (exactOption) {
            this.query.set(exactOption.label);
            this.emitValue(exactOption.value);
            return;
        }

        this.query.set('');
        this.emitValue(null);
    }

    private syncSingleTextFromValue(): void {
        const currentValue = this.value();
        const nextText = currentValue === null || currentValue === undefined
            ? ''
            : typeof currentValue === 'string'
                ? currentValue
                : this.resolveValueLabel(currentValue as T);

        if (this.query() !== nextText) {
            this.query.set(nextText);
        }
    }

    private findKnownOption(value: T): ImsAutocompleteOption<T> | undefined {
        return this.sourceOptions().find((candidate) => this.valuesEqual(candidate.value, value))
            ?? this.selectedOptionCache().find((candidate) => this.valuesEqual(candidate.value, value));
    }

    private resolveValueLabel(value: T): string {
        const option = this.findKnownOption(value);
        if (option) return option.label;

        const displayWith = this.displayWith();
        if (displayWith) return displayWith(value);

        // An object nobody has labelled has no text worth showing; its default
        // string is "[object Object]".
        return typeof value === 'object' && value !== null ? '' : String(value);
    }

    /**
     * Keeps labels for values about to be selected from options that may no
     * longer be loaded. Replaces the previous batch: by now `selectedOptionCache`
     * holds whichever of those options label a selected value.
     */
    private rememberOptions(options: readonly ImsAutocompleteOption<T>[]): void {
        this.rememberedOptions.set(options);
    }

    private findInitialActiveIndex(options: readonly ImsAutocompleteOption<T>[]): number {
        if (options.length === 0) return -1;

        const selectedIndex = options.findIndex((option) => !option.disabled && this.isSelected(option));
        if (selectedIndex >= 0) return selectedIndex;

        return options.findIndex((option) => !option.disabled);
    }

    private moveActiveOption(delta: 1 | -1): void {
        const options = this.visibleOptions();
        const count = options.length;
        if (count === 0) return;

        // Tries each option once, stepping from the active one and wrapping
        // around the list, and stops at the first enabled one.
        const start = this.activeIndex();
        for (let offset = 1; offset <= count; offset++) {
            const index = (((start + delta * offset) % count) + count) % count;
            if (!options[index].disabled) {
                this.activeIndex.set(index);
                this.scrollActiveOptionIntoView();
                return;
            }
        }
    }

    /** `findLastIndex` of an enabled option. That method is ES2023, and Angular 18 projects compile against ES2022. */
    private findLastEnabledIndex(options: readonly ImsAutocompleteOption<T>[]): number {
        for (let index = options.length - 1; index >= 0; index--) {
            if (!options[index].disabled) return index;
        }

        return -1;
    }

    private moveToBoundary(boundary: 'first' | 'last'): void {
        const options = this.visibleOptions();
        const index = boundary === 'first'
            ? options.findIndex((option) => !option.disabled)
            : this.findLastEnabledIndex(options);

        if (index < 0) return;
        this.activeIndex.set(index);
        this.scrollActiveOptionIntoView();
    }

    private selectActiveOption(): void {
        const activeOption = this.activeOption();
        if (!activeOption) return;
        this.selectOption(activeOption);
    }

    /**
     * Closes the panel on Escape and stops the key there. CDK hands Escape to the
     * topmost overlay from a listener on `body`, and unless the app coalesces
     * events, change detection detaches this panel before the key gets there. The
     * topmost overlay is then a surrounding dialog, which would close as well.
     */
    private closeOnEscape(event: KeyboardEvent, commitText: boolean): void {
        event.preventDefault();
        event.stopPropagation();
        this.closePanel(commitText);
        this.focusOrigin();
    }

    private focusOrigin(): void {
        queueMicrotask(() => this.focus({preventScroll: true}));
    }

    private updatePanelGeometry(): void {
        const originRect = this.origin()?.nativeElement.getBoundingClientRect();
        if (!originRect) return;

        this.panelWidth.set(originRect.width);
        this.menuMinWidth.update((width) => Math.max(width, originRect.width));
        this.updateListboxMaxHeight(this.overlaySide);
        this.updateToolbarSide(originRect);
    }

    private updateToolbarSide(fallbackRect?: DOMRect): void {
        if (!this.showToolbar()) return;

        const menuRect = this.menu()?.nativeElement.getBoundingClientRect() ?? fallbackRect;
        if (!menuRect) return;

        this.toolbarSide.set(resolveToolbarSide(
            menuRect,
            this.toolbarPanel()?.nativeElement.getBoundingClientRect().width
        ));
    }

    private updateListboxMaxHeight(preferredSide?: ImsSelectionOverlaySide): void {
        const originRect = this.origin()?.nativeElement.getBoundingClientRect();
        if (!originRect) return;

        const reservedHeight = this.multiple() && !this.readonlyMultipleMode()
            ? SELECTION_FILTER_FALLBACK_HEIGHT
            : 0;
        const maxHeight = resolveListboxMaxHeight(originRect, reservedHeight, preferredSide, LISTBOX_BOUNDS);

        this.listboxMaxHeight.set(maxHeight);
        if (this.listboxMinHeight() > maxHeight) {
            this.listboxMinHeight.set(maxHeight);
        }
    }

    /** Re-measures the menu after the viewport renders a different set of rows. */
    onListboxScrolled(): void {
        if (!this.open()) return;
        queueMicrotask(() => this.captureMenuWidth());
    }

    private captureMenuWidth(): void {
        const menu = this.menu()?.nativeElement;
        if (!menu) return;

        // Kept exact: the overlay was placed at this width, and rounding it up would
        // push the menu's aligned edge a pixel past the field's.
        const width = menu.getBoundingClientRect().width + this.renderedLabelOverflow();
        if (width <= this.menuMinWidth()) return;

        this.menuMinWidth.set(width);
        // The overlay was placed for a narrower menu, such as before async results
        // arrived. Placing it again lets one that no longer fits move or flip.
        this.connectedOverlay()?.overlayRef?.updatePosition();
    }

    /**
     * How much wider the widest rendered label needs the menu to be.
     *
     * `sizingLabels` gives the menu its width from the longest labels by
     * character count, which is only a proxy for rendered width: in a
     * proportional font a shorter label made of wide glyphs outruns them, and
     * the browser truncates it even though the menu could have grown. A
     * truncated label still reports the width it wanted as its `scrollWidth`,
     * so the rows on screen correct the sizer's guess. Only rendered rows are
     * measured, so this stays cheap however long the list is; scrolling to a
     * wider row widens the menu then.
     */
    private renderedLabelOverflow(): number {
        const viewport = this.viewport()?.elementRef.nativeElement;
        if (!viewport) return 0;

        let overflow = 0;
        for (const label of viewport.querySelectorAll<HTMLElement>('.ims-autocomplete__option-label')) {
            // Both are rounded to whole pixels, so a label reported as fitting
            // exactly may still be a fraction short of its text.
            const missing = label.scrollWidth - label.clientWidth;
            if (missing > 0) overflow = Math.max(overflow, missing + 1);
        }

        return overflow;
    }

    private captureListboxHeight(): void {
        if (!this.open()) return;

        const height = Math.min(this.listboxMaxHeight(), Math.ceil(this.listboxHeight()));
        if (height > this.listboxMinHeight()) {
            this.listboxMinHeight.set(height);
        }
    }

    /**
     * Has the CDK re-measure the listbox and render the range it arrives at.
     * Runs when the options change and whenever the viewport element resizes.
     *
     * The CDK decides how many rows to render from a viewport size it measured
     * earlier, and grows that range only while too little of it lies past the
     * viewport's end. Measured at one row's height, it settles on eight rows;
     * measured again at the full height, it finds too few and grows. So the
     * measurement has to happen at the height the viewport ends up with, which
     * is why the element's own resizes trigger it and not only option changes:
     * measuring twice at the old height changes nothing, since
     * `setRenderedRange` ignores a range equal to the one it holds.
     *
     * `detectChanges` renders the new range in the same turn. The option rows
     * are embedded views of this component's own template, so this does not
     * wait for the CDK's own scheduling to reach them.
     */
    private scheduleListboxMeasure(): void {
        queueMicrotask(() => {
            const viewport = this.viewport();
            if (!viewport || !this.open()) return;

            viewport.checkViewportSize();
            this.changeDetectorRef.detectChanges();
        });
    }

    private scrollActiveOptionIntoView(): void {
        const viewport = this.viewport();
        const activeIndex = this.activeIndex();
        if (!viewport || activeIndex < 0) return;

        const optionHeight = this.optionHeight();
        const viewportSize = viewport.getViewportSize();
        const scrollTop = viewport.measureScrollOffset('top');
        const optionTop = activeIndex * optionHeight;
        const optionBottom = optionTop + optionHeight;
        const scrollBottom = scrollTop + viewportSize;

        if (optionTop < scrollTop) {
            viewport.scrollToOffset(optionTop, 'auto');
            return;
        }

        if (optionBottom > scrollBottom) {
            viewport.scrollToOffset(Math.max(0, optionBottom - viewportSize), 'auto');
        }
    }

    private scheduleDisplayMeasure(): void {
        if (this.measureFrame !== null) {
            cancelAnimationFrame(this.measureFrame);
        }

        this.measureFrame = requestAnimationFrame(() => {
            this.measureFrame = null;
            this.updateMultiDisplay();
        });
    }

    private updateMultiDisplay(): void {
        if (!this.multiple()) {
            this.multiDisplay.set(IMS_SELECTION_EMPTY_DISPLAY);
            return;
        }

        const measureText = this.measureTextElement()?.nativeElement;
        const measureBadge = this.measureBadgeElement()?.nativeElement;

        this.multiDisplay.set(resolveMultiDisplay(
            this.selectedLabels(),
            resolveAvailableValueWidth(this.valueRow()?.nativeElement, '.ims-autocomplete__badge'),
            (text) => measureTextWidth(measureText, text),
            (count) => measureTextWidth(measureBadge, `+${count}`)
        ));
    }
}
