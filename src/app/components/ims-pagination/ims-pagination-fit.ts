/** On a bar that does not fit on one line, which shows "page 2 of 7" instead of the page buttons. */
const COMPACT_CLASS = 'ims-pagination--compact';
/** Width of the whole bar on one line, read by ims-pagination.scss. */
const LINE_WIDTH = '--ims-pagination-line-width';
/** Rounding a bar exactly as wide as its content can be off by. */
const TOLERANCE = 0.5;

/**
 * Makes the bar compact when the page buttons and what follows them do not fit
 * on one line of `host`.
 *
 * Always measured with the page buttons showing, so the answer depends on the
 * room there is and not on what the bar shows now, and cannot flicker between
 * the two. Call it before the browser paints.
 */
export function fitPagination(host: HTMLElement, bar: HTMLElement): void {
    const wasCompact = host.classList.contains(COMPACT_CLASS);
    host.classList.remove(COMPACT_CLASS);

    const items = Array.from(bar.children);
    const gaps = (items.length - 1) * (Number.parseFloat(getComputedStyle(bar).columnGap) || 0);
    const lineWidth = items.reduce((sum, item) => sum + usedWidth(item), gaps);
    const room = usedWidth(bar);

    // Neither has a width while hidden, as in a closed panel. Measured again as it opens.
    if (Number.isNaN(lineWidth) || Number.isNaN(room)) {
        host.classList.toggle(COMPACT_CLASS, wasCompact);
        return;
    }

    host.style.setProperty(LINE_WIDTH, `${lineWidth}px`);
    host.classList.toggle(COMPACT_CLASS, lineWidth > room + TOLERANCE);
}

/** Width with its fraction, and unlike `getBoundingClientRect()` not scaled by a dialog that is opening. */
function usedWidth(element: Element): number {
    return Number.parseFloat(getComputedStyle(element).width);
}
