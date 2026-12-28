import {InjectionToken} from '@angular/core';

/** Text rendered by `ims-pagination`. */
export interface ImsPaginationLabels {
    /** Accessible name of the whole bar. Give each bar its own when a page has several. */
    readonly navigation: string;
    /** Caption of the page-size picker. */
    readonly pageSize: string;
    /** Accessible name of the button to the previous page. */
    readonly previous: string;
    /** Accessible name of the button to the next page. */
    readonly next: string;
    /** Tooltip of the previous and next buttons. `{page}` is replaced with the page they lead to. */
    readonly goToPage: string;
    /** Accessible name of a page button. `{page}` is replaced with its number. */
    readonly page: string;
    /** Shown instead of the page buttons in a narrow container. `{page}` and `{count}` are replaced. */
    readonly pageOfCount: string;
    /** The rows showing. `{range}` and `{total}` are replaced. */
    readonly range: string;
    /** Shown instead of the range when there are no rows. */
    readonly empty: string;
}

export const IMS_PAGINATION_DEFAULT_LABELS: ImsPaginationLabels = {
    navigation: 'ניווט בין עמודים',
    pageSize: 'שורות בעמוד',
    previous: 'העמוד הקודם',
    next: 'העמוד הבא',
    goToPage: 'מעבר לעמוד {page}',
    page: 'עמוד {page}',
    pageOfCount: 'עמוד {page} מתוך {count}',
    range: '{range} מתוך {total}',
    empty: 'אין שורות'
};

/**
 * Application-wide pagination labels. Override with a root provider; a single
 * instance can still replace individual texts through its `labels` input.
 */
export const IMS_PAGINATION_LABELS = new InjectionToken<ImsPaginationLabels>('IMS_PAGINATION_LABELS', {
    providedIn: 'root',
    factory: () => IMS_PAGINATION_DEFAULT_LABELS
});
