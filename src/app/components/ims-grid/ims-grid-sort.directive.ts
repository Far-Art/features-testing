import {computed, DestroyRef, Directive, effect, inject, input, output, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {AbstractControl, FormArray, FormControl, FormGroup} from '@angular/forms';
import {MatSort, Sort} from '@angular/material/sort';


/** Resolves the value used to sort an item for a given field id. */
export type ImsGridSortAccessor<T> = (item: T, field: string) => unknown;
/**
 * What `[imsGridSort]` accepts: plain rows, or a `FormArray` whose controls are
 * the rows. For a `FormArray`, `T` is the control type.
 */
export type ImsGridSortData<T> = T[] | FormArray<T & AbstractControl>;
/** Compares two resolved sort values for a field. */
export type ImsGridSortCompare = (left: unknown, right: unknown, field: string) => number;

@Directive({
    selector: 'ims-grid[imsGridSort]',
    standalone: true,
    exportAs: 'imsGridSort',
    hostDirectives: [
        {
            directive: MatSort,
            inputs: [
                'matSortActive',
                'matSortStart',
                'matSortDirection',
                'matSortDisableClear',
                'matSortDisabled'
            ],
            outputs: ['matSortChange']
        }
    ]
})
/**
 * Adds data sorting behavior to an `ims-grid` while delegating header UI state
 * to Angular Material `MatSort`.
 *
 * Consumers pass the source data to `[imsGridSort]` and render
 * `#sort="imsGridSort"; sort.sortedData()`. The directive never mutates the
 * source data array; sorted output is stable and recomputed from current inputs.
 *
 * The source can also be a `FormArray`. `sortedData()` then holds its controls,
 * ready for `[formGroup]` on each row, and the default accessor resolves the
 * field from each control's raw value, so a disabled control still sorts by
 * its value. A custom accessor receives the control itself. The FormArray is
 * never reordered either.
 *
 * Rows re-sort when the sort changes or a control is added, removed or
 * replaced. Editing a value does not re-sort, so the row being edited stays
 * where it is; the next sort change places it by its new value. Structural
 * changes made with `emitEvent: false` are not seen until the next sort change.
 */
export class ImsGridSortDirective<T> {
    /** Source data to sort. Returned as-is when no sort direction is active. */
    readonly data = input<ImsGridSortData<T>>([], {alias: 'imsGridSort'});
    /** Optional custom accessor for resolving values from each data item. */
    readonly accessor = input<ImsGridSortAccessor<T> | null>(null, {alias: 'imsGridSortAccessor'});
    /** Optional custom comparator for resolved sort values. */
    readonly compare = input<ImsGridSortCompare | null>(null, {alias: 'imsGridSortCompare'});
    /** Emits whenever the computed sorted data changes. */
    readonly sortedDataChange = output<T[]>({alias: 'imsGridSortedDataChange'});
    private readonly destroyRef = inject(DestroyRef);
    private readonly matSort = inject(MatSort, {host: true});
    private readonly sortState = signal<Sort>({
        active: '',
        direction: ''
    });
    /**
     * Bumped when a source FormArray gains, loses or replaces a control. Its
     * `controls` array is mutated in place, so nothing else tells `sortedData`.
     */
    private readonly formArrayVersion = signal(0);
    /** The rows of `data`: the array itself, or a FormArray's controls. */
    private readonly items = computed<T[]>(() => {
        const data = this.data();
        if (data instanceof FormArray) {
            this.formArrayVersion();
            return [...data.controls] as T[];
        }

        return data;
    });
    /** Current sorted view of `data`, suitable for Angular `@for` rendering. */
    readonly sortedData = computed<T[]>(() => {
        const data = this.items();
        const sort = this.sortState();
        if (!sort.active || !sort.direction) {
            return data;
        }

        const accessor = this.accessor() ?? (this.data() instanceof FormArray ? resolveControlValue : null);
        const compare = this.compare() ?? compareSortValues;
        const activeField = sort.active;
        const directionMultiplier = sort.direction === 'asc' ? 1 : -1;

        return data
            .map((item, index) => ({
                item,
                index
            }))
            .sort((left, right) => {
                const leftValue = accessor
                    ? accessor(left.item, activeField)
                    : resolvePathValue(left.item, activeField);
                const rightValue = accessor
                    ? accessor(right.item, activeField)
                    : resolvePathValue(right.item, activeField);
                const result = compare(leftValue, rightValue, activeField) * directionMultiplier;
                return result !== 0 ? result : left.index - right.index;
            })
            .map(({item}) => item);
    });

    constructor() {
        this.matSort.sortChange
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((sort) => this.sortState.set(sort));

        queueMicrotask(() => {
            this.sortState.set({
                active: this.matSort.active,
                direction: this.matSort.direction
            });
        });

        effect((onCleanup) => {
            const data = this.data();
            if (!(data instanceof FormArray)) {
                return;
            }

            // valueChanges also fires for every edit inside the rows; only a
            // change to the set of controls bumps the version.
            let controls: AbstractControl[] = [...data.controls];
            const subscription = data.valueChanges.subscribe(() => {
                if (sameControls(controls, data.controls)) {
                    return;
                }

                controls = [...data.controls];
                this.formArrayVersion.update((version) => version + 1);
            });
            onCleanup(() => subscription.unsubscribe());
        // `allowSignalWrites` lets this effect bump `formArrayVersion` on
        // Angular 18. Later versions allow it and ignore the flag.
        }, {allowSignalWrites: true});

        effect(() => {
            this.sortedDataChange.emit(this.sortedData());
        });
    }
}

/** Resolves a field from a FormArray row, including disabled descendants. */
function resolveControlValue(control: unknown, field: string): unknown {
    if (!(control instanceof AbstractControl)) {
        return resolvePathValue(control, field);
    }

    const value: unknown = control instanceof FormGroup || control instanceof FormArray || control instanceof FormControl
        ? control.getRawValue()
        : control.value;
    return resolvePathValue(value, field);
}

function sameControls(previous: AbstractControl[], current: AbstractControl[]): boolean {
    return previous.length === current.length && previous.every((control, index) => control === current[index]);
}

/** Resolves dot-path fields such as `insured.name.first` from arbitrary row data. */
function resolvePathValue(item: unknown, field: string): unknown {
    if (item === null || item === undefined) {
        return '';
    }

    const path = field
        .split('.')
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0);

    if (path.length === 0) {
        return item;
    }

    let current: unknown = item;
    for (const segment of path) {
        if (current === null || current === undefined || typeof current !== 'object') {
            return '';
        }

        current = (current as Record<string, unknown>)[segment];
    }

    return current ?? '';
}

/** Default comparator that handles numbers, booleans, dates, numeric strings, and text. */
function compareSortValues(left: unknown, right: unknown): number {
    const normalizedLeft = normalizeSortValue(left);
    const normalizedRight = normalizeSortValue(right);

    if (typeof normalizedLeft === 'number' && typeof normalizedRight === 'number') {
        return normalizedLeft - normalizedRight;
    }

    return String(normalizedLeft).localeCompare(String(normalizedRight), undefined, {
        numeric: true,
        sensitivity: 'base'
    });
}

/** Normalizes common value types before comparison. */
function normalizeSortValue(value: unknown): number | string {
    if (value === null || value === undefined) {
        return '';
    }

    if (typeof value === 'number') {
        return Number.isNaN(value) ? 0 : value;
    }

    if (typeof value === 'boolean') {
        return value ? 1 : 0;
    }

    if (value instanceof Date) {
        return value.getTime();
    }

    const stringValue = String(value).trim();
    const compactNumber = stringValue.replace(/[$,%\s]/g, '');
    if (/^-?\d+(\.\d+)?$/.test(compactNumber)) {
        return Number(compactNumber);
    }

    return stringValue.toLocaleLowerCase();
}
