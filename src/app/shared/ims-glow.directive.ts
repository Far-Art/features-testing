import {booleanAttribute, Directive, effect, ElementRef, inject, input, Renderer2} from '@angular/core';

/** How many rays the fan has. src/styles/ims-glow.scss turns this many. */
const RAY_COUNT = 7;

/**
 * Whose colours a glow takes.
 *
 * `neutral` and `info` are the same purple and blue. Both are here so that a host
 * with a severity of its own can pass it straight through.
 */
export type ImsGlowSeverity = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/**
 * Lights the bottom right corner of any element with a soft glow and a fan of
 * overlapping rays, above its background and below its content.
 *
 * ```html
 * <section class="offer" imsGlow>…</section>
 * <div class="card" imsGlow imsGlowSeverity="success">…</div>
 * <div class="card" [imsGlow]="suggested()">…</div>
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
        '[class.ims-glow--danger]': 'enabled() && severity() === "danger"'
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
        const rays = this.createSpan('ims-glow__rays');

        for (let ray = 0; ray < RAY_COUNT; ray++) {
            this.renderer.appendChild(rays, this.createSpan('ims-glow__ray'));
        }

        this.renderer.setAttribute(layer, 'aria-hidden', 'true');
        this.renderer.appendChild(layer, rays);
        return layer;
    }

    private createSpan(className: string): HTMLElement {
        const span: HTMLElement = this.renderer.createElement('span');
        this.renderer.addClass(span, className);
        return span;
    }
}
