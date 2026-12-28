import {Pipe, PipeTransform} from '@angular/core';
import {
    clampPageIndex,
    IMS_PAGINATION_DEFAULT_PAGE_SIZE,
    normalizePageSize,
    resolvePageCount
} from './ims-pagination.utils';

/**
 * The rows of one page, for a list that is all in memory:
 *
 * ```html
 * @for (policy of sort.sortedData() | imsPage: pageIndex(); track policy.id) {…}
 * ```
 *
 * Without a page size it takes the default one of `ims-pagination`. Give both
 * the same size when it is another.
 *
 * A page past the end gives the last page rather than nothing, as
 * `ims-pagination` shows it.
 *
 * Pure, so it only sees a new array. A `FormArray` changes its `controls` in
 * place: pass it through `[imsGridSort]`, whose `sortedData()` is a copy.
 */
@Pipe({
    name: 'imsPage',
    standalone: true
})
export class ImsPagePipe implements PipeTransform {
    transform<T>(
        rows: readonly T[] | null | undefined,
        pageIndex: number,
        pageSize: number = IMS_PAGINATION_DEFAULT_PAGE_SIZE
    ): T[] {
        if (!rows) {
            return [];
        }

        const size = normalizePageSize(pageSize);
        const start = clampPageIndex(pageIndex, resolvePageCount(rows.length, size)) * size;
        return rows.slice(start, start + size);
    }
}
