import {booleanAttribute, Directive, effect, ElementRef, inject, input, numberAttribute, Renderer2} from '@angular/core';

/** How many rays a side has. A corner shows the first 7. src/styles/ims-glow.scss turns them. */
const RAY_COUNT = 11;

/**
 * Whose colours a glow takes.
 *
 * `neutral` and `info` are the same purple and blue. Both are here so that a host
 * with a severity of its own can pass it straight through.
 */
export type ImsGlowSeverity = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/**
 * Where on the host the light comes from: a corner, or the middle of a side.
 *
 * Physical sides, so a position is the same one in RTL and LTR.
 */
export type ImsGlowPosition =
    | 'top-left'
    | 'top'
    | 'top-right'
    | 'right'
    | 'bottom-right'
    | 'bottom'
    | 'bottom-left'
    | 'left';

/**
 * Lights a corner or a side of any element with a soft glow and a fan of overlapping
 * rays, above its background and below its content.
 *
 * ```html
 * <section class="offer" imsGlow>…</section>
 * <div class="card" imsGlow imsGlowSeverity="success">…</div>
 * <div class="card" [imsGlow]="suggested()">…</div>
 * <div class="card" imsGlow imsGlowPosition="top" imsGlowSize="20rem" imsGlowOpacity="0.3">…</div>
 * ```
 *
 * `ims-panel` has the same glow built in, as its `glow` input.
 *
 * The glow is a hidden element appended to the host while it is on, so the host has
 * to be able to have children. An `input`, a `textarea` or an `img` cannot: put the
 * glow on a wrapper instead.
 *
 * Decoration only. It says nothing to assistive technology, so anything it is
 * meant to convey has to be in the content as well.
 *
 * Presentation comes from the global `.ims-glow` class in src/styles/ims-glow.scss.
 */
@Directive({
    selector: '[imsGlow]',
    standalone: true,
    host: {
        '[class.ims-glow]': 'enabled()',
        '[class.ims-glow--success]': 'enabled() && severity() === "success"',
        '[class.ims-glow--warning]': 'enabled() && severity() === "warning"',
        '[class.ims-glow--danger]': 'enabled() && severity() === "danger"',
        // `bottom-right` has no class: it is what the stylesheet already declares.
        '[class.ims-glow--top-left]': 'enabled() && position() === "top-left"',
        '[class.ims-glow--top]': 'enabled() && position() === "top"',
        '[class.ims-glow--top-right]': 'enabled() && position() === "top-right"',
        '[class.ims-glow--right]': 'enabled() && position() === "right"',
        '[class.ims-glow--bottom]': 'enabled() && position() === "bottom"',
        '[class.ims-glow--bottom-left]': 'enabled() && position() === "bottom-left"',
        '[class.ims-glow--left]': 'enabled() && position() === "left"',
        '[style.--ims-glow-size]': 'size()',
        '[style.--ims-glow-opacity]': 'opacity()',
        '[style.--ims-glow-rays-opacity]': 'raysOpacity()'
    }
})
export class ImsGlow {
    /** Whether the glow is on. The bare attribute turns it on; bind `false` to turn it off. */
    readonly enabled = input<boolean, boolean | string | null | undefined>(false, {
        alias: 'imsGlow',
        transform: booleanAttribute
    });

    /**
     * The colours of the glow: purple and blue for `neutral` and `info`, the status
     * hue for the rest. It colours the glow alone, never the host.
     *
     * @defaultValue `'neutral'`
     */
    readonly severity = input<ImsGlowSeverity>('neutral', {alias: 'imsGlowSeverity'});

    /**
     * Where the light comes from: a corner, or the middle of a side.
     *
     * @defaultValue `'bottom-right'`
     */
    readonly position = input<ImsGlowPosition>('bottom-right', {alias: 'imsGlowPosition'});

    /**
     * How far the glow reaches from its source: any CSS length, or a number of pixels.
     * The rays scale with it. A host too short for it gets a smaller glow.
     *
     * This and the two strengths below set the CSS variable of the same name. `null`
     * leaves it to the stylesheet.
     */
    readonly size = input<string | null, string | number | null | undefined>(null, {
        alias: 'imsGlowSize',
        transform: toCssLength
    });

    /** Strength of the soft glow, from 0 to 1. The rays have their own. */
    readonly opacity = input<number | null, number | string | null | undefined>(null, {
        alias: 'imsGlowOpacity',
        transform: toOpacity
    });

    /** Strength of the rays, from 0 to 1. `0` leaves the soft glow alone. */
    readonly raysOpacity = input<number | null, number | string | null | undefined>(null, {
        alias: 'imsGlowRaysOpacity',
        transform: toOpacity
    });

    private readonly renderer = inject(Renderer2);
    private layer: HTMLElement | null = null;

    constructor() {
        const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

        // Not removed on destroy: the layer goes with the host, and a host that
        // animates out keeps its glow until it is gone.
        effect(() => {
            if (this.enabled() && !this.layer) {
                this.layer = this.createLayer();
                this.renderer.appendChild(host, this.layer);
            } else if (!this.enabled() && this.layer) {
                this.renderer.removeChild(host, this.layer);
                this.layer = null;
            }
        });
    }

    private createLayer(): HTMLElement {
        const layer = this.createSpan('ims-glow__layer');
        const source = this.createSpan('ims-glow__source');
        const rays = this.createSpan('ims-glow__rays');

        for (let ray = 0; ray < RAY_COUNT; ray++) {
            this.renderer.appendChild(rays, this.createSpan('ims-glow__ray'));
        }

        this.renderer.setAttribute(layer, 'aria-hidden', 'true');
        this.renderer.appendChild(source, rays);
        this.renderer.appendChild(layer, source);
        return layer;
    }

    private createSpan(className: string): HTMLElement {
        const span: HTMLElement = this.renderer.createElement('span');
        this.renderer.addClass(span, className);
        return span;
    }
}

function toCssLength(value: string | number | null | undefined): string | null {
    const length = String(value ?? '').trim();

    if (!length) {
        return null;
    }

    return Number.isNaN(Number(length)) ? length : `${length}px`;
}

function toOpacity(value: number | string | null | undefined): number | null {
    const opacity = numberAttribute(value, Number.NaN);
    return Number.isNaN(opacity) ? null : opacity;
}
