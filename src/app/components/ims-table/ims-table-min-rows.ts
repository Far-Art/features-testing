/** On a table with fewer rows than it keeps room for. */
const SHORT_TABLE_CLASS = 'ims-table-new--short';
/** Height of the rows that are missing, read by ims-table.scss. */
const MISSING_ROWS_HEIGHT = '--ims-table-missing-rows-height';
/** The rows of the list itself: not a header, a footer, the body of an expandable row, or rows nested in another row or table. */
const LIST_ROWS = [
    ':scope > tbody:not(.ims-expansion-panel) > tr',
    ':scope > tbody.ims-expansion-panel > tr:first-child',
    ':scope > ims-grid-row',
    ':scope > ims-expansion-panel > ims-grid-row',
    ':scope > ims-accordion > ims-grid-row',
    ':scope > ims-accordion > ims-expansion-panel > ims-grid-row',
    ':scope > ims-tree-rows > .ims-tree-node > ims-grid-row'
].join(', ');

/**
 * Keeps `table` as tall as `minRows` rows make it, until the returned function
 * is called.
 *
 * The missing rows are as tall as the average of those showing, measured rather
 * than taken from `--ims-table-row-height`, which is only a minimum: a control
 * or a second line makes a row taller.
 */
export function keepRoomForRows(table: HTMLElement, minRows: number): () => void {
    let rowHeight = 0;
    let observedRow: HTMLElement | null = null;

    const update = (): void => {
        const rows = Array.from(table.querySelectorAll<HTMLElement>(LIST_ROWS));
        const missing = Math.max(0, minRows - rows.length);

        // Rows in a closed panel measure 0. They are measured again as it opens.
        const measured = rows.reduce((sum, row) => sum + row.getBoundingClientRect().height, 0) / rows.length;
        if (measured > 0) {
            rowHeight = measured;
        }

        const height = rowHeight > 0 ? `${rowHeight}px` : 'var(--ims-table-row-height)';
        // The room is one box, with one of the gaps the missing rows would have.
        const rowGap = Number.parseFloat(getComputedStyle(table).rowGap) || 0;
        table.classList.toggle(SHORT_TABLE_CLASS, missing > 0);
        table.style.setProperty(MISSING_ROWS_HEIGHT, `calc(${missing} * ${height} + ${Math.max(0, missing - 1) * rowGap}px)`);

        const row = rows[0] ?? null;
        if (row !== observedRow) {
            resizeObserver?.disconnect();
            observedRow = row;
            if (row) {
                resizeObserver?.observe(row);
            }
        }
    };

    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    // Its callback runs before the browser paints, so a page with fewer rows is
    // never seen at its own height first.
    const mutationObserver = new MutationObserver(update);
    mutationObserver.observe(table, {childList: true, subtree: true});
    update();

    return () => {
        mutationObserver.disconnect();
        resizeObserver?.disconnect();
        table.classList.remove(SHORT_TABLE_CLASS);
        table.style.removeProperty(MISSING_ROWS_HEIGHT);
    };
}
