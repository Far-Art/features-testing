import {
    booleanAttribute,
    computed,
    Directive,
    effect,
    ElementRef,
    forwardRef,
    inject,
    input,
    model,
    Renderer2
} from '@angular/core';
import {IMS_TOOLTIP_DEFAULTS, ImsTooltipDefaults, ImsTooltipDefaultsProvider} from '../ims-tooltip/ims-tooltip.types';

/**
 * How the button is coloured. `light` is a white plate with a coloured glyph;
 * `dark` is the inverse, a solid fill with a white glyph.
 */
export type ImsExpandCollapseButtonVariation = 'light' | 'dark';

/** Which voice the button speaks in: the same four words as every other ims component. */
export type ImsExpandCollapseButtonSeverity = 'info' | 'success' | 'warning' | 'danger';

/**
 * A square button that shows and hides something: a plus that turns into a
 * minus as it opens.
 *
 * ```html
 * <button imsExpandCollapseButton [(expanded)]="open" aria-controls="details"></button>
 * <button imsExpandCollapseButton variation="dark" [(expanded)]="open"></button>
 * ```
 *
 * It stands alone: it is not an `ims-button` and takes neither its class nor
 * its styles. The glyph turning is its only response to the pointer.
 *
 * It ignores an `ims-readonly` scope. Readonly protects data, and this button
 * changes none: showing or hiding a section is how a readonly view gets read.
 *
 * It names itself from `expandAriaLabel` / `collapseAriaLabel` and reports
 * `aria-expanded`. An `aria-label` written at the call site, in either
 * spelling, wins over both.
 *
 * Presentation is in the global src/styles/ims-expand-collapse-button.scss.
 */
@Directive({
    selector: 'button[imsExpandCollapseButton]',
    standalone: true,
    providers: [{provide: IMS_TOOLTIP_DEFAULTS, useExisting: forwardRef(() => ImsExpandCollapseButtonDirective)}],
    host: {
        type: 'button',
        class: 'ims-expand-collapse-button',
        '[class.ims-expand-collapse-button--dark]': 'variation() === "dark"',
        '[class.ims-expand-collapse-button--success]': 'severity() === "success"',
        '[class.ims-expand-collapse-button--warning]': 'severity() === "warning"',
        '[class.ims-expand-collapse-button--danger]': 'severity() === "danger"',
        '[class.ims-expand-collapse-button--expanded]': 'expanded()',
        '[attr.aria-expanded]': 'expanded() ? "true" : "false"',
        '[attr.disabled]': 'disabled() ? "" : null',
        '(click)': 'toggle()'
    }
})
export class ImsExpandCollapseButtonDirective implements ImsTooltipDefaultsProvider {
    /** Whether the thing this button controls is showing. Two-way bindable. */
    readonly expanded = model(false);
    /**
     * `light` (the default) or `dark`.
     *
     * @defaultValue `'light'`
     */
    readonly variation = input<ImsExpandCollapseButtonVariation>('light');
    /**
     * The colour of a light button's glyph and of a dark one's fill. Bound as
     * `ims-button-severity`, as on every other button.
     *
     * @defaultValue `'info'`, the house blue
     */
    readonly severity = input<ImsExpandCollapseButtonSeverity>('info', {alias: 'ims-button-severity'});
    /**
     * The native disabled state.
     *
     * @defaultValue `false`
     */
    readonly disabled = input<boolean, boolean | string | null | undefined>(false, {transform: booleanAttribute});
    /**
     * Accessible name while collapsed.
     *
     * @defaultValue `'הרחב'`
     */
    readonly expandAriaLabel = input('הרחב');
    /**
     * Accessible name while expanded.
     *
     * @defaultValue `'כווץ'`
     */
    readonly collapseAriaLabel = input('כווץ');
    /** A tooltip placed on this button takes its severity unless it names its own. */
    readonly tooltipDefaults = computed<ImsTooltipDefaults>(() => ({severity: this.severity()}));

    private readonly host = inject<ElementRef<HTMLButtonElement>>(ElementRef);
    private readonly renderer = inject(Renderer2);
    /** The `aria-label` this button wrote for itself and still holds, or null. */
    private ownLabel: string | null = null;

    constructor() {
        effect(() => this.syncLabel(this.expanded() ? this.collapseAriaLabel() : this.expandAriaLabel()));
    }

    /** Flips `expanded`, unless the button is disabled. */
    toggle(): void {
        if (this.disabled()) return;
        this.expanded.update((expanded) => !expanded);
    }

    /**
     * Writes the name, unless the call site wrote one. Not a host binding: that
     * would overwrite a static `aria-label` in the template and a bound one
     * alike. A label that is missing, or still the one last written here, is
     * this button's to change; any other came from the call site.
     */
    private syncLabel(label: string): void {
        const host = this.host.nativeElement;
        const current = host.getAttribute('aria-label');

        if (current !== null && current !== this.ownLabel) {
            this.ownLabel = null;
            return;
        }

        this.renderer.setAttribute(host, 'aria-label', label);
        this.ownLabel = label;
    }
}
