import { AfterContentChecked, Directive, ElementRef, Signal, booleanAttribute, computed, effect, inject, input, isSignal, numberAttribute, signal, untracked } from '@angular/core';
import { AbstractControl, NgControl, NgModel } from '@angular/forms';

/** Flash color when no `--ims-color-value-changed` reaches the host. */
export const IMS_VALUE_FLASH_DEFAULT_COLOR = '#FEF4D7';

/** Length of one flash, in milliseconds, unless `imsValueFlashDuration` sets another. */
export const IMS_VALUE_FLASH_DEFAULT_DURATION = 800;

/**
 * The shape of a flash: when its background peaks and cools, how strong it is
 * at those moments, and how it eases between them.
 *
 * The color is `--ims-color-value-changed`, and the length is `imsValueFlashDuration`.
 */
export interface ImsValueFlashEffect {
    /** When the flash peaks, in percent of its duration. */
    readonly peakAt: number;
    /** When it has cooled, in percent of its duration. Never before `peakAt`. */
    readonly coolAt: number;
    /** Easing from the start to the peak. */
    readonly igniteEasing: string;
    /**
     * Easing from the peak until it has cooled. One that slows to a stop there,
     * such as `ease-in-out`, holds the cooled moment long enough to read as a
     * second flash.
     */
    readonly coolEasing: string;
    /** Easing from the cooled state to the end. */
    readonly fadeEasing: string;
    /**
     * Percent of the flash color in the background at the peak. The host's own
     * background makes up the rest. Keep it above `coolFill`, or the flash
     * keeps strengthening after its peak.
     */
    readonly peakFill: number;
    /** Percent of the flash color in the background once cooled. The host's own background makes up the rest. */
    readonly coolFill: number;
}

/**
 * The flash every `imsValueFlash` plays unless `imsValueFlashEffect` changes it.
 *
 * It rises quickly to full color, then only fades: linearly to the cooled
 * moment and easing out after it, so it never stalls partway and starts again.
 */
export const IMS_VALUE_FLASH_DEFAULT_EFFECT: ImsValueFlashEffect = {
    peakAt: 10,
    coolAt: 85,
    igniteEasing: 'ease-out',
    coolEasing: 'linear',
    fadeEasing: 'ease-out',
    peakFill: 100,
    coolFill: 30,
};

/**
 * Flashes the host's background a pale amber when the value of a form control
 * or a signal changes, then fades it back to the host's own background.
 *
 * ```html
 * <input imsInput [formControl]="total" imsValueFlash />
 * <td [imsValueFlash]="row.controls.price">{{ row.controls.price.value }}</td>
 * <output [imsValueFlash]="sum">{{ sum() }}</output>
 * <input imsInput [formControl]="total" imsValueFlash imsValueFlashUniqueValue />
 * ```
 *
 * - A bare attribute watches the control bound to the host itself, through
 *   `formControl`, `formControlName` or `ngModel`. On a host with none, it does
 *   nothing.
 * - Any other element names the control to watch. Any `AbstractControl` works: a
 *   `FormGroup` or `FormArray` flashes when any of its descendants changes.
 * - A signal is passed itself, not called: `sum`, not `sum()`. Any signal works,
 *   `computed`, `input` and `model` included. One that holds a control watches
 *   that control.
 * - Every change a control emits through `valueChanges` flashes, even one that
 *   sets the value it already had, or that enables or disables the control.
 * - With `imsValueFlashUniqueValue`, only a value that differs from the previous
 *   one flashes. Values are compared by content.
 * - A signal reports only a value its own `equal` finds new, so setting the same
 *   number or string again never flashes. A new object with the same content
 *   does, unless `imsValueFlashUniqueValue` is on. A signal set several times in
 *   one turn flashes once.
 * - A change during a flash starts it over.
 * - Only the background color animates. The color is `--ims-color-value-changed`,
 *   read from the host when the flash starts, so a page can override it on the
 *   host or any ancestor.
 * - `imsValueFlashEffect` reshapes the flash: its timing, easing and strength.
 *   The value-flash demo page has a playground for tuning one.
 *
 * The user's own typing flashes too. Place the directive on fields whose value
 * changes from elsewhere, such as derived totals or values pushed from the
 * server.
 */
