import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, signal, untracked, viewChildren } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ImsButton } from '../../components/ims-button';
import { ImsTableDirective } from '../../components/ims-table';
import { ImsInputDirective } from '../../ims-input.directive';
import {
    IMS_VALUE_FLASH_DEFAULT_COLOR,
    IMS_VALUE_FLASH_DEFAULT_DURATION,
    IMS_VALUE_FLASH_DEFAULT_EFFECT,
    ImsValueFlashDirective,
    type ImsValueFlashEffect,
} from '../../shared/ims-value-flash.directive';

type EasingKey = 'igniteEasing' | 'coolEasing' | 'fadeEasing';
type PercentKey = 'peakFill' | 'coolFill';

const DEFAULT_PAUSE = 700;

/** Reads a color token from the page, when it is a hex color a color input can show. */
function tokenColor(name: string, fallback: string): string {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : fallback;
}

/** Whether a browser accepts `value` as an easing. */
function isEasing(value: string): boolean {
    return value.trim() !== '' && CSS.supports('transition-timing-function', value);
}

/**
 * Tunes `imsValueFlash` live. Every preview element carries the real directive,
 * bound to one control that a loop changes, so each flash is exactly what the
 * directive would play in an application.
 */
@Component({
    selector: 'app-value-flash-playground',
    standalone: true,
    imports: [DecimalPipe, ImsButton, ImsInputDirective, ImsTableDirective, ImsValueFlashDirective],
    templateUrl: './value-flash-playground.html',
    styleUrl: './value-flash-playground.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ValueFlashPlayground {
    protected readonly easings: readonly { key: EasingKey; label: string }[] = [
        { key: 'igniteEasing', label: 'הצתה · התחלה עד שיא' },
        { key: 'coolEasing', label: 'התקררות · שיא עד התקררות' },
        { key: 'fadeEasing', label: 'דעיכה · התקררות עד סוף' },
    ];

    protected readonly easingPresets = [
        'linear',
        'ease',
        'ease-in',
        'ease-out',
        'ease-in-out',
        'cubic-bezier(0.16, 1, 0.3, 1)',
        'cubic-bezier(0.22, 1, 0.36, 1)',
        'cubic-bezier(0.7, 0, 0.84, 0)',
        'cubic-bezier(0.65, 0, 0.35, 1)',
    ];

    private readonly defaultFill = tokenColor('--ims-color-value-changed', IMS_VALUE_FLASH_DEFAULT_COLOR);

    protected readonly shape = signal<ImsValueFlashEffect>(IMS_VALUE_FLASH_DEFAULT_EFFECT);
    protected readonly duration = signal(IMS_VALUE_FLASH_DEFAULT_DURATION);
    protected readonly fill = signal(this.defaultFill);

    protected readonly playing = signal(true);
    protected readonly pause = signal(DEFAULT_PAUSE);
    protected readonly frozen = signal(false);
    protected readonly freezeAt = signal(Math.round((IMS_VALUE_FLASH_DEFAULT_DURATION * IMS_VALUE_FLASH_DEFAULT_EFFECT.peakAt) / 100));

    /** Easing drafts as typed, so a half-typed `cubic-bezier(` stays in its field. */
    protected readonly easingDrafts = signal<Record<EasingKey, string>>({
        igniteEasing: IMS_VALUE_FLASH_DEFAULT_EFFECT.igniteEasing,
        coolEasing: IMS_VALUE_FLASH_DEFAULT_EFFECT.coolEasing,
        fadeEasing: IMS_VALUE_FLASH_DEFAULT_EFFECT.fadeEasing,
    });

    /** Every preview carries `[imsValueFlash]="tick"`, so one change flashes them all. */
    protected readonly tick = new FormControl(0, { nonNullable: true });
    protected readonly count = signal(0);
    protected readonly amount = computed(() => 1284.5 + this.count() * 17.25);

    protected readonly copied = signal(false);

    /** The moment frozen on, shown on the timeline. Never past the end. */
    protected readonly freezeShownAt = computed(() => Math.min(this.freezeAt(), this.duration()));

    /**
     * The fill's keyframes laid out along the timeline, so the strongest color
     * sits where the flash peaks. Easing is left out. The page is right-to-left,
     * so time runs toward the left.
     */
    protected readonly timelineGradient = computed(() => {
        const { peakAt, coolAt, peakFill, coolFill } = this.shape();
        const at = (percent: number): string => `color-mix(in srgb, ${this.fill()} ${percent}%, transparent)`;
        return `linear-gradient(to left, transparent 0%, ${at(peakFill)} ${peakAt}%, ${at(coolFill)} ${coolAt}%, transparent 100%)`;
    });

    protected readonly exportText = computed(() => {
        const shape = this.shape();
        const body = JSON.stringify(shape, null, 4)
            .replace(/"(\w+)":/g, '$1:')
            .replace(/"/g, "'");

        return [
            '// semantic-color-tokens.scss',
            `--ims-color-value-changed: ${this.fill()};`,
            '',
            `// [imsValueFlashDuration]="${this.duration()}"`,
            '// [imsValueFlashEffect]="effect", or the defaults in IMS_VALUE_FLASH_DEFAULT_EFFECT',
            `const effect: ImsValueFlashEffect = ${body};`,
        ].join('\n');
    });

    private readonly previews = viewChildren(ImsValueFlashDirective, { read: ElementRef });

    constructor() {
        // Continuous play: one flash, its full length, the pause, then the next.
        effect((onCleanup) => {
            if (!this.playing() || this.frozen()) {
                return;
            }

            let timer: ReturnType<typeof setTimeout>;
            const step = (): void => {
                this.flash();
                timer = setTimeout(step, untracked(this.duration) + untracked(this.pause));
            };

            timer = setTimeout(step, 0);
            onCleanup(() => clearTimeout(timer));
        });

        // While frozen, a change to the flash replays it at the frozen moment.
        // The replay waits a task, for the new settings to reach the directives.
        effect((onCleanup) => {
            this.shape();
            this.duration();
            this.fill();

            if (!untracked(this.frozen)) {
                return;
            }

            const timer = setTimeout(() => this.replayFrozen());
            onCleanup(() => clearTimeout(timer));
        });

        // Scrubbing moves the frozen flashes without replaying them.
        effect(() => {
            const at = this.freezeShownAt();

            if (untracked(this.frozen)) {
                this.seek(at);
            }
        });
    }

    protected flashOnce(): void {
        if (this.frozen()) {
            this.replayFrozen();
        } else {
            this.flash();
        }
    }

    protected onPlayingChange(event: Event): void {
        this.playing.set(checked(event));
    }

    protected onFrozenChange(event: Event): void {
        const frozen = checked(event);
        this.frozen.set(frozen);

        if (frozen) {
            this.replayFrozen();
        } else {
            for (const animation of this.flashes()) {
                animation.play();
            }
        }
    }

    protected onNumber(target: 'duration' | 'pause' | 'freezeAt', event: Event): void {
        const value = numberOf(event);

        if (value !== null) {
            this[target].set(value);
        }
    }

    protected onPeakAt(event: Event): void {
        const value = numberOf(event);

        if (value !== null) {
            this.shape.update((shape) => ({ ...shape, peakAt: value, coolAt: Math.max(shape.coolAt, value) }));
        }
    }

    protected onCoolAt(event: Event): void {
        const value = numberOf(event);

        if (value !== null) {
            this.shape.update((shape) => ({ ...shape, coolAt: value, peakAt: Math.min(shape.peakAt, value) }));
        }
    }

    protected onPercent(key: PercentKey, event: Event): void {
        const value = numberOf(event);

        if (value !== null) {
            this.shape.update((shape) => ({ ...shape, [key]: value }));
        }
    }

    protected onEasing(key: EasingKey, event: Event): void {
        const value = (event.target as HTMLInputElement).value;
        this.easingDrafts.update((drafts) => ({ ...drafts, [key]: value }));

        // Only a valid easing reaches the directive: `animate()` throws on any other.
        if (isEasing(value)) {
            this.shape.update((shape) => ({ ...shape, [key]: value.trim() }));
        }
    }

    protected easingInvalid(key: EasingKey): boolean {
        return !isEasing(this.easingDrafts()[key]);
    }

    protected onColor(event: Event): void {
        this.fill.set((event.target as HTMLInputElement).value.toUpperCase());
    }

    protected reset(): void {
        this.shape.set(IMS_VALUE_FLASH_DEFAULT_EFFECT);
        this.easingDrafts.set({
            igniteEasing: IMS_VALUE_FLASH_DEFAULT_EFFECT.igniteEasing,
            coolEasing: IMS_VALUE_FLASH_DEFAULT_EFFECT.coolEasing,
            fadeEasing: IMS_VALUE_FLASH_DEFAULT_EFFECT.fadeEasing,
        });
        this.duration.set(IMS_VALUE_FLASH_DEFAULT_DURATION);
        this.pause.set(DEFAULT_PAUSE);
        this.fill.set(this.defaultFill);
    }

    protected async copyExport(): Promise<void> {
        await navigator.clipboard.writeText(this.exportText());
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 1500);
    }

    private flash(): void {
        this.count.update((count) => count + 1);
        this.tick.setValue(this.count());
    }

    /** Starts a flash and holds it still at the frozen moment. */
    private replayFrozen(): void {
        this.flash();
        this.seek(this.freezeShownAt());
    }

    private seek(at: number): void {
        for (const animation of this.flashes()) {
            animation.pause();
            animation.currentTime = at;
        }
    }

    /** The directive's flashes on the previews. CSS transitions of the same elements are left alone. */
    private flashes(): Animation[] {
        return this.previews()
            .flatMap((preview) => (preview.nativeElement as HTMLElement).getAnimations())
            .filter((animation) => !(animation instanceof CSSTransition) && !(animation instanceof CSSAnimation));
    }
}

function checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
}

/** The number in an input, or `null` while it holds none. */
function numberOf(event: Event): number | null {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    return Number.isFinite(value) ? value : null;
}
