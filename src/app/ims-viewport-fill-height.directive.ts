import {
    booleanAttribute,
    Directive,
    DestroyRef,
    ElementRef,
    effect,
    inject,
    input,
    NgZone,
    numberAttribute,
    Renderer2
} from '@angular/core';
import {CdkVirtualScrollViewport} from '@angular/cdk/scrolling';

/**
 * Makes a `cdk-virtual-scroll-viewport` as tall as its container has room for,
 * and keeps it so while the container or anything beside the viewport changes
 * size:
 *
 * ```html
 * <div class="panel"> <!-- has a height of its own -->
 *     <ims-grid ims-table>
 *         <ims-grid-header>…</ims-grid-header>
 *         <cdk-virtual-scroll-viewport imsViewportFillHeight itemSize="32">…</cdk-virtual-scroll-viewport>
 *         <ims-grid-footer>…</ims-grid-footer>
 *     </ims-grid>
 * </div>
 * ```
 *
 * The container is the viewport's parent or, for a viewport inside an
 * `ims-grid`, the grid's parent: the grid is only as tall as its rows. What
 * stands above and below the viewport, a header or a footer, keeps its height
 * and the viewport takes the rest.
 *
 * The container needs a height that does not come from its content: a fixed
 * one, a percentage, or a flex or grid track with `min-block-size: 0`. In a
 * container without one, the viewport fills to the bottom of the window.
 */
@Directive({
    selector: 'cdk-virtual-scroll-viewport[imsViewportFillHeight]',
    standalone: true
})
export class ImsViewportFillHeightDirective {
    private readonly host = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly viewport = inject(CdkVirtualScrollViewport, {host: true});
    private readonly destroyRef = inject(DestroyRef);
    private readonly zone = inject(NgZone);
    private readonly renderer = inject(Renderer2);
    private readonly observedSiblings = new Set<Element>();
    private observedContainer: HTMLElement | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private mutationObserver: MutationObserver | null = null;
    private pendingAnimationFrame: number | null = null;
    private lastAppliedHeight = -1;
    private lastProcessedOffset = 0;
    private unlistenWindowResize: (() => void) | null = null;

    readonly listenWindowResize = input<boolean, boolean | string | null | undefined>(false, {
        alias: 'imsViewportFillHeightListenWindowResize',
        transform: booleanAttribute
    });
    readonly heightOffset = input(0, {
        alias: 'imsViewportFillHeightOffset',
        transform: (value: unknown) => numberAttribute(value, 0)
    });

    constructor() {
        this.zone.runOutsideAngular(() => {
            this.scheduleHeightUpdate();
        });

        effect(() => {
            const shouldListen = this.listenWindowResize();
            this.zone.runOutsideAngular(() => {
                this.syncWindowResizeListener(shouldListen);
            });
        });
        effect(() => {
            this.heightOffset();
            this.zone.runOutsideAngular(() => {
                this.scheduleHeightUpdate();
            });
        });

        this.destroyRef.onDestroy(() => {
            this.resizeObserver?.disconnect();
            this.mutationObserver?.disconnect();
            this.unlistenWindowResize?.();
            if (this.pendingAnimationFrame !== null) {
                cancelAnimationFrame(this.pendingAnimationFrame);
            }
        });
    }

    private ensureObservers(): void {
        const container = this.resolveContainer();
        if (container === this.observedContainer && this.resizeObserver !== null) {
            return;
        }

        this.resizeObserver?.disconnect();
        this.mutationObserver?.disconnect();
        this.resizeObserver = null;
        this.mutationObserver = null;
        this.observedContainer = container;
        this.observedSiblings.clear();

        if (!container || typeof ResizeObserver === 'undefined') {
            return;
        }

        this.resizeObserver = new ResizeObserver(() => this.scheduleHeightUpdate());
        this.resizeObserver.observe(container);
        this.resizeObserver.observe(this.host);
        this.observeSiblings();

        if (typeof MutationObserver !== 'undefined') {
            this.mutationObserver = new MutationObserver(() => {
                this.observeSiblings();
                this.scheduleHeightUpdate();
            });
            for (const element of this.pathToContainer(container)) {
                if (element.parentElement) {
                    this.mutationObserver.observe(element.parentElement, {childList: true});
                }
            }
        }
    }

    /** The element whose height is filled. An `ims-grid` is as tall as its rows, so its parent stands in for it. */
    private resolveContainer(): HTMLElement | null {
        return (this.host.closest('ims-grid') ?? this.host).parentElement;
    }

    /** The viewport and its ancestors, up to the container's own child. */
    private pathToContainer(container: HTMLElement): HTMLElement[] {
        const path: HTMLElement[] = [];
        let element: HTMLElement | null = this.host;
        while (element && element !== container) {
            path.push(element);
            element = element.parentElement;
        }

        return path;
    }