@Directive({
    selector: '[imsValueFlash]',
    standalone: true,
})
export class ImsValueFlashDirective implements AfterContentChecked {
    /**
     * The control or signal to watch. An empty value, as from a bare attribute,
     * uses the host's own control. `null` and `undefined` turn the flash off.
     */
    readonly source = input<AbstractControl | Signal<unknown> | '' | null | undefined>(undefined, { alias: 'imsValueFlash' });

    /** Length of one flash, in milliseconds. */
    readonly duration = input<number, number | string | null | undefined>(IMS_VALUE_FLASH_DEFAULT_DURATION, {
        alias: 'imsValueFlashDuration',
        transform: (value: number | string | null | undefined) => Math.max(0, numberAttribute(value, IMS_VALUE_FLASH_DEFAULT_DURATION)),
    });

    /**
     * Replaces parts of `IMS_VALUE_FLASH_DEFAULT_EFFECT`. Read when a flash
     * starts, so a change applies from the next flash.
     */
    readonly effect = input<Partial<ImsValueFlashEffect> | null | undefined>(null, { alias: 'imsValueFlashEffect' });

    /** Flash only when the new value differs in content from the previous one. */
    readonly imsValueFlashUniqueValue = input<boolean, boolean | string | null | undefined>(false, { transform: booleanAttribute });

    private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /** The form directive on this same host, if any. */
    private readonly ngControl = inject(NgControl, { self: true, optional: true });

    /** The control that form directive is bound to. It can be swapped for another. */
    private readonly hostControl = signal<AbstractControl | null>(null);

    /** What to watch: the source, or the control it stands for. */
    private readonly watched = computed<AbstractControl | Signal<unknown> | null | undefined>(() => {
        const source = this.source();

        if (source === '') {
            return this.hostControl();
        }

        if (isSignal(source)) {
            const held = source();
            return held instanceof AbstractControl ? held : source;
        }

        return source;
    });

    /** The watched signal and the last value seen in it. `null` while none is watched. */
    private seen: { readonly source: Signal<unknown>; readonly value: unknown } | null = null;

    /** The running flash, if any. */
    private animation: Animation | null = null;

    constructor() {
        effect(() => {
            const source = this.watched();
            const previous = this.seen;

            if (!isSignal(source)) {
                this.seen = null;
                return;
            }

            const value = source();
            this.seen = { source, value };

            // The first value of a signal is the baseline: binding one, or
            // swapping it for another, never flashes.
            if (previous?.source === source) {
                this.flashForChange(previous.value, value);
            }
        });

        effect((onCleanup) => {
            const control = this.watched();

            if (!control || isSignal(control)) {
                return;
            }

            let stop: (() => void) | null = null;
            let cancelled = false;

            const start = (): void => {
                if (!cancelled) {
                    stop = this.watch(control);
                }
            };

            // `ngModel` hands its control the first value in a microtask, which
            // would count as a change. Waiting one lets that value land first.
            if (this.ngControl instanceof NgModel && this.ngControl.control === control) {
                queueMicrotask(start);
            } else {
                start();
            }

            onCleanup(() => {
                cancelled = true;
                stop?.();
            });
        });
    }

    /** Runs once the form directive beside this one has settled on its control. */
    ngAfterContentChecked(): void {
        this.hostControl.set(this.ngControl?.control ?? null);
    }

