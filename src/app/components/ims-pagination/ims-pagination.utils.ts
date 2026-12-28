/** Rows per page until the call site says otherwise. */
export const IMS_PAGINATION_DEFAULT_PAGE_SIZE = 10;

/** Slots in the row of page buttons, gaps included. Fixed, so buttons stay put from page to page. */
const PAGE_SLOTS = 7;

/** One slot in the row of page buttons: a page, or the gap standing in for the pages left out. */
export type ImsPaginationSlot =
    | {readonly key: number; readonly pageIndex: number}
    | {readonly key: 'gap-start' | 'gap-end'; readonly pageIndex: null};

/** A page size that can be divided by: a whole number, at least 1. */
export function normalizePageSize(pageSize: number): number {
    return Number.isFinite(pageSize) ? Math.max(1, Math.floor(pageSize)) : IMS_PAGINATION_DEFAULT_PAGE_SIZE;
}

/** Number of pages `length` rows take. An empty list still has one page, an empty one. */
export function resolvePageCount(length: number, pageSize: number): number {
    return Math.max(1, Math.ceil(length / normalizePageSize(pageSize)));
}

/** The nearest page that exists. */
export function clampPageIndex(pageIndex: number, pageCount: number): number {
    return Number.isFinite(pageIndex) ? Math.min(Math.max(0, Math.floor(pageIndex)), pageCount - 1) : 0;
}

/**
 * The page buttons to show: all of them when they fit, else the first, the
 * last, and those around the current one. Always the same number of slots for a
 * given page count.
 */
export function resolvePageSlots(pageIndex: number, pageCount: number): readonly ImsPaginationSlot[] {
    const last = pageCount - 1;
    if (pageCount <= PAGE_SLOTS) {
        return pageSlots(0, last);
    }

    // Pages shown in a row when the current one is near an end: all the slots
    // but a gap and the page at the other end.
    const run = PAGE_SLOTS - 2;
    if (pageIndex < run - 1) {
        return [...pageSlots(0, run - 1), {key: 'gap-end', pageIndex: null}, ...pageSlots(last, last)];
    }

    if (pageIndex > last - run + 1) {
        return [...pageSlots(0, 0), {key: 'gap-start', pageIndex: null}, ...pageSlots(last - run + 1, last)];
    }

    return [
        ...pageSlots(0, 0),
        {key: 'gap-start', pageIndex: null},
        ...pageSlots(pageIndex - 1, pageIndex + 1),
        {key: 'gap-end', pageIndex: null},
        ...pageSlots(last, last)
    ];
}

function pageSlots(from: number, to: number): ImsPaginationSlot[] {
    return Array.from({length: to - from + 1}, (_, offset) => ({key: from + offset, pageIndex: from + offset}));
}