    /** Observes everything that shares the container with the viewport, and stops observing what left. */
    private observeSiblings(): void {
        const container = this.observedContainer;
        if (!container || !this.resizeObserver) {
            return;
        }

        const siblings = new Set<Element>();
        for (const element of this.pathToContainer(container)) {
            for (const sibling of Array.from(element.parentElement?.children ?? [])) {
                if (sibling !== element) {
                    siblings.add(sibling);
                }
            }
        }

        for (const previous of this.observedSiblings) {
            if (!siblings.has(previous)) {
                this.resizeObserver.unobserve(previous);
                this.observedSiblings.delete(previous);
            }
        }
        for (const sibling of siblings) {
            if (!this.observedSiblings.has(sibling)) {
                this.resizeObserver.observe(sibling);
                this.observedSiblings.add(sibling);
            }
        }
    }

    private scheduleHeightUpdate(): void {
        if (this.pendingAnimationFrame !== null) {
            return;
        }

        this.pendingAnimationFrame = requestAnimationFrame(() => {
            this.pendingAnimationFrame = null;
            this.ensureObservers();
            this.updateHeight();
        });
    }

    private updateHeight(): void {
        const hostRect = this.host.getBoundingClientRect();
        const container = this.observedContainer;
        const offset = this.heightOffset();
        const measuredInContainer = container ? this.measureAvailableHeightInContainer(hostRect, container) : 0;
        let nextHeight = measuredInContainer;

        // If parent height is content-driven, container-based available space can collapse to 0.
        // In that case fill to the viewport bottom so the virtual viewport stays visible.
        if (nextHeight <= 0) {
            nextHeight = this.measureAvailableHeightInViewport(hostRect);
        }

        // When container measurement mirrors current host height, applying absolute offset each pass
        // creates a feedback loop (height keeps growing/shrinking). In this case apply offset delta only.
        const isSelfReferentialContainer =
            measuredInContainer > 0 && Math.abs(measuredInContainer - hostRect.height) < 0.5;
        if (isSelfReferentialContainer) {
            nextHeight = Math.max(0, hostRect.height + (offset - this.lastProcessedOffset));
        } else {
            nextHeight = Math.max(0, nextHeight + offset);
        }
        this.lastProcessedOffset = offset;

        if (Math.abs(nextHeight - this.lastAppliedHeight) >= 0.5) {
            this.lastAppliedHeight = nextHeight;
            this.renderer.setStyle(this.host, 'height', `${nextHeight.toFixed(3)}px`);
        }

        // Compared with what the CDK last measured, not only when the height was
        // set here: a transition or a `max-height` can change it as well. The CDK
        // renders the new range in a microtask, before this frame paints.
        if (this.host.clientHeight !== this.viewport.getViewportSize()) {
            this.viewport.checkViewportSize();
        }
    }

    private syncWindowResizeListener(shouldListen: boolean): void {
        if (shouldListen) {
            if (!this.unlistenWindowResize) {
                this.unlistenWindowResize = this.renderer.listen('window', 'resize', () => {
                    this.scheduleHeightUpdate();
                });
            }
            return;
        }

        this.unlistenWindowResize?.();
        this.unlistenWindowResize = null;
    }

    private measureAvailableHeightInContainer(hostRect: DOMRect, container: HTMLElement): number {
        const containerRect = container.getBoundingClientRect();
        const styles = getComputedStyle(container);
        const contentTop = containerRect.top + cssPixels(styles.borderTopWidth) + cssPixels(styles.paddingTop);
        const contentBottom =
            containerRect.bottom - cssPixels(styles.borderBottomWidth) - cssPixels(styles.paddingBottom);
        // Where the viewport starts when the container is not scrolled.
        const start = Math.max(hostRect.top + container.scrollTop, contentTop);
        return Math.max(0, contentBottom - start - this.measureHeightBelow(container));
    }

    /**
     * Height taken below the viewport: what follows it at each level up to the
     * container, and the edges of the elements in between. Added up from sizes
     * rather than read from positions, which a sticky footer changes.
     */
    private measureHeightBelow(container: HTMLElement): number {
        let height = 0;
        for (const element of this.pathToContainer(container)) {
            const rect = element.getBoundingClientRect();
            const styles = getComputedStyle(element);
            height += cssPixels(styles.marginBottom);
            if (element !== this.host) {
                height += cssPixels(styles.borderBottomWidth) + cssPixels(styles.paddingBottom);
            }

            const rowGap = element.parentElement ? cssPixels(getComputedStyle(element.parentElement).rowGap) : 0;
            let sibling = element.nextElementSibling;
            while (sibling) {
                const siblingRect = sibling.getBoundingClientRect();
                const siblingStyles = getComputedStyle(sibling);
                const inFlow = siblingStyles.position !== 'absolute' && siblingStyles.position !== 'fixed';
                // A sibling beside the element, in a row, takes none of its height.
                const beside = siblingRect.right <= rect.left || siblingRect.left >= rect.right;
                if (siblingStyles.display !== 'none' && inFlow && !beside) {
                    height +=
                        rowGap +
                        cssPixels(siblingStyles.marginTop) +
                        siblingRect.height +
                        cssPixels(siblingStyles.marginBottom);
                }
                sibling = sibling.nextElementSibling;
            }
        }

        return height;
    }

    private measureAvailableHeightInViewport(hostRect: DOMRect): number {
        const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
        return Math.max(0, viewportHeight - hostRect.top);
    }
}

/** A computed length in px, or 0 for a keyword such as `normal` or `auto`. */
function cssPixels(value: string): number {
    return Number.parseFloat(value) || 0;
}