    /**
     * Flashes on changes of `control` from here on, and returns the function
     * that stops it. The value it holds now is the baseline: binding a
     * control never flashes, only a later change does.
     */
    private watch(control: AbstractControl): () => void {
        let previous: unknown = untracked(() => control.getRawValue());

        const subscription = control.valueChanges.subscribe(() => {
            const before = previous;
            previous = control.getRawValue();
            this.flashForChange(before, previous);
        });

        return () => subscription.unsubscribe();
    }

    /** Flashes for a value just set, unless only unique values flash and it equals the previous one. */
    private flashForChange(previous: unknown, current: unknown): void {
        if (!untracked(this.imsValueFlashUniqueValue) || !sameValue(previous, current)) {
            this.flash();
        }
    }

    private flash(): void {
        // jsdom, for one, has no Web Animations API.
        if (typeof this.host.animate !== 'function') {
            return;
        }

        // Cancelled before the host's style is read, so a restart starts from
        // the host's own background, not from a frame of the last flash.
        this.animation?.cancel();

        const style = getComputedStyle(this.host);
        const color = style.getPropertyValue('--ims-color-value-changed').trim() || IMS_VALUE_FLASH_DEFAULT_COLOR;
        const shape: ImsValueFlashEffect = { ...IMS_VALUE_FLASH_DEFAULT_EFFECT, ...untracked(this.effect) };

        this.animation = this.host.animate(flashKeyframes(shape, color, style.backgroundColor), { duration: untracked(this.duration) });
    }
}

/** Keyframes of one flash in `color` on a host whose own background is `background`. */
function flashKeyframes(shape: ImsValueFlashEffect, color: string, background: string): Keyframe[] {
    // Offsets must not run backwards, or `animate()` throws.
    const peakAt = clamp(shape.peakAt, 0, 100);
    const coolAt = clamp(shape.coolAt, peakAt, 100);

    // No keyframe at the end: the fade lands on whatever background the host's
    // own styles give it at that moment, hover included, and nothing jumps
    // when the animation ends.
    return [
        { offset: 0, easing: shape.igniteEasing, backgroundColor: background },
        { offset: peakAt / 100, easing: shape.coolEasing, backgroundColor: mix(color, shape.peakFill, background) },
        { offset: coolAt / 100, easing: shape.fadeEasing, backgroundColor: mix(color, shape.coolFill, background) },
    ];
}

/** `percent` of `color` mixed into `base`. */
function mix(color: string, percent: number, base: string): string {
    return `color-mix(in srgb, ${color} ${clamp(percent, 0, 100)}%, ${base})`;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/**
 * Whether two values hold the same content.
 *
 * A `FormGroup`, a `FormArray` or a `computed` can build a new value every time,
 * so arrays, sets, maps and plain objects compare by their entries. An object
 * that reduces to a primitive, such as a `Date` or a Luxon `DateTime`, compares
 * by that primitive. Any other object, such as a `File`, equals only itself: its
 * entries don't tell what it holds.
 */
function sameValue(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) {
        return true;
    }

    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
        return false;
    }

    if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) {
        return false;
    }

    if (Array.isArray(a)) {
        const other = b as unknown[];
        return a.length === other.length && a.every((item, index) => sameValue(item, other[index]));
    }

    if (a instanceof Set || a instanceof Map) {
        return sameValue([...(a as Iterable<unknown>)], [...(b as Iterable<unknown>)]);
    }

    const prototype: unknown = Object.getPrototypeOf(a);

    // Without a prototype there is no `valueOf` to call.
    const primitive: unknown = prototype === null ? a : a.valueOf();

    if (primitive !== a) {
        return Object.is(primitive, b.valueOf());
    }

    if (prototype !== null && prototype !== Object.prototype) {
        return false;
    }

    const entriesA = a as Record<string, unknown>;
    const entriesB = b as Record<string, unknown>;
    const keys = Object.keys(entriesA);

    return keys.length === Object.keys(entriesB).length && keys.every((key) => Object.hasOwn(entriesB, key) && sameValue(entriesA[key], entriesB[key]));
}
